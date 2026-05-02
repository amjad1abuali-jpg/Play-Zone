const express = require('express');
const { body } = require('express-validator');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { v4: uuidv4 } = require('uuid');
const router = express.Router({ mergeParams: true });
router.get('/', async (req, res) => {
    try {
        const db = getDb();
        const snap = await db
            .collection('reviews')
            .where('facilityId', '==', req.params.facilityId)
            .orderBy('createdAt', 'desc')
            .get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post(
    '/',
    authenticate,
    authorize('player'),
    [
        body('rating').isFloat({ min: 1, max: 5 }).withMessage('Rating 1-5'),
        body('comment').optional().trim(),
        body('aspects').optional().isObject(),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const bookingSnap = await db
                .collection('bookings')
                .where('userId', '==', req.user.uid)
                .where('facilityId', '==', req.params.facilityId)
                .where('status', '==', 'completed')
                .get();
            if (bookingSnap.empty) {
                return res.status(403).json({ error: 'You can only review after a completed booking' });
            }
            const id = uuidv4();
            const now = new Date().toISOString();
            const rating = parseFloat(req.body.rating);
            const review = {
                id,
                userId: req.user.uid,
                userName: req.user.name,
                facilityId: req.params.facilityId,
                rating,
                aspects: req.body.aspects || {},
                comment: req.body.comment || '',
                createdAt: now,
            };
            await db.collection('reviews').doc(id).set(review);
            const facDoc = await db.collection('facilities').doc(req.params.facilityId).get();
            const fac = facDoc.data();
            const newCount = (fac.reviewCount || 0) + 1;
            const newAvg = parseFloat((((fac.ratingAvg || 0) * (newCount - 1) + rating) / newCount).toFixed(2));
            await db.collection('facilities').doc(req.params.facilityId).update({
                ratingAvg: newAvg,
                reviewCount: newCount,
            });
            res.status(201).json(review);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
module.exports = router;