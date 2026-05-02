const jwt = require('jsonwebtoken');
const { getDb } = require('../config/firestore');
/**
 * Verify JWT and attach user to req.user
 */
async function authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const db = getDb();
        const userDoc = await db.collection('users').doc(payload.uid).get();
        if (!userDoc.exists) return res.status(401).json({ error: 'User not found' });
        req.user = { uid: payload.uid, ...userDoc.data() };
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid token' });
    }
}
/**
 * Require specific roles: authorize('admin') or authorize('owner', 'admin')
 */
function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
        }
        next();
    };
}
module.exports = { authenticate, authorize };