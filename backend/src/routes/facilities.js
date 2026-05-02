const express = require('express');
const { body } = require('express-validator');
const { getDb } = require('../config/firestore');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { v4: uuidv4 } = require('uuid');
const https = require('https');
const http = require('http');
const router = express.Router();
function parseCoordsFromUrl(url) {
    if (!url) return null;
    const patterns = [
        /@(-?\d+\.\d+),(-?\d+\.\d+)/,
        /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/,
        /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
        /ll=(-?\d+\.\d+),(-?\d+\.\d+)/,
        /place\/(-?\d+\.\d+),(-?\d+\.\d+)/,
        /\?q=([^,&]+),([^,&]+)/,
    ];
    for (const p of patterns) {
        const m = url.match(p);
        if (m) {
            const lat = parseFloat(m[1]);
            const lng = parseFloat(m[2]);
            if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };
        }
    }
    return null;
}
function resolveRedirect(url, maxRedirects = 5) {
    return new Promise((resolve) => {
        if (maxRedirects <= 0) { resolve(url); return; }
        try {
            const lib = url.startsWith('https') ? https : http;
            const req = lib.get(url, { timeout: 5000, headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
                if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                    const next = res.headers.location.startsWith('http')
                        ? res.headers.location
                        : new URL(res.headers.location, url).href;
                    resolve(resolveRedirect(next, maxRedirects - 1));
                } else {
                    resolve(url);
                }
                res.resume();
            });
            req.on('error', () => resolve(url));
            req.on('timeout', () => { req.destroy(); resolve(url); });
        } catch { resolve(url); }
    });
}
async function resolveLocationUrl(locationUrl) {
    if (!locationUrl) return null;
    const direct = parseCoordsFromUrl(locationUrl);
    if (direct) return direct;
    try {
        const finalUrl = await resolveRedirect(locationUrl);
        return parseCoordsFromUrl(finalUrl);
    } catch { return null; }
}
function normalizeArabic(text) {
    if (!text) return '';
    return text
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/[ى]/g, 'ي')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .replace(/[\u064B-\u0652]/g, '') // remove harakat
        .toLowerCase()
        .trim();
}

