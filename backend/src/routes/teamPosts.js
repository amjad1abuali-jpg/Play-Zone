const express = require('express');
const { body } = require('express-validator');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { v4: uuidv4 } = require('uuid');
const admin = require('firebase-admin');
const router = express.Router();
router.get('/', async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('teamPosts').get();
        let posts = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(p => p.status === (req.query.status || 'open'))
            .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        if (req.query.city) posts = posts.filter(p => p.city === req.query.city);
        if (req.query.sport) posts = posts.filter(p => p.sportType === req.query.sport);
        if (req.query.area) posts = posts.filter(p => p.area === req.query.area);
        res.json(posts);
    } catch (err) {
        console.error('Team posts error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:id', async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('teamPosts').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Post not found' });
        res.json({ id: doc.id, ...doc.data() });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post(
    '/',
    authenticate,
    authorize('player'),
    [
        body('sportType').notEmpty(),
        body('dateTime').notEmpty(),
        body('neededPlayers').isInt({ min: 1 }),
        body('skillLevel').isIn(['beginner', 'intermediate', 'advanced']),
        body('city').notEmpty(),
        body('area').optional().trim(),
        body('teamName').optional().trim(),
        body('notes').optional().trim(),
        body('facilityId').notEmpty().withMessage('facilityId is required'),
        body('facilityName').optional().trim(),
        body('contributionJOD').isFloat({ min: 0.1 }).withMessage('contributionJOD must be > 0'),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const id = uuidv4();
            const post = {
                id,
                creatorId: req.user.uid,
                creatorName: req.user.name,
                sportType: req.body.sportType,
                teamName: req.body.teamName || `${req.body.sportType} Match`,
                city: req.body.city,
                area: req.body.area || null,
                dateTime: req.body.dateTime,
                neededPlayers: req.body.neededPlayers,
                skillLevel: req.body.skillLevel,
                notes: req.body.notes || '',
                facilityId: req.body.facilityId,
                facilityName: req.body.facilityName || '',
                contributionJOD: parseFloat(req.body.contributionJOD),
                status: 'open',
                acceptedCount: 0,
                acceptedMembers: [],
                createdAt: new Date().toISOString(),
            };
            await db.collection('teamPosts').doc(id).set(post);
            res.status(201).json(post);
        } catch (err) {
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.post('/:id/join-request', authenticate, authorize('player'), async (req, res) => {
    try {
        const db = getDb();
        const postDoc = await db.collection('teamPosts').doc(req.params.id).get();
        if (!postDoc.exists) return res.status(404).json({ error: 'Post not found' });
        const post = postDoc.data();
        if (post.status !== 'open') return res.status(400).json({ error: 'Post is no longer open' });
        if (post.creatorId === req.user.uid) return res.status(400).json({ error: 'Cannot join your own post' });
        const existing = await db
            .collection('teamJoinRequests')
            .where('teamPostId', '==', req.params.id)
            .where('userId', '==', req.user.uid)
            .get();
        if (!existing.empty) return res.status(409).json({ error: 'Already requested' });
        const id = uuidv4();
        const request = {
            id,
            teamPostId: req.params.id,
            creatorId: post.creatorId, // stored so Firestore can filter by creatorId
            userId: req.user.uid,
            userName: req.user.name,
            paymentId: req.body.paymentId || null,
            status: 'pending',
            createdAt: new Date().toISOString(),
        };
        await db.collection('teamJoinRequests').doc(id).set(request);
        res.status(201).json(request);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/requests/:requestId', authenticate, authorize('player'), async (req, res) => {
    try {
        const db = getDb();
        const { status } = req.body; // accept or reject
        if (!['accepted', 'rejected'].includes(status)) return res.status(400).json({ error: 'status: accepted | rejected' });
        const reqDoc = await db.collection('teamJoinRequests').doc(req.params.requestId).get();
        if (!reqDoc.exists) return res.status(404).json({ error: 'Request not found' });
        const joinReq = reqDoc.data();
        if (joinReq.status === 'accepted' || joinReq.status === 'rejected') {
            return res.status(400).json({ error: 'Request already processed' });
        }
        const postDoc = await db.collection('teamPosts').doc(joinReq.teamPostId).get();
        const post = postDoc.data();
        if (post.creatorId !== req.user.uid) {
            return res.status(403).json({ error: 'Only the post creator can respond' });
        }
        const batch = db.batch();
        batch.update(db.collection('teamJoinRequests').doc(req.params.requestId), { status });
        if (status === 'rejected' && joinReq.paymentId) {
            try {
                const payDoc = await db.collection('payments').doc(joinReq.paymentId).get();
                if (payDoc.exists && payDoc.data().status === 'captured') {
                    const payData = payDoc.data();
                    const refundAmount = payData.amountJOD;
                    const refundId = uuidv4();
                    const refund = {
                        id: refundId,
                        userId: joinReq.userId,
                        teamPostId: joinReq.teamPostId,
                        requestId: joinReq.id,
                        paymentId: joinReq.paymentId,
                        amountJOD: refundAmount,
                        type: 'team_join_refund',
                        status: 'succeeded',
                        createdAt: new Date().toISOString(),
                    };
                    batch.set(db.collection('refunds').doc(refundId), refund);
                    batch.update(db.collection('users').doc(joinReq.userId), {
                        walletBalance: admin.firestore.FieldValue.increment(refundAmount),
                        updatedAt: new Date().toISOString()
                    });
                    batch.update(db.collection('payments').doc(joinReq.paymentId), {
                        status: 'refunded',
                        refundId,
                        updatedAt: new Date().toISOString()
                    });
                }
            } catch (err) {
                console.error('Rejection refund error:', err);
            }
        }
        if (status === 'accepted') {
        }
        if (status === 'rejected') {
            await batch.commit();
        } else {
            await db.collection('teamJoinRequests').doc(req.params.requestId).update({ status });
        }
        res.json({ message: `Request ${status}`, status });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:id/requests', authenticate, authorize('player'), async (req, res) => {
    try {
        const db = getDb();
        const postDoc = await db.collection('teamPosts').doc(req.params.id).get();
        if (!postDoc.exists) return res.status(404).json({ error: 'Post not found' });
        if (postDoc.data().creatorId !== req.user.uid) return res.status(403).json({ error: 'Forbidden' });
        const snap = await db.collection('teamJoinRequests').where('teamPostId', '==', req.params.id).get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch(
    '/:id',
    authenticate,
    authorize('player'),
    [
        body('sportType').optional().notEmpty(),
        body('dateTime').optional().notEmpty(),
        body('neededPlayers').optional().isInt({ min: 1 }),
        body('skillLevel').optional().isIn(['beginner', 'intermediate', 'advanced']),
        body('city').optional().notEmpty(),
        body('area').optional().trim(),
        body('notes').optional().trim(),
        body('teamName').optional().trim(),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const postDoc = await db.collection('teamPosts').doc(req.params.id).get();
            if (!postDoc.exists) return res.status(404).json({ error: 'Post not found' });
            if (postDoc.data().creatorId !== req.user.uid) return res.status(403).json({ error: 'Forbidden' });
            const updates = {};
            const fields = ['sportType', 'city', 'area', 'dateTime', 'neededPlayers', 'skillLevel', 'notes', 'teamName', 'facilityId', 'facilityName', 'contributionJOD'];
            fields.forEach(f => {
                if (req.body[f] !== undefined) updates[f] = req.body[f];
            });
            await db.collection('teamPosts').doc(req.params.id).update(updates);
            res.json({ id: req.params.id, ...postDoc.data(), ...updates });
        } catch (err) {
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.delete('/:id', authenticate, authorize('player'), async (req, res) => {
    try {
        const db = getDb();
        const postDoc = await db.collection('teamPosts').doc(req.params.id).get();
        if (!postDoc.exists) return res.status(404).json({ error: 'Post not found' });
        if (postDoc.data().creatorId !== req.user.uid) return res.status(403).json({ error: 'Forbidden' });
        const batch = db.batch();
        const requestsSnap = await db.collection('teamJoinRequests').where('teamPostId', '==', req.params.id).get();
        for (const reqDoc of requestsSnap.docs) {
            const joinReq = reqDoc.data();
            if (joinReq.paymentId && joinReq.status !== 'rejected') {
                try {
                    const payDoc = await db.collection('payments').doc(joinReq.paymentId).get();
                    if (payDoc.exists && payDoc.data().status === 'captured') {
                        const payData = payDoc.data();
                        const refundAmount = payData.amountJOD;
                        const refundId = uuidv4();
                        const refund = {
                            id: refundId,
                            userId: joinReq.userId,
                            teamPostId: joinReq.teamPostId,
                            requestId: joinReq.id,
                            paymentId: joinReq.paymentId,
                            amountJOD: refundAmount,
                            type: 'team_match_deleted_refund',
                            status: 'succeeded',
                            createdAt: new Date().toISOString(),
                        };
                        batch.set(db.collection('refunds').doc(refundId), refund);
                        batch.update(db.collection('users').doc(joinReq.userId), {
                            walletBalance: admin.firestore.FieldValue.increment(refundAmount),
                            updatedAt: new Date().toISOString()
                        });
                        batch.update(db.collection('payments').doc(joinReq.paymentId), {
                            status: 'refunded',
                            refundId,
                            updatedAt: new Date().toISOString()
                        });
                    }
                } catch (err) {
                    console.error('Deletion refund error:', err);
                }
            }
            batch.delete(reqDoc.ref);
        }
        const chatSnap = await db.collection('chats').where('teamPostId', '==', req.params.id).get();
        if (!chatSnap.empty) {
            for (const chatDoc of chatSnap.docs) {
                const msgs = await chatDoc.ref.collection('messages').get();
                msgs.forEach(d => batch.delete(d.ref));
                batch.delete(chatDoc.ref);
            }
        }
        batch.delete(db.collection('teamPosts').doc(req.params.id));
        await batch.commit();
        res.json({ message: 'Post deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;