const express = require('express');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();
router.get('/analytics/:facilityId', authenticate, authorize('owner', 'admin'), async (req, res) => {
    try {
        const db = getDb();
        const facDoc = await db.collection('facilities').doc(req.params.facilityId).get();
        if (!facDoc.exists) return res.status(404).json({ error: 'Facility not found' });
        if (req.user.role === 'owner' && facDoc.data().ownerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not your facility' });
        }
        const bookingsSnap = await db
            .collection('bookings')
            .where('facilityId', '==', req.params.facilityId)
            .get();
        const bookings = bookingsSnap.docs.map(d => d.data());
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const confirmed = bookings.filter(b => ['confirmed', 'completed'].includes(b.status));
        const todayBookings = confirmed.filter(b => b.date === today);
        const weekBookings = confirmed.filter(b => b.date >= weekAgo);
        const monthBookings = confirmed.filter(b => b.date >= monthAgo);
        const revenue = (list) => list.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
        const hourCounts = {};
        confirmed.forEach(b => {
            const h = b.startTime ? b.startTime.split(':')[0] : null;
            if (h) hourCounts[h] = (hourCounts[h] || 0) + 1;
        });
        const sportCounts = {};
        confirmed.forEach(b => {
            const sport = b.sportType || 'unknown';
            sportCounts[sport] = (sportCounts[sport] || 0) + 1;
        });
        const fac = facDoc.data();
        const ownerDoc = await db.collection('owners').doc(fac.ownerId).get();
        const pendingFees = ownerDoc.exists ? (ownerDoc.data().pendingFees || 0) : 0;
        res.json({
            facilityId: req.params.facilityId,
            facilityName: fac.name,
            pendingFeesOwed: pendingFees,
            ratingAvg: fac.ratingAvg || 0,
            reviewCount: fac.reviewCount || 0,
            bookings: {
                today: todayBookings.length,
                week: weekBookings.length,
                month: monthBookings.length,
                total: confirmed.length,
            },
            revenue: {
                today: revenue(todayBookings),
                week: revenue(weekBookings),
                month: revenue(monthBookings),
                total: revenue(confirmed),
            },
            peakHours: hourCounts,
            sportPopularity: sportCounts,
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.post('/pay-fees', authenticate, authorize('owner'), async (req, res) => {
    try {
        const db = getDb();
        const adminFirebase = require('firebase-admin');
        const ownerId = req.user.uid;
        await db.runTransaction(async (t) => {
            const ownerRef = db.collection('owners').doc(ownerId);
            const ownerDoc = await t.get(ownerRef);
            if (!ownerDoc.exists) throw new Error('Owner not found');
            const pending = ownerDoc.data().pendingFees || 0;
            if (pending <= 0) throw new Error('No pending fees to pay');
            t.update(ownerRef, { pendingFees: 0, lastFeePayment: new Date().toISOString() });
            const statsRef = db.collection('stats').doc('revenue');
            t.set(statsRef, {
                totalOwedByOwners: adminFirebase.firestore.FieldValue.increment(-pending),
                totalCollected: adminFirebase.firestore.FieldValue.increment(pending)
            }, { merge: true });
            const paymentId = `fee-pay-${Date.now()}`;
            t.set(db.collection('feePayments').doc(paymentId), {
                id: paymentId,
                ownerId,
                amount: pending,
                method: 'visa',
                timestamp: new Date().toISOString()
            });
        });
        res.json({ message: 'Fees paid successfully via Visa' });
    } catch (err) {
        console.error(err);
        res.status(err.message === 'No pending fees to pay' ? 400 : 500).json({ error: err.message });
    }
});
router.post('/pay-feature', authenticate, authorize('owner'), async (req, res) => {
    try {
        const db = getDb();
        const adminFirebase = require('firebase-admin');
        const { facilityId, amount } = req.body;
        const featurePrice = parseFloat(amount) || 10;
        
        await db.runTransaction(async (t) => {
            const facRef = db.collection('facilities').doc(facilityId);
            const facDoc = await t.get(facRef);
            if (!facDoc.exists) throw new Error('Facility not found');
            if (facDoc.data().ownerId !== req.user.uid) throw new Error('Not your facility');
            
            // Save promotion info on facility for ranking
            t.update(facRef, { 
                isFeatured: true, 
                featuredAmount: featurePrice,
                featuredAt: new Date().toISOString() 
            });
            
            const statsRef = db.collection('stats').doc('revenue');
            t.set(statsRef, {
                totalCollected: adminFirebase.firestore.FieldValue.increment(featurePrice)
            }, { merge: true });
            
            const paymentId = `feature-pay-${Date.now()}`;
            t.set(db.collection('payments').doc(paymentId), {
                id: paymentId,
                ownerId: req.user.uid,
                facilityId,
                amount: featurePrice,
                type: 'feature_promotion',
                method: 'visa',
                timestamp: new Date().toISOString()
            });
        });
        res.json({ message: `Facility promoted successfully for ${featurePrice} JD!` });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});
router.post('/card', authenticate, authorize('owner'), async (req, res) => {
    try {
        const db = getDb();
        const { number, name, expiry } = req.body;
        const last4 = (number || '').replace(/\s/g, '').slice(-4);
        await db.collection('owners').doc(req.user.uid).set({
            savedCard: { last4, name, expiry, updatedAt: new Date().toISOString() }
        }, { merge: true });
        res.json({ message: 'Card saved successfully' });
    } catch (err) {
        console.error('Save card error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/financial-statements', authenticate, authorize('owner'), async (req, res) => {
    try {
        const db = getDb();
        const ownerId = req.user.uid;

        // 1. Fee Payments made by this owner
        const feeSnap = await db.collection('feePayments').where('ownerId', '==', ownerId).get();
        const feePayments = feeSnap.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                type: 'Commission Payment',
                amount: data.amount,
                timestamp: data.timestamp,
                month: data.timestamp.substring(0, 7)
            };
        });

        // 2. Promotion Payments made by this owner
        const promoSnap = await db.collection('payments')
            .where('ownerId', '==', ownerId)
            .where('type', '==', 'feature_promotion')
            .get();
        const promoPayments = promoSnap.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                type: 'Facility Promotion',
                amount: data.amount,
                timestamp: data.timestamp,
                month: data.timestamp.substring(0, 7)
            };
        });

        res.json({
            receipts: [...feePayments, ...promoPayments].sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp))
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;