const express = require('express');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();
router.get('/', async (req, res) => {
    try {
        const db = getDb();
        let query = db.collection('stores');
        if (req.query.city) query = query.where('city', '==', req.query.city);
        if (req.query.area) query = query.where('area', '==', req.query.area);
        if (req.query.category) query = query.where('categories', 'array-contains', req.query.category);
        const snap = await query.get();
        let stores = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        res.json(stores);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:id', async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('stores').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Store not found' });
        res.json({ id: doc.id, ...doc.data() });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post('/', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const id = uuidv4();
        const store = {
            id,
            name: req.body.name || '',
            address: req.body.address || '',
            city: req.body.city || 'Amman',
            phone: req.body.phone || '',
            whatsapp: req.body.whatsapp || '',
            hours: req.body.hours || '',
            description: req.body.description || '',
            categories: req.body.categories || [],
            locationUrl: req.body.locationUrl || '',
            createdAt: new Date().toISOString(),
        };
        await db.collection('stores').doc(id).set(store);
        res.status(201).json(store);
    } catch (err) {
        console.error('Create store error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('stores').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Store not found' });
        const allowed = ['name', 'address', 'city', 'phone', 'whatsapp', 'hours', 'description', 'categories', 'locationUrl', 'area'];
        const updates = { updatedAt: new Date().toISOString() };
        allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
        await db.collection('stores').doc(req.params.id).update(updates);
        const updated = await db.collection('stores').doc(req.params.id).get();
        res.json({ id: updated.id, ...updated.data() });
    } catch (err) {
        console.error('Update store error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('stores').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Store not found' });
        await db.collection('stores').doc(req.params.id).delete();
        res.json({ message: 'Store deleted' });
    } catch (err) {
        console.error('Delete store error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;