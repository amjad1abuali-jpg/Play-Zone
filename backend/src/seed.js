require('dotenv').config();
const { initFirestore, getDb } = require('./config/firestore');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const JORDAN_CITIES = [
    { name: 'Amman', areas: ['Abdoun', 'Swefieh', 'Jubeiha', 'Khalda', 'Al-Rabieh', 'Dabouq', 'Tla Al-Ali'] },
    { name: 'Irbid', areas: ['Downtown Irbid', 'Al Hay Al Janoobi', 'University District'] },
    { name: 'Zarqa', areas: ['New Zarqa', 'Old Zarqa'] },
    { name: 'Aqaba', areas: ['Downtown Aqaba', 'Al Sakaniah'] },
    { name: 'Jerash', areas: ['City Center'] },
];
const SPORTS = [
    { id: 'football', name: 'Football', nameAr: 'كرة القدم', icon: '⚽', order: 1 },
    { id: 'padel', name: 'Padel', nameAr: 'بادل', icon: '🎾', order: 2 },
    { id: 'tennis', name: 'Tennis', nameAr: 'تنس', icon: '🏸', order: 3 },
    { id: 'basketball', name: 'Basketball', nameAr: 'كرة السلة', icon: '🏀', order: 4 },
    { id: 'volleyball', name: 'Volleyball', nameAr: 'كرة الطائرة', icon: '🏐', order: 5 },
    { id: 'swimming', name: 'Swimming', nameAr: 'سباحة', icon: '🏊', order: 6 },
    { id: 'gym', name: 'Gym / Fitness', nameAr: 'جيم', icon: '🏋️', order: 7 },
];
async function seed() {
    const db = initFirestore();
    for (const sport of SPORTS) {
        await db.collection('sports').doc(sport.id).set(sport);
    }
    const adminAccounts = [
        { id: 'admin-amjad', name: 'Amjad (Admin)', email: 'amjad@admin' },
        { id: 'admin-ahmad', name: 'Ahmad (Admin)', email: 'ahmad@admin' }
    ];
    for (const acc of adminAccounts) {
        const hash = await bcrypt.hash('amjad2004', 12);
        await db.collection('users').doc(acc.id).set({
            id: acc.id, name: acc.name, email: acc.email,
            passwordHash: hash, role: 'admin', isActive: true,
            createdAt: new Date().toISOString(),
        });
    }
    const ownerAccounts = [
        { id: 'owner-amjad', name: 'Amjad (Owner)', email: 'amjad@owner' },
        { id: 'owner-rami', name: 'Rami (Owner)', email: 'rami@owner' }
    ];
    for (const acc of ownerAccounts) {
        const hash = await bcrypt.hash('amjad2004', 12);
        await db.collection('users').doc(acc.id).set({
            id: acc.id, name: acc.name, email: acc.email,
            passwordHash: hash, role: 'owner', phone: '+962795000001',
            city: 'Amman', isActive: true, createdAt: new Date().toISOString(),
        });
        await db.collection('owners').doc(acc.id).set({
            userId: acc.id, businessName: `${acc.name}'s Sports Complex`,
            verificationStatus: 'approved', createdAt: new Date().toISOString(),
        });
    }
    const playerId = 'demo-player-id';
    const playerHash = await bcrypt.hash('amjad2004', 12);
    await db.collection('users').doc(playerId).set({
        id: playerId, name: 'Amjad (Player)', email: 'amjad@sport',
        passwordHash: playerHash, role: 'player', phone: '+962795000002',
        city: 'Amman', isActive: true, createdAt: new Date().toISOString(),
    });
    const facilities = [
        {
            name: 'Stars Sports Complex', city: 'Amman', area: 'Abdoun',
            sportsSupported: ['football', 'padel', 'tennis'],
            address: 'Abdoun Circle, Amman', priceFrom: 30,
            amenities: ['parking', 'showers', 'lighting', 'cafe', 'changing_rooms'],
            paymentMethods: ['cash', 'visa', 'deposit'],
        },
        {
            name: 'Al-Noor Football Academy', city: 'Amman', area: 'Swefieh',
            sportsSupported: ['football'],
            address: 'Swefieh, Amman', priceFrom: 25,
            amenities: ['parking', 'lighting', 'changing_rooms'],
            paymentMethods: ['cash', 'deposit'],
        },
        {
            name: 'Jubeiha Sports Club', city: 'Amman', area: 'Jubeiha',
            sportsSupported: ['football', 'basketball'],
            address: 'Jubeiha, University of Jordan District', priceFrom: 40,
            amenities: ['parking', 'showers', 'lighting', 'indoor'],
            paymentMethods: ['cash', 'visa'],
        },
        {
            name: 'Padel & Play Center', city: 'Amman', area: 'Al-Rabieh',
            sportsSupported: ['padel', 'tennis'],
            address: 'Al-Rabieh District, Amman', priceFrom: 50,
            amenities: ['parking', 'showers', 'cafe', 'lighting', 'indoor'],
            paymentMethods: ['cash', 'visa', 'deposit'],
        },
        {
            name: 'Khalda Multi-Sport', city: 'Amman', area: 'Khalda',
            sportsSupported: ['swimming', 'gym', 'basketball'],
            address: 'Khalda Main St.', priceFrom: 35,
            amenities: ['parking', 'showers', 'gym', 'pool'],
            paymentMethods: ['cash', 'visa'],
        },
    ];
    for (const fac of facilities) {
        const facId = uuidv4();
        await db.collection('facilities').doc(facId).set({
            id: facId, ownerId, ...fac,
            description: `Welcome to ${fac.name}. A top sports facility in ${fac.city}, Jordan.`,
            geoLocation: null, images: [], ratingAvg: 4.2, reviewCount: 12,
            isFeatured: fac.name === 'Stars Sports Complex',
            isApproved: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        });
        const courtId = uuidv4();
        await db.collection('courts').doc(courtId).set({
            id: courtId, facilityId: facId,
            name: `${fac.sportsSupported[0].charAt(0).toUpperCase() + fac.sportsSupported[0].slice(1)} Court 1`,
            sportType: fac.sportsSupported[0],
            specs: { indoor: fac.amenities.includes('indoor'), surface: 'artificial grass' },
            pricePerHour: fac.priceFrom,
            depositAmount: fac.paymentMethods.includes('deposit') ? fac.priceFrom * 0.3 : null,
            workingHours: { start: '07:00', end: '23:00' },
            workingDays: [0, 1, 2, 3, 4, 5, 6],
            slotDuration: 60, blockedTimes: [], isActive: true,
            createdAt: new Date().toISOString(),
        });
    }
    const stores = [
        { name: 'Sport Zone Jordan', city: 'Amman', area: 'Swefieh', address: 'Swefieh Mall', phone: '+96265000001', hours: '10:00-22:00', categories: ['shoes', 'balls', 'apparel'] },
        { name: 'Al-Riadeh Store', city: 'Amman', area: 'Downtown', address: 'King Faisal St.', phone: '+96265000002', hours: '09:00-21:00', categories: ['rackets', 'balls', 'accessories'] },
        { name: 'Irbid Sports World', city: 'Irbid', area: 'Downtown Irbid', address: 'University St.', phone: '+96227000001', hours: '10:00-20:00', categories: ['shoes', 'apparel', 'equipment'] },
    ];
    for (const store of stores) {
        const storeId = uuidv4();
        await db.collection('stores').doc(storeId).set({ id: storeId, ...store, geoLocation: null });
    }
    await db.collection('systemSettings').doc('main').set({
        cancellationWindowHours: 24,
        depositPolicyDefault: 'optional',
        allowedPaymentMethods: ['cash', 'deposit', 'visa'],
    });
    process.exit(0);
}
seed().catch(err => { console.error('Seed failed:', err); process.exit(1); });