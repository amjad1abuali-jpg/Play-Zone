const express = require('express');
const { body } = require('express-validator');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const router = express.Router();
router.get('/owners', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('owners').get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/owners/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const { verificationStatus, isActive } = req.body;
        const updates = {};
        if (verificationStatus) updates.verificationStatus = verificationStatus;
        const ownerDoc = await db.collection('owners').doc(req.params.id).get();
        if (!ownerDoc.exists) return res.status(404).json({ error: 'Owner not found' });
        await db.collection('owners').doc(req.params.id).update(updates);
        if (verificationStatus === 'approved') {
            await db.collection('users').doc(req.params.id).update({ isApproved: true });
        }
        if (isActive !== undefined) {
            await db.collection('users').doc(req.params.id).update({ isActive });
        }
        res.json({ message: 'Owner updated' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/facilities', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('facilities').get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/facilities/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const { isApproved, isFeatured } = req.body;
        const updates = { updatedAt: new Date().toISOString() };
        if (isApproved !== undefined) updates.isApproved = isApproved;
        if (isFeatured !== undefined) updates.isFeatured = isFeatured;
        await db.collection('facilities').doc(req.params.id).update(updates);
        res.json({ message: 'Facility updated', ...updates });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/users', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('users').get();
        const users = snap.docs.map(d => {
            const { passwordHash, ...safe } = d.data();
            return safe;
        });
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/users/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const { isActive, isApproved } = req.body;
        const updates = {};
        if (isActive !== undefined) updates.isActive = isActive;
        if (isApproved !== undefined) updates.isApproved = isApproved;
        
        if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No updates provided' });
        
        await db.collection('users').doc(req.params.id).update(updates);
        res.json({ message: `User updated successfully` });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/system-settings', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('systemSettings').doc('main').get();
        res.json(doc.exists ? doc.data() : {
            cancellationWindowHours: 24,
            depositPolicyDefault: 'optional',
            allowedPaymentMethods: ['cash', 'deposit'],
            adminFeeJOD: 0.2,
        });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.put('/system-settings', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        await db.collection('systemSettings').doc('main').set(req.body, { merge: true });
        res.json({ message: 'Settings updated', ...req.body });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/revenue', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('stats').doc('revenue').get();
        const data = doc.exists ? doc.data() : {};
        res.json({
            totalCollected: data.totalCollected || 0,
            totalOwedByOwners: data.totalOwedByOwners || 0,
            totalAdminFees: (data.totalCollected || 0) + (data.totalOwedByOwners || 0) // total potential
        });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/config', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('systemSettings').doc('main').get();
        const data = doc.exists ? doc.data() : { adminFeeJOD: 0.2, promotionPrices: [10, 20, 30, 40] };
        res.json({
            adminFeeJOD: data.adminFeeJOD ?? 0.2,
            promotionPrices: data.promotionPrices || [10, 20, 30, 40]
        });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.put('/config', authenticate, authorize('admin'), [
    body('adminFeeJOD').isFloat({ min: 0 }).withMessage('adminFeeJOD must be a non-negative number'),
], validate, async (req, res) => {
    try {
        const db = getDb();
        const { adminFeeJOD } = req.body;
        await db.collection('systemSettings').doc('main').set({ adminFeeJOD, updatedAt: new Date().toISOString() }, { merge: true });
        res.json({ message: 'Config updated', adminFeeJOD });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Advertising Routes
router.get('/ads', async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('ads').orderBy('createdAt', 'desc').get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/ads', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const { imageUrl, linkUrl, title } = req.body;
        const ad = {
            title,
            imageUrl,
            linkUrl,
            createdAt: new Date().toISOString(),
            isActive: true
        };
        const docRef = await db.collection('ads').add(ad);
        res.json({ id: docRef.id, ...ad });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/ads/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        await db.collection('ads').doc(req.params.id).delete();
        res.json({ message: 'Ad deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/ads/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const { imageUrl, linkUrl, title } = req.body;
        const updates = {};
        if (imageUrl !== undefined) updates.imageUrl = imageUrl;
        if (linkUrl !== undefined) updates.linkUrl = linkUrl;
        if (title !== undefined) updates.title = title;
        
        await db.collection('ads').doc(req.params.id).update(updates);
        res.json({ message: 'Ad updated' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/financial-statements', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        
        // 1. Player Receipts (Service Fees from Bookings)
        const bookingsSnap = await db.collection('bookings').get();
        const playerReceipts = [];
        bookingsSnap.forEach(doc => {
            const data = doc.id ? doc.data() : {};
            if (data.adminFee) {
                playerReceipts.push({
                    id: doc.id,
                    type: 'Player Service Fee',
                    from: data.userName || 'Player',
                    amount: data.adminFee,
                    timestamp: data.createdAt || data.date,
                    month: (data.createdAt || data.date).substring(0, 7) // YYYY-MM
                });
            }
        });

        // Fetch all owners to map names
        const ownersSnap = await db.collection('users').where('role', '==', 'owner').get();
        const ownerMap = {};
        ownersSnap.forEach(doc => {
            const d = doc.data();
            ownerMap[doc.id] = { name: d.name, email: d.email };
        });

        // 2. Owner Fee Payments
        const feePaymentsSnap = await db.collection('feePayments').get();
        const ownerFeePayments = [];
        feePaymentsSnap.forEach(doc => {
            const data = doc.data();
            const owner = ownerMap[data.ownerId] || { name: 'Unknown Owner', email: '' };
            ownerFeePayments.push({
                id: doc.id,
                ownerId: data.ownerId,
                type: 'Owner Commission Payment',
                from: `${owner.name} (${owner.email})`,
                ownerName: owner.name,
                amount: data.amount,
                timestamp: data.timestamp,
                month: data.timestamp.substring(0, 7)
            });
        });

        // 3. Owner Promotion Payments
        const promoPaymentsSnap = await db.collection('payments').where('type', '==', 'feature_promotion').get();
        const ownerPromoPayments = [];
        promoPaymentsSnap.forEach(doc => {
            const data = doc.data();
            const owner = ownerMap[data.ownerId] || { name: 'Unknown Owner', email: '' };
            ownerPromoPayments.push({
                id: doc.id,
                ownerId: data.ownerId,
                type: 'Facility Promotion',
                from: `${owner.name} (${owner.email})`,
                ownerName: owner.name,
                amount: data.amount,
                timestamp: data.timestamp,
                month: data.timestamp.substring(0, 7)
            });
        });

        res.json({
            playerReceipts,
            ownerReceipts: [...ownerFeePayments, ...ownerPromoPayments],
            owners: Object.keys(ownerMap).map(id => ({ id, ...ownerMap[id] }))
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;