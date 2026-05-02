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
        const snap = await db.collection('courts').where('facilityId', '==', req.params.facilityId).get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:courtId', async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('courts').doc(req.params.courtId).get();
        if (!doc.exists) return res.status(404).json({ error: 'Court not found' });
        res.json({ id: doc.id, ...doc.data() });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post(
    '/',
    authenticate,
    authorize('owner', 'admin'),
    [
        body('name').trim().notEmpty(),
        body('sportType').trim().notEmpty(),
        body('pricePerHour').isFloat({ min: 0 }),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const facDoc = await db.collection('facilities').doc(req.params.facilityId).get();
            if (!facDoc.exists) return res.status(404).json({ error: 'Facility not found' });
            if (req.user.role === 'owner' && facDoc.data().ownerId !== req.user.uid) {
                return res.status(403).json({ error: 'Not your facility' });
            }
            const id = uuidv4();
            const court = {
                id,
                facilityId: req.params.facilityId,
                name: req.body.name,
                sportType: req.body.sportType,
                specs: req.body.specs || {},
                pricePerHour: parseFloat(req.body.pricePerHour),
                depositAmount: req.body.depositAmount ? parseFloat(req.body.depositAmount) : null,
                workingHours: req.body.workingHours || { start: '06:00', end: '24:00' },
                workingDays: req.body.workingDays || [0, 1, 2, 3, 4, 5, 6],
                slotDuration: req.body.slotDuration || 60,
                blockedTimes: [],
                isActive: true,
                createdAt: new Date().toISOString(),
            };
            await db.collection('courts').doc(id).set(court);
            res.status(201).json(court);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.put('/:courtId', authenticate, authorize('owner', 'admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('courts').doc(req.params.courtId).get();
        if (!doc.exists) return res.status(404).json({ error: 'Court not found' });
        const facDoc = await db.collection('facilities').doc(req.params.facilityId).get();
        if (req.user.role === 'owner' && facDoc.data().ownerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not your facility' });
        }
        const allowed = ['name', 'sportType', 'specs', 'pricePerHour', 'depositAmount',
            'workingHours', 'workingDays', 'slotDuration', 'blockedTimes', 'isActive'];
        const updates = {};
        allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
        await db.collection('courts').doc(req.params.courtId).update(updates);
        res.json({ id: req.params.courtId, ...doc.data(), ...updates });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.delete('/:courtId', authenticate, authorize('owner', 'admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('courts').doc(req.params.courtId).get();
        if (!doc.exists) return res.status(404).json({ error: 'Court not found' });
        const facDoc = await db.collection('facilities').doc(req.params.facilityId).get();
        if (req.user.role === 'owner' && facDoc.data().ownerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not your facility' });
        }
        await db.collection('courts').doc(req.params.courtId).delete();
        res.json({ message: 'Court deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;