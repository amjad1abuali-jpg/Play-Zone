const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');
const bcrypt = require('bcryptjs');

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function restoreAdmin() {
    const email = 'amjad@admin.com';
    const password = 'Password123'; // Standard admin password
    const hashedPassword = await bcrypt.hash(password, 10);

    console.log(`Creating/Restoring admin: ${email}`);

    await db.collection('users').doc('main-admin').set({
        name: 'Amjad Admin',
        email: email,
        passwordHash: hashedPassword,
        role: 'admin',
        isApproved: true,
        isActive: true,
        createdAt: new Date().toISOString()
    });

    console.log(`Done! Admin ${email} created with password: ${password}`);
    process.exit(0);
}

restoreAdmin().catch(err => {
    console.error(err);
    process.exit(1);
});
