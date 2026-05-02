const express = require('express');
const { body } = require('express-validator');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { v4: uuidv4 } = require('uuid');
const admin = require('firebase-admin');
const router = express.Router();
router.post(
    '/',
    authenticate,
    authorize('player'),
    [
        body('courtId').notEmpty(),
        body('facilityId').notEmpty(),
        body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('date must be YYYY-MM-DD'),
        body('startTime').matches(/^\d{2}:\d{2}$/).withMessage('startTime must be HH:MM'),
        body('endTime').matches(/^\d{2}:\d{2}$/).withMessage('endTime must be HH:MM'),
        body('paymentMethod').isIn(['cash', 'visa', 'deposit', 'wallet']),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const { courtId, facilityId, date, startTime, endTime, paymentMethod, paymentId } = req.body;
            const [courtDoc, facDoc] = await Promise.all([
                db.collection('courts').doc(courtId).get(),
                db.collection('facilities').doc(facilityId).get()
            ]);
            if (!courtDoc.exists) return res.status(404).json({ error: 'Court not found' });
            if (!facDoc.exists) return res.status(404).json({ error: 'Facility not found' });
            const court = courtDoc.data();
            const facility = facDoc.data();
            const [sh, sm] = startTime.split(':').map(Number);
            const [eh, em] = endTime.split(':').map(Number);
            const hours = (eh * 60 + em - sh * 60 - sm) / 60;
            const totalPrice = parseFloat((court.pricePerHour * hours).toFixed(2));
            const bookingId = uuidv4();
            const now = new Date().toISOString();
            await db.runTransaction(async (t) => {
                const configDoc = await db.collection('systemSettings').doc('main').get();
                const adminFee = configDoc.exists ? (configDoc.data().adminFeeJOD ?? 0.2) : 0.2;
                const conflictSnap = await db
                    .collection('bookings')
                    .where('courtId', '==', courtId)
                    .where('date', '==', date)
                    .where('status', 'in', ['pending', 'confirmed'])
                    .get();
                for (const doc of conflictSnap.docs) {
                    const b = doc.data();
                    if (startTime < b.endTime && endTime > b.startTime) {
                        throw new Error('SLOT_TAKEN');
                    }
                }
                const booking = {
                    id: bookingId,
                    userId: req.user.uid,
                    courtId,
                    facilityId,
                    facilityName: facility.name,
                    courtName: court.name,
                    date,
                    startTime,
                    endTime,
                    totalPrice,
                    adminFee,
                    paymentMethod,
                    paymentId: paymentId || null,
                    paymentStatus: paymentMethod === 'cash' ? 'unpaid' : (['wallet', 'visa', 'deposit'].includes(paymentMethod) && (paymentMethod === 'wallet' || paymentId) ? 'captured' : 'pending'),
                    depositAmount: paymentMethod === 'deposit' ? court.depositAmount : null,
                    status: 'confirmed', // instant confirmation
                    createdAt: now,
                };
                const finalTotal = totalPrice + adminFee;
                if (paymentMethod === 'wallet') {
                    const userRef = db.collection('users').doc(req.user.uid);
                    const userDoc = await t.get(userRef);
                    if (!userDoc.exists) throw new Error('USER_NOT_FOUND');
                    const balance = userDoc.data().walletBalance || 0;
                    const amountToPay = totalPrice + adminFee;
                    if (balance < amountToPay) throw new Error('INSUFFICIENT_WALLET_BALANCE');
                    t.update(userRef, {
                        walletBalance: admin.firestore.FieldValue.increment(-amountToPay),
                        updatedAt: now
                    });
                }
                t.set(db.collection('bookings').doc(bookingId), booking);
                const statsRef = db.collection('stats').doc('revenue');
                if (paymentMethod === 'cash') {
                    t.set(statsRef, {
                        totalOwedByOwners: admin.firestore.FieldValue.increment(adminFee),
                        totalPotentialRevenue: admin.firestore.FieldValue.increment(adminFee)
                    }, { merge: true });
                    const ownerRef = db.collection('owners').doc(facility.ownerId);
                    t.set(ownerRef, {
                        pendingFees: admin.firestore.FieldValue.increment(adminFee)
                    }, { merge: true });
                } else if (['visa', 'wallet', 'deposit'].includes(paymentMethod)) {
                    t.set(statsRef, {
                        totalCollected: admin.firestore.FieldValue.increment(adminFee),
                        totalAdminFees: admin.firestore.FieldValue.increment(adminFee)
                    }, { merge: true });
                }
            });
            const created = await db.collection('bookings').doc(bookingId).get();
            res.status(201).json({ id: bookingId, ...created.data() });
        } catch (err) {
            if (err.message === 'SLOT_TAKEN') {
                return res.status(409).json({ error: 'This time slot is already booked. Please choose another.' });
            }
            console.error('Booking error:', err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
async function autoCompleteBookings(bookings, db) {
    const now = new Date();
    const batch = db.batch();
    let changed = false;

    for (const b of bookings) {
        if (['pending', 'confirmed'].includes(b.status)) {
            const bookingEndTime = new Date(`${b.date}T${b.endTime}:00`);
            if (now > bookingEndTime) {
                b.status = 'completed';
                batch.update(db.collection('bookings').doc(b.id), { status: 'completed', updatedAt: now.toISOString() });
                changed = true;
            }
        }
    }
    if (changed) await batch.commit();
    return bookings;
}

router.get('/my', authenticate, authorize('player'), async (req, res) => {
    try {
        const db = getDb();
        const snap = await db
            .collection('bookings')
            .where('userId', '==', req.user.uid)
            .get();
        let bookings = snap.docs
            .map(d => ({ id: d.id, ...d.data() }));
        
        bookings = await autoCompleteBookings(bookings, db);
        
        bookings.sort((a, b) => (a.date < b.date ? 1 : -1));
        res.json(bookings);
    } catch (err) {
        console.error('Get my bookings error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/:id/cancel', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('bookings').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Booking not found' });
        const booking = doc.data();
        if (req.user.role === 'player' && booking.userId !== req.user.uid) {
            return res.status(403).json({ error: 'Not your booking' });
        }
        if (['cancelled', 'completed'].includes(booking.status)) {
            return res.status(400).json({ error: `Cannot cancel a ${booking.status} booking` });
        }
        const bookingDateTime = new Date(`${booking.date}T${booking.startTime}:00`);
        const now = new Date();
        const hoursUntilBooking = (bookingDateTime - now) / (1000 * 60 * 60);
        if (hoursUntilBooking < 24) {
            return res.status(400).json({
                error: `Cancellation rejected. Bookings can only be cancelled at least 24 hours before the start time. Your booking starts in ${Math.max(0, Math.round(hoursUntilBooking))} hour(s).`
            });
        }
        const batch = db.batch();
        batch.update(db.collection('bookings').doc(req.params.id), {
            status: 'cancelled',
            cancelledAt: new Date().toISOString(),
        });
        if (['visa', 'wallet', 'deposit'].includes(booking.paymentMethod)) {
            try {
                if (booking.paymentStatus === 'paid' || booking.paymentStatus === 'captured') {
                    const refundAmount = booking.paymentMethod === 'deposit'
                        ? (booking.depositAmount + booking.adminFee)
                        : (booking.totalPrice + booking.adminFee);
                    const refundId = uuidv4();
                    const refund = {
                        id: refundId,
                        userId: booking.userId,
                        bookingId: req.params.id,
                        amountJOD: refundAmount,
                        type: 'wallet_refund',
                        status: 'succeeded',
                        createdAt: new Date().toISOString(),
                    };
                    batch.set(db.collection('refunds').doc(refundId), refund);
                    batch.update(db.collection('users').doc(booking.userId), {
                        walletBalance: admin.firestore.FieldValue.increment(refundAmount),
                        updatedAt: new Date().toISOString()
                    });
                    batch.update(db.collection('bookings').doc(req.params.id), {
                        refundStatus: 'refunded',
                        refundAmountJOD: refundAmount,
                        refundAt: new Date().toISOString(),
                    });
                }
            } catch (refundErr) {
                console.error('Wallet refund error:', refundErr);
            }
        }
        await batch.commit();
        res.json({ message: 'Booking cancelled and amount refunded to wallet' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/facility/:facilityId', authenticate, authorize('owner', 'admin'), async (req, res) => {
    try {
        const db = getDb();
        const facDoc = await db.collection('facilities').doc(req.params.facilityId).get();
        if (!facDoc.exists) return res.status(404).json({ error: 'Facility not found' });
        if (req.user.role === 'owner' && facDoc.data().ownerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not your facility' });
        }
        const snap = await db
            .collection('bookings')
            .where('facilityId', '==', req.params.facilityId)
            .get();
        
        let bookings = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        
        // Fetch user names
        const userIds = [...new Set(bookings.map(b => b.userId))];
        const userNamesMap = {};
        if (userIds.length > 0) {
            // Firestore 'in' query has a limit of 10-30 IDs usually, 
            // but for a small project we can just fetch them or use multiple chunks.
            // Let's do it simply for now.
            const userSnaps = await Promise.all(userIds.map(id => db.collection('users').doc(id).get()));
            userSnaps.forEach(s => {
                if (s.exists) userNamesMap[s.id] = s.data().name;
            });
        }
        
        bookings = bookings.map(b => ({
            ...b,
            userName: userNamesMap[b.userId] || 'Unknown Player'
        }));

        bookings = await autoCompleteBookings(bookings, db);

        bookings.sort((a, b) => (a.date < b.date ? 1 : -1));
        res.json(bookings);
    } catch (err) {
        console.error('Get facility bookings error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/:id/status', authenticate, authorize('owner', 'admin'), async (req, res) => {
    try {
        const db = getDb();
        const { status } = req.body;
        const allowed = ['confirmed', 'cancelled', 'completed', 'no-show'];
        if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
        const doc = await db.collection('bookings').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Booking not found' });
        if (req.user.role === 'owner') {
            const facDoc = await db.collection('facilities').doc(doc.data().facilityId).get();
            if (facDoc.data().ownerId !== req.user.uid) return res.status(403).json({ error: 'Not your facility' });
        }
        await db.collection('bookings').doc(req.params.id).update({ status, updatedAt: new Date().toISOString() });
        res.json({ message: 'Status updated', status });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;