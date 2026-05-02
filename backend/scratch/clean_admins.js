const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function cleanAdmins() {
    const keepEmail = 'amjad@admin.com';
    console.log(`Cleaning admins... keeping only ${keepEmail}`);

    const snapshot = await db.collection('users').where('role', '==', 'admin').get();
    
    let deletedCount = 0;
    const promises = [];

    snapshot.forEach(doc => {
        const data = doc.data();
        if (data.email !== keepEmail) {
            console.log(`Deleting admin: ${data.email} (${doc.id})`);
            promises.push(db.collection('users').doc(doc.id).delete());
            deletedCount++;
        } else {
            console.log(`Keeping admin: ${data.email}`);
        }
    });

    await Promise.all(promises);
    console.log(`Done! Deleted ${deletedCount} admins.`);
    process.exit(0);
}

cleanAdmins().catch(err => {
    console.error(err);
    process.exit(1);
});
