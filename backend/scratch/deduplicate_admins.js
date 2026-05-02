const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function deduplicateAdmins() {
    const email = 'amjad@admin.com';
    console.log(`Deduplicating admins for ${email}...`);

    const snapshot = await db.collection('users').where('email', '==', email).get();
    
    if (snapshot.size <= 1) {
        console.log('No duplicates found.');
        process.exit(0);
    }

    console.log(`Found ${snapshot.size} accounts. Keeping the active one...`);
    
    const docs = snapshot.docs;
    // Keep the one that is active and isMainAdmin if possible
    let keptDoc = docs.find(d => d.data().isActive && d.data().isMainAdmin) || docs[0];

    const promises = [];
    docs.forEach(doc => {
        if (doc.id !== keptDoc.id) {
            console.log(`Deleting duplicate: ${doc.id}`);
            promises.push(db.collection('users').doc(doc.id).delete());
        }
    });

    await Promise.all(promises);
    console.log(`Done! Kept only doc: ${keptDoc.id}`);
    process.exit(0);
}

deduplicateAdmins().catch(err => {
    console.error(err);
    process.exit(1);
});
