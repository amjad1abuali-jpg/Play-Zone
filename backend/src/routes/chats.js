const express = require('express');
const { body } = require('express-validator');
const admin = require('firebase-admin');
const { getDb } = require('../config/firestore');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();
router.get('/', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('chats').where('members', 'array-contains', req.user.uid).get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post(
    '/',
    authenticate,
    [
        body('name').trim().notEmpty().withMessage('Group name is required'),
        body('userIds').isArray({ min: 1 }).withMessage('At least one member is required'),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const chatId = uuidv4();
            const members = [...new Set([req.user.uid, ...req.body.userIds])];
            const unreadCounts = {};
            members.forEach(mId => {
                unreadCounts[mId] = 0;
            });
            const chat = {
                id: chatId,
                creatorId: req.user.uid,
                name: req.body.name,
                members,
                isGroup: true,
                unreadCounts,
                lastMessage: '',
                lastMessageAt: new Date().toISOString(),
                createdAt: new Date().toISOString(),
            };
            await db.collection('chats').doc(chatId).set(chat);
            res.status(201).json(chat);
        } catch (err) {
            console.error('Create group error:', err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.get('/:chatId/members', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const chatDoc = await db.collection('chats').doc(req.params.chatId).get();
        if (!chatDoc.exists) return res.status(404).json({ error: 'Chat not found' });
        const chat = chatDoc.data();
        if (!chat.members.includes(req.user.uid))
            return res.status(403).json({ error: 'Not a member of this chat' });
        const members = [];
        for (const mId of chat.members) {
            const userDoc = await db.collection('users').doc(mId).get();
            members.push({ id: mId, name: userDoc.exists ? userDoc.data().name : `User ${mId.slice(0, 5)}` });
        }
        res.json(members);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:chatId/messages', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const chatDoc = await db.collection('chats').doc(req.params.chatId).get();
        if (!chatDoc.exists) return res.status(404).json({ error: 'Chat not found' });
        if (!chatDoc.data().members.includes(req.user.uid))
            return res.status(403).json({ error: 'Not a member of this chat' });
        const snap = await db
            .collection('chats')
            .doc(req.params.chatId)
            .collection('messages')
            .orderBy('createdAt', 'asc')
            .limit(100)
            .get();
        const messages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        const userDoc = await db.collection('users').doc(req.user.uid).get();
        const blockedUsers = userDoc.data()?.blockedUsers || [];
        if (chatDoc.data().unreadCounts && chatDoc.data().unreadCounts[req.user.uid] !== 0) {
            await chatDoc.ref.update({
                [`unreadCounts.${req.user.uid}`]: 0
            });
        }
        res.json(messages.filter(m => !blockedUsers.includes(m.senderId)));
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post(
    '/:chatId/messages',
    authenticate,
    [body('text').trim().notEmpty().withMessage('Message text is required')],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const chatDoc = await db.collection('chats').doc(req.params.chatId).get();
            if (!chatDoc.exists) return res.status(404).json({ error: 'Chat not found' });
            const chat = chatDoc.data();
            if (!chat.members.includes(req.user.uid))
                return res.status(403).json({ error: 'Not a member of this chat' });
            if (chat.members.length === 2 && !chat.teamPostId) {
                const otherId = chat.members.find(m => m !== req.user.uid);
                const otherDoc = await db.collection('users').doc(otherId).get();
                if (otherDoc.data()?.blockedUsers?.includes(req.user.uid)) {
                    return res.status(403).json({ error: 'You are blocked by this user' });
                }
            }
            const msgId = uuidv4();
            const message = {
                id: msgId,
                senderId: req.user.uid,
                senderName: req.user.name,
                text: req.body.text,
                createdAt: new Date().toISOString(),
                readBy: [req.user.uid],
            };
            await db.collection('chats').doc(req.params.chatId)
                .collection('messages').doc(msgId).set(message);
            const unreadCounts = chat.unreadCounts || {};
            chat.members.forEach(mId => {
                if (mId !== req.user.uid) {
                    unreadCounts[mId] = (unreadCounts[mId] || 0) + 1;
                }
            });
            const chatUpdates = {
                lastMessage: req.body.text,
                lastMessageAt: message.createdAt,
                unreadCounts
            };
            await db.collection('chats').doc(req.params.chatId).update(chatUpdates);
            res.status(201).json(message);
        } catch (err) {
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.patch('/:chatId/remove-member', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const { userId } = req.body;
        const chatDoc = await db.collection('chats').doc(req.params.chatId).get();
        if (!chatDoc.exists) return res.status(404).json({ error: 'Chat not found' });
        const chat = chatDoc.data();
        if (chat.teamPostId) {
            const postDoc = await db.collection('teamPosts').doc(chat.teamPostId).get();
            if (postDoc.exists && postDoc.data().creatorId !== req.user.uid) {
                return res.status(403).json({ error: 'Only the creator can remove members' });
            }
        } else if (chat.creatorId !== req.user.uid) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        const newMembers = (chat.members || []).filter(m => m !== userId);
        await db.collection('chats').doc(req.params.chatId).update({ members: newMembers });
        res.json({ message: 'Member removed', members: newMembers });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/:chatId', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const { name } = req.body;
        const chatDoc = await db.collection('chats').doc(req.params.chatId).get();
        if (!chatDoc.exists) return res.status(404).json({ error: 'Chat not found' });
        const chat = chatDoc.data();
        if (chat.teamPostId) {
            const postDoc = await db.collection('teamPosts').doc(chat.teamPostId).get();
            if (postDoc.exists && postDoc.data().creatorId !== req.user.uid) {
                return res.status(403).json({ error: 'Only the creator can rename' });
            }
        } else if (chat.creatorId && chat.creatorId !== req.user.uid) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        await db.collection('chats').doc(req.params.chatId).update({ name });
        res.json({ message: 'Chat updated', name });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.post('/block', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const { targetUserId } = req.body;
        if (!targetUserId) return res.status(400).json({ error: 'targetUserId required' });
        await db.collection('users').doc(req.user.uid).update({
            blockedUsers: admin.firestore.FieldValue.arrayUnion(targetUserId)
        });
        res.json({ message: 'User blocked' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.patch('/:chatId/messages/:messageId', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const { text } = req.body;
        const msgRef = db.collection('chats').doc(req.params.chatId).collection('messages').doc(req.params.messageId);
        const msgDoc = await msgRef.get();
        if (!msgDoc.exists) return res.status(404).json({ error: 'Message not found' });
        if (msgDoc.data().senderId !== req.user.uid) return res.status(403).json({ error: 'You can only edit your own messages' });
        await msgRef.update({ text, updatedAt: new Date().toISOString() });
        res.json({ id: req.params.messageId, text });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.delete('/:chatId/messages/:messageId', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const msgRef = db.collection('chats').doc(req.params.chatId).collection('messages').doc(req.params.messageId);
        const msgDoc = await msgRef.get();
        if (!msgDoc.exists) return res.status(404).json({ error: 'Message not found' });
        const chatDoc = await db.collection('chats').doc(req.params.chatId).get();
        const chat = chatDoc.data();
        const isSender = msgDoc.data().senderId === req.user.uid;
        let isAdmin = chat.creatorId === req.user.uid;
        if (!isAdmin && chat.teamPostId) {
            const postDoc = await db.collection('teamPosts').doc(chat.teamPostId).get();
            if (postDoc.exists && postDoc.data().creatorId === req.user.uid) isAdmin = true;
        }
        if (!isSender && !isAdmin) return res.status(403).json({ error: 'Forbidden' });
        await msgRef.delete();
        res.json({ message: 'Message deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.delete('/:chatId', authenticate, async (req, res) => {
    try {
        const db = getDb();
        const chatDoc = await db.collection('chats').doc(req.params.chatId).get();
        if (!chatDoc.exists) return res.status(404).json({ error: 'Chat not found' });
        const chat = chatDoc.data();
        let isAdmin = chat.creatorId === req.user.uid;
        if (!isAdmin && chat.teamPostId) {
            const postDoc = await db.collection('teamPosts').doc(chat.teamPostId).get();
            if (postDoc.exists && postDoc.data().creatorId === req.user.uid) isAdmin = true;
        }
        if (!isAdmin) return res.status(403).json({ error: 'Only the creator can delete the group' });
        const msgs = await db.collection('chats').doc(req.params.chatId).collection('messages').get();
        const batch = db.batch();
        msgs.forEach(d => batch.delete(d.ref));
        batch.delete(db.collection('chats').doc(req.params.chatId));
        await batch.commit();
        res.json({ message: 'Chat deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;