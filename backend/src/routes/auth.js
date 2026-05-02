const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { getDb } = require('../config/firestore');
const { validate } = require('../middleware/validate');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const express = require('express');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.get('/me', authenticate, async (req, res) => {
    try {
        const { passwordHash: _, ...safeUser } = req.user;
        if (req.user.role === 'owner') {
            const { getDb } = require('../config/firestore');
            const db = getDb();
            const ownerDoc = await db.collection('owners').doc(req.user.uid).get();
            if (ownerDoc.exists) {
                const data = ownerDoc.data();
                safeUser.pendingFees = data.pendingFees || 0;
                safeUser.savedCard = data.savedCard || null;
            }
        }
        res.json(safeUser);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,
    message: { error: 'Too many requests, please try again later.' },
});
router.post(
    '/register',
    authLimiter,
    [
        body('name').trim().notEmpty().withMessage('Name is required'),
        body('email').matches(/^[^\s@]+@[^\s@]+\.com$/).withMessage('Valid email required (must end in .com)'),
        body('password').matches(/^(?=.*[a-zA-Z])(?=.*[0-9]).{8,}$/).withMessage('Password must contain letters and numbers, minimum 8 characters'),
        body('role').optional().isIn(['player', 'owner', 'admin']).withMessage('Role must be player, owner or admin'),
        body('phone').notEmpty().withMessage('Phone number is required'),
        body('city').optional().trim(),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const { name, email, password, role = 'player', phone, city } = req.body;
            const existing = await db.collection('users').where('email', '==', email).get();
            if (!existing.empty) return res.status(409).json({ error: 'Email already registered' });
            const passwordHash = await bcrypt.hash(password, 12);
            const uid = uuidv4();
            const now = new Date().toISOString();
            const userData = {
                id: uid,
                name,
                email,
                passwordHash,
                role,
                phone: phone || null,
                city: city || null,
                walletBalance: 0,
                createdAt: now,
                isActive: true,
                isApproved: role === 'player' ? true : false, // Admins/Owners need approval
            };
            await db.collection('users').doc(uid).set(userData);
            if (role === 'owner') {
                await db.collection('owners').doc(uid).set({
                    userId: uid,
                    businessName: name,
                    verificationStatus: 'pending',
                    createdAt: now,
                });
            }
            const token = jwt.sign({ uid, role }, process.env.JWT_SECRET, {
                expiresIn: process.env.JWT_EXPIRES_IN || '7d',
            });
            const { passwordHash: _, ...safeUser } = userData;
            res.status(201).json({ token, user: safeUser });
        } catch (err) {
            console.error('Register error:', err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.post(
    '/login',
    authLimiter,
    [
        body('email').matches(/^.+@.+$/).withMessage('Valid email required'),
        body('password').notEmpty().withMessage('Password required'),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const { email, password } = req.body;
            const snapshot = await db.collection('users').where('email', '==', email).get();
            if (snapshot.empty) return res.status(401).json({ error: 'Invalid credentials' });
            const userDoc = snapshot.docs[0];
            const user = userDoc.data();
            if (!user.isActive) return res.status(403).json({ error: 'Account is suspended' });
            const valid = await bcrypt.compare(password, user.passwordHash);
            if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
            const token = jwt.sign({ uid: user.id, role: user.role }, process.env.JWT_SECRET, {
                expiresIn: process.env.JWT_EXPIRES_IN || '7d',
            });
            const { passwordHash: _, ...safeUser } = user;
            res.json({ token, user: safeUser });
        } catch (err) {
            console.error('Login error:', err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.post(
    '/forgot-password',
    authLimiter,
    [body('email').isEmail().withMessage('Valid email required')],
    validate,
    async (req, res) => {
        res.json({
            message: 'If an account with that email exists, a reset link has been sent.',
        });
    }
);
router.get('/search', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const { q = '' } = req.query;
        const snap = await db.collection('teamJoinRequests')
            .where('creatorId', '==', req.user.uid)
            .where('status', '==', 'accepted')
            .get();
        const acceptedUserIds = new Set();
        const results = [];
        snap.forEach(doc => {
            const data = doc.data();
            if (!acceptedUserIds.has(data.userId)) {
                if (!q || data.userName.toLowerCase().includes(q.toLowerCase())) {
                    acceptedUserIds.add(data.userId);
                    results.push({
                        id: data.userId,
                        name: data.userName
                    });
                }
            }
        });
        res.json(results);
    } catch (err) {
        console.error('Search error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;