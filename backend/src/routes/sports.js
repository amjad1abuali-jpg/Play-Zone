const express = require('express');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();
router.get('/', async (req, res) => {
    try {
        const db = getDb();
        const snapshot = await db.collection('sports').orderBy('order').get();
        const sports = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        res.json(sports);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.post('/', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const { name, nameAr, icon, order } = req.body;
        const ref = db.collection('sports').doc();
        const sport = { id: ref.id, name, nameAr, icon: icon || null, order: order || 0 };
        await ref.set(sport);
        res.status(201).json(sport);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;