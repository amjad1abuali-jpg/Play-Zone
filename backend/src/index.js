const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const YAML = require('yamljs');
const swaggerUi = require('swagger-ui-express');
const { initFirestore } = require('./config/firestore');
const authRoutes = require('./routes/auth');
const sportsRoutes = require('./routes/sports');
const facilitiesRoutes = require('./routes/facilities');
const courtsRoutes = require('./routes/courts');
const bookingsRoutes = require('./routes/bookings');
const reviewsRoutes = require('./routes/reviews');
const storesRoutes = require('./routes/stores');
const teamPostsRoutes = require('./routes/teamPosts');
const chatsRoutes = require('./routes/chats');
const ownerRoutes = require('./routes/owner');
const adminRoutes = require('./routes/admin');
const paymentsRoutes = require('./routes/payments');
initFirestore();
const app = express();
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get('/health', (req, res) => res.json({ status: 'OK', time: new Date().toISOString() }));
try {
    const swaggerDoc = YAML.load(path.join(__dirname, '../docs/swagger.yaml'));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc));
} catch (e) {
    console.warn('Swagger docs not available:', e.message);
}
app.use('/api/auth', authRoutes);
app.use('/api/sports', sportsRoutes);
app.use('/api/facilities', facilitiesRoutes);
app.use('/api/facilities/:facilityId/courts', courtsRoutes);
app.use('/api/facilities/:facilityId/reviews', reviewsRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/stores', storesRoutes);
app.use('/api/team-posts', teamPostsRoutes);
app.use('/api/chats', chatsRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentsRoutes);
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
    console.log(`🔌 API accessible at http://localhost:${PORT}/api`);
});
module.exports = app;