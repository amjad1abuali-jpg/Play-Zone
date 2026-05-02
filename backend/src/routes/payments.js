const express = require('express');
const { body } = require('express-validator');
const { getDb } = require('../config/firestore');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();
function luhnCheck(num) {
    const digits = String(num).replace(/\D/g, '');
    if (!digits || digits.length < 13 || digits.length > 19) return false;
    let sum = 0;
    let isOdd = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let d = parseInt(digits[i], 10);
        if (isOdd) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
        isOdd = !isOdd;
    }
    return sum % 10 === 0;
}
function detectBrand(num) {
    const n = String(num).replace(/\D/g, '');
    if (/^4/.test(n)) return 'visa';
    if (/^5[1-5]/.test(n) || /^2[2-7]/.test(n)) return 'mastercard';
    if (/^3[47]/.test(n)) return 'amex';
    if (/^6/.test(n)) return 'discover';
    return 'unknown';
}
router.post(
    '/methods',
    authenticate,
    [
        body('cardNumber').notEmpty().withMessage('Card number required'),
        body('expMonth').isInt({ min: 1, max: 12 }).withMessage('Valid expiry month required'),
        body('expYear').isInt({ min: new Date().getFullYear() }).withMessage('Valid expiry year required'),
        body('cardholderName').optional().trim(),
    ],
    validate,
    async (req, res) => {
        try {
            const { cardNumber, expMonth, expYear, cardholderName } = req.body;
            const cleanNumber = String(cardNumber).replace(/\D/g, '');
            if (!luhnCheck(cleanNumber)) {
                return res.status(400).json({ error: 'Invalid card number (failed Luhn check)' });
            }
            const now = new Date();
            const expiry = new Date(expYear, expMonth - 1, 1);
            if (expiry < now) {
                return res.status(400).json({ error: 'Card has expired' });
            }
            const db = getDb();
            const methodId = uuidv4();
            const tokenId = uuidv4(); // simulated payment token
            const doc = {
                id: methodId,
                userId: req.user.uid,
                tokenId,
                brand: detectBrand(cleanNumber),
                last4: cleanNumber.slice(-4),
                expMonth: parseInt(expMonth),
                expYear: parseInt(expYear),
                cardholderName: cardholderName || '',
                isDefault: false,
                balance: 100.00, // Simulated starting balance in JOD
                createdAt: new Date().toISOString(),
            };
            const existing = await db.collection('users').doc(req.user.uid)
                .collection('paymentMethods').get();
            if (existing.empty) doc.isDefault = true;
            await db.collection('users').doc(req.user.uid)
                .collection('paymentMethods').doc(methodId).set(doc);
            res.status(201).json(doc);
        } catch (err) {
            console.error('Save card error:', err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.get('/methods', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('users').doc(req.user.uid)
            .collection('paymentMethods').orderBy('createdAt', 'desc').get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.delete('/methods/:id', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const ref = db.collection('users').doc(req.user.uid)
            .collection('paymentMethods').doc(req.params.id);
        const doc = await ref.get();
        if (!doc.exists) return res.status(404).json({ error: 'Card not found' });
        if (doc.data().userId !== req.user.uid) return res.status(403).json({ error: 'Not your card' });
        await ref.delete();
        res.json({ message: 'Card deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/methods/:id/default', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const batch = db.batch();
        const colRef = db.collection('users').doc(req.user.uid).collection('paymentMethods');
        const snap = await colRef.get();
        snap.docs.forEach(d => {
            batch.update(d.ref, { isDefault: d.id === req.params.id });
        });
        await batch.commit();
        res.json({ message: 'Default card updated' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post(
    '/authorize',
    authenticate,
    [
        body('paymentMethodId').notEmpty(),
        body('amountJOD').isFloat({ min: 0.01 }),
        body('bookingId').optional(),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const { paymentMethodId, amountJOD, bookingId } = req.body;
            const cardDoc = await db.collection('users').doc(req.user.uid)
                .collection('paymentMethods').doc(paymentMethodId).get();
            if (!cardDoc.exists) return res.status(404).json({ error: 'Card not found' });
            const card = cardDoc.data();
            const now = new Date();
            const expiry = new Date(card.expYear, card.expMonth - 1, 1);
            if (expiry < now) return res.status(400).json({ error: 'Card has expired' });
            if (card.balance != null && card.balance < parseFloat(amountJOD)) {
                return res.status(402).json({
                    error: `Card balance is not enough. Available: ${card.balance} JOD, Required: ${amountJOD} JOD`
                });
            }
            const configDoc = await db.collection('config').doc('app').get();
            const adminFeeJOD = configDoc.exists ? (configDoc.data().adminFeeJOD || 0.2) : 0.2;
            const paymentId = uuidv4();
            const payment = {
                id: paymentId,
                userId: req.user.uid,
                bookingId: bookingId || null,
                paymentMethodId,
                tokenId: card.tokenId,
                amountJOD: parseFloat(amountJOD),
                adminFeeJOD,
                status: 'authorized',
                brand: card.brand,
                last4: card.last4,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };
            await db.collection('payments').doc(paymentId).set(payment);
            res.status(201).json({ paymentId, status: 'authorized', amountJOD, adminFeeJOD });
        } catch (err) {
            console.error('Authorize error:', err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.post(
    '/capture',
    authenticate,
    [body('paymentId').notEmpty()],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const payDoc = await db.collection('payments').doc(req.body.paymentId).get();
            if (!payDoc.exists) return res.status(404).json({ error: 'Payment not found' });
            if (payDoc.data().userId !== req.user.uid) return res.status(403).json({ error: 'Forbidden' });
            if (payDoc.data().status !== 'authorized') return res.status(400).json({ error: 'Payment not in authorized state' });
            await db.collection('payments').doc(req.body.paymentId).update({
                status: 'captured',
                capturedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            });
            const payData = payDoc.data();
            const cardRef = db.collection('users').doc(req.user.uid)
                .collection('paymentMethods').doc(payData.paymentMethodId);
            const cardSnap = await cardRef.get();
            if (cardSnap.exists && cardSnap.data().balance != null) {
                const newBalance = Math.max(0, (cardSnap.data().balance - payData.amountJOD));
                await cardRef.update({ balance: Math.round(newBalance * 100) / 100 });
            }
            res.json({ paymentId: req.body.paymentId, status: 'captured' });
        } catch (err) {
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.post(
    '/refund',
    authenticate,
    [
        body('paymentId').notEmpty(),
        body('amountJOD').optional().isFloat({ min: 0.01 }),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const { paymentId, amountJOD } = req.body;
            const payDoc = await db.collection('payments').doc(paymentId).get();
            if (!payDoc.exists) return res.status(404).json({ error: 'Payment not found' });
            const payment = payDoc.data();
            if (payment.userId !== req.user.uid) return res.status(403).json({ error: 'Forbidden' });
            if (payment.status !== 'captured') return res.status(400).json({ error: 'Can only refund captured payments' });
            const refundAmount = amountJOD ? parseFloat(amountJOD) : payment.amountJOD;
            const refundId = uuidv4();
            const refund = {
                id: refundId,
                paymentId,
                userId: req.user.uid,
                bookingId: payment.bookingId || null,
                amountJOD: refundAmount,
                status: 'succeeded', // simulated — always succeeds
                createdAt: new Date().toISOString(),
            };
            const batch = db.batch();
            batch.set(db.collection('refunds').doc(refundId), refund);
            batch.update(db.collection('payments').doc(paymentId), {
                status: refundAmount < payment.amountJOD ? 'partially_refunded' : 'refunded',
                refundedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                refundId,
            });
            if (payment.bookingId) {
                batch.update(db.collection('bookings').doc(payment.bookingId), {
                    refundStatus: 'refunded',
                    refundAmountJOD: refundAmount,
                    refundAt: new Date().toISOString(),
                });
            }
            await batch.commit();
            const cardRef = db.collection('users').doc(req.user.uid)
                .collection('paymentMethods').doc(payment.paymentMethodId);
            const cardSnap = await cardRef.get();
            if (cardSnap.exists && cardSnap.data().balance != null) {
                const restoredBalance = (cardSnap.data().balance + refundAmount);
                await cardRef.update({ balance: Math.round(restoredBalance * 100) / 100 });
            }
            res.status(201).json({ refundId, status: 'succeeded', amountJOD: refundAmount });
        } catch (err) {
            console.error('Refund error:', err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
module.exports = router;