const ARABIC_MAPPING = {
    'كره': 'football', 'القدم': 'football', 'سله': 'basketball', 'تنس': 'tennis',
    'طاوله': 'table', 'بادل': 'padel', 'سباحه': 'swimming', 'مسبح': 'swimming',
    'ركض': 'running', 'جري': 'running', 'جم': 'gym', 'جيم': 'fitness', 'لياقه': 'fitness',
    'عمان': 'amman', 'اربد': 'irbid', 'زرقاء': 'zarqa', 'عقبه': 'aqaba', 'جرش': 'jerash',
    'مادبا': 'madaba', 'كرك': 'karak', 'سلط': 'salt', 'مفرق': 'mafraq', 'عجلون': 'ajloun',
    'طفيله': 'tafilah', 'معان': 'maan', 'ملاعب': 'facilities', 'ملعب': 'facility',
    'الكره': 'ball', 'السله': 'basketball', 'الطاوله': 'table', 'الطائره': 'volleyball'
};
router.get('/suggestions', async (req, res) => {
    try {
        const { q = '' } = req.query;
        if (!q || q.length < 2) return res.json([]);
        const db = getDb();
        const term = q.toLowerCase();
        const normTerm = normalizeArabic(term);
        const snap = await db.collection('facilities').where('isApproved', '==', true).get();
        const facilities = snap.docs.map(d => d.data());
        const suggestions = new Set();
        const results = [];
        facilities.forEach(f => {
            if (f.name.toLowerCase().includes(term) || normalizeArabic(f.name).includes(normTerm)) {
                if (!suggestions.has(`fac:${f.name}`)) {
                    suggestions.add(`fac:${f.name}`);
                    results.push({ type: 'facility', text: f.name, id: f.id });
                }
            }
        });
        facilities.forEach(f => {
            const areaText = `${f.area}, ${f.city}`;
            if (areaText.toLowerCase().includes(term) || normalizeArabic(areaText).includes(normTerm)) {
                if (!suggestions.has(`area:${areaText}`)) {
                    suggestions.add(`area:${areaText}`);
                    results.push({ type: 'location', text: areaText, area: f.area, city: f.city });
                }
            }
        });
        const sportsSnap = await db.collection('sports').get();
        sportsSnap.forEach(doc => {
            const s = doc.data();
            if (s.name.toLowerCase().includes(term) || (s.nameAr && normalizeArabic(s.nameAr).includes(normTerm))) {
                if (!suggestions.has(`sport:${s.name}`)) {
                    suggestions.add(`sport:${s.name}`);
                    results.push({ type: 'sport', text: s.nameAr || s.name, sportId: s.id });
                }
            }
        });
        res.json(results.slice(0, 8));
    } catch (err) {
        console.error('Suggestions error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.post('/resolve-locations', authenticate, authorize('admin'), async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('facilities').get();
        const results = [];
        for (const doc of snap.docs) {
            const d = doc.data();
            if (d.locationUrl && !d.geoLocation) {
                const geo = await resolveLocationUrl(d.locationUrl);
                if (geo) {
                    await doc.ref.update({ geoLocation: geo });
                    results.push({ id: doc.id, name: d.name, geo });
                }
            }
        }
        res.json({ resolved: results.length, facilities: results });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});
router.get('/ads', async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('ads').get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        console.error('Error fetching ads:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/', async (req, res) => {
    try {
        const db = getDb();
        let query = db.collection('facilities').where('isApproved', '==', true);
        if (req.query.city) query = query.where('city', '==', req.query.city);
        if (req.query.area) query = query.where('area', '==', req.query.area);
        if (req.query.sport) query = query.where('sportsSupported', 'array-contains', req.query.sport.toLowerCase());
        const limit = parseInt(req.query.limit) || 20;
        const page = parseInt(req.query.page) || 1;
        const snapshot = await query.limit(1000).get(); // Limit raw fetch to 1k docs max
        let facilities = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        if (req.query.search) {
            const rawSearch = req.query.search.toLowerCase();
            const keywords = rawSearch.split(/\s+/).filter(Boolean);
            
            facilities = facilities.filter(f => {
                const searchStr = `${f.name} ${f.city} ${f.area} ${f.address || ''} ${f.description || ''} ${(f.sportsSupported || []).join(' ')}`;
                const normalizedStr = normalizeArabic(searchStr);
                const lowercaseStr = searchStr.toLowerCase();
                
                return keywords.every(kw => {
                    const normalizedKw = normalizeArabic(kw);
                    const mappedEn = ARABIC_MAPPING[normalizedKw];
                    
                    return lowercaseStr.includes(kw.toLowerCase()) || 
                           normalizedStr.includes(normalizedKw) || 
                           (mappedEn && (lowercaseStr.includes(mappedEn) || normalizedStr.includes(mappedEn)));
                });
            });
            if (!req.query.sort) {
                const s = rawSearch;
                facilities.sort((a, b) => {
                    const an = a.name.toLowerCase();
                    const bn = b.name.toLowerCase();
                    if (an === s && bn !== s) return -1;
                    if (bn === s && an !== s) return 1;
                    if (an.startsWith(s) && !bn.startsWith(s)) return -1;
                    if (bn.startsWith(s) && !an.startsWith(s)) return 1;
                    if (keywords.length > 0) {
                        const first = keywords[0];
                        if (an.startsWith(first) && !bn.startsWith(first)) return -1;
                        if (bn.startsWith(first) && !an.startsWith(first)) return 1;
                    }
                    return 0;
                });
            }
        }
        if (req.query.ratingMin) {
            facilities = facilities.filter(f => (f.ratingAvg || 0) >= parseFloat(req.query.ratingMin));
        }
        if (req.query.priceMin) {
            facilities = facilities.filter(f => (f.priceFrom || Infinity) >= parseFloat(req.query.priceMin));
        }
        if (req.query.priceMax) {
            facilities = facilities.filter(f => (f.priceFrom || 0) <= parseFloat(req.query.priceMax));
        }
        if (req.query.amenities) {
            const ams = req.query.amenities.split(',');
            facilities = facilities.filter(f =>
                ams.every(a => f.amenities && f.amenities.includes(a))
            );
        }
        if (req.query.paymentMethod) {
            facilities = facilities.filter(f =>
                f.paymentMethods && f.paymentMethods.includes(req.query.paymentMethod)
            );
        }
        const sort = req.query.sort || 'rating';
        facilities.sort((a, b) => {
            // Tier 1: Featured always comes first
            if (a.isFeatured && !b.isFeatured) return -1;
            if (!a.isFeatured && b.isFeatured) return 1;
            
            // Tier 2: Among featured, higher amount wins
            if (a.isFeatured && b.isFeatured) {
                if ((b.featuredAmount || 0) !== (a.featuredAmount || 0)) {
                    return (b.featuredAmount || 0) - (a.featuredAmount || 0);
                }
                // Same amount? Newest featured date wins
                return new Date(b.featuredAt || 0) - new Date(a.featuredAt || 0);
            }

            // Tier 3: For non-featured (or tie-break), follow requested sort
            if (sort === 'rating') return (b.ratingAvg || 0) - (a.ratingAvg || 0);
            if (sort === 'price') return (a.priceFrom || 0) - (b.priceFrom || 0);
            return 0;
        });
        const total = facilities.length;
        facilities = facilities.slice((page - 1) * limit, page * limit);
        res.json({ total, page, limit, data: facilities });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:id', async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('facilities').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Facility not found' });
        res.json({ id: doc.id, ...doc.data() });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:id/availability', async (req, res) => {
    try {
        const db = getDb();
        const { date } = req.query;
        if (!date) return res.status(400).json({ error: 'date query param required (YYYY-MM-DD)' });
        const courtsSnap = await db.collection('courts').where('facilityId', '==', req.params.id).get();
        const courts = courtsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const bookingsSnap = await db
            .collection('bookings')
            .where('facilityId', '==', req.params.id)
            .where('date', '==', date)
            .where('status', 'in', ['pending', 'confirmed'])
            .get();
        const bookedSlots = bookingsSnap.docs.map(d => d.data());
        const result = courts.map(court => {
            const booked = bookedSlots
                .filter(b => b.courtId === court.id)
                .map(b => ({ startTime: b.startTime, endTime: b.endTime }));
            return { courtId: court.id, courtName: court.name, bookedSlots: booked };
        });
        res.json({ date, courts: result });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
router.post(
    '/',
    authenticate,
    authorize('owner', 'admin'),
    [
        body('name').trim().notEmpty(),
        body('address').trim().notEmpty(),
        body('city').trim().notEmpty(),
        body('area').trim().notEmpty(),
        body('sportsSupported').isArray({ min: 1 }),
    ],
    validate,
    async (req, res) => {
        try {
            const db = getDb();
            const ownerId = req.user.role === 'admin' ? req.body.ownerId : req.user.uid;
            const now = new Date().toISOString();
            const id = uuidv4();
            const facility = {
                id,
                ownerId,
                name: req.body.name,
                description: req.body.description || '',
                address: req.body.address,
                city: req.body.city,
                area: req.body.area,
                geoLocation: req.body.geoLocation || null,
                sportsSupported: req.body.sportsSupported,
                images: req.body.images || [],
                amenities: req.body.amenities || [],
                paymentMethods: req.body.paymentMethods || ['cash'],
                policies: req.body.policies || {},
                ratingAvg: 0,
                reviewCount: 0,
                priceFrom: req.body.priceFrom || null,
                isFeatured: false,
                isApproved: true, // auto-approve for testing Flow
                locationUrl: req.body.locationUrl || null,
                createdAt: now,
                updatedAt: now,
            };
            await db.collection('facilities').doc(id).set(facility);
            res.status(201).json(facility);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: 'Server error' });
        }
    }
);
router.put('/:id', authenticate, authorize('owner', 'admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('facilities').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Facility not found' });
        const facility = doc.data();
        if (req.user.role === 'owner' && facility.ownerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not your facility' });
        }
        const allowed = ['name', 'description', 'address', 'city', 'area', 'geoLocation',
            'sportsSupported', 'images', 'amenities', 'paymentMethods', 'policies', 'priceFrom', 'photoUrl', 'photos', 'locationUrl'];
        const updates = {};
        allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
        updates.updatedAt = new Date().toISOString();
        await db.collection('facilities').doc(req.params.id).update(updates);
        res.json({ id: req.params.id, ...facility, ...updates });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.delete('/:id', authenticate, authorize('owner', 'admin'), async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('facilities').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Facility not found' });
        if (req.user.role === 'owner' && doc.data().ownerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not your facility' });
        }
        await db.collection('facilities').doc(req.params.id).delete();
        res.json({ message: 'Facility deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/owner/mine', authenticate, authorize('owner'), async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('facilities').where('ownerId', '==', req.user.uid).get();
        const facilities = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        res.json(facilities);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/:id/reviews', async (req, res) => {
    try {
        const db = getDb();
        const snap = await db.collection('facilities').doc(req.params.id).collection('reviews').orderBy('createdAt', 'desc').get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { res.status(500).json({ error: 'Server error' }); }
});
router.post('/:id/reviews', authenticate, authorize('player'), [
    body('rating').isInt({ min: 1, max: 5 }),
    body('comment').optional().isString().isLength({ max: 500 }),
], validate, async (req, res) => {
    try {
        const db = getDb();
        const { rating, comment } = req.body;
        const facRef = db.collection('facilities').doc(req.params.id);
        const facDoc = await facRef.get();
        if (!facDoc.exists) return res.status(404).json({ error: 'Facility not found' });
        const reviewId = uuidv4();
        const review = { id: reviewId, userId: req.user.uid, userName: req.user.name || 'Player', rating, comment: comment || '', createdAt: new Date().toISOString() };
        await facRef.collection('reviews').doc(reviewId).set(review);
        const allSnap = await facRef.collection('reviews').get();
        const ratings = allSnap.docs.map(d => d.data().rating);
        const avg = parseFloat((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1));
        await facRef.update({ ratingAvg: avg, reviewCount: ratings.length });
        res.status(201).json(review);
    } catch (err) { console.error(err); res.status(500).json({ error: 'Server error' }); }
});
module.exports = router;