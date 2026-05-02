const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');
const bcrypt = require('bcryptjs');

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function fixAdmin() {
    const email = 'amjad@admin.com';
    const password = 'amjad123'; 
    const hashedPassword = await bcrypt.hash(password, 12);

    console.log(`Fixing admin account: ${email}`);

    const uid = 'admin-main-account';
    await db.collection('users').doc(uid).set({
        id: uid,
        name: 'Amjad Admin',
        email: email,
        passwordHash: hashedPassword,
        role: 'admin',
        isApproved: true,
        isActive: true,
        createdAt: new Date().toISOString()
    });

    console.log(`Successfully updated!`);
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    process.exit(0);
}

fixAdmin().catch(err => {
    console.error(err);
    process.exit(1);
});
