const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function setMainAdmin() {
    const email = 'amjad@admin.com';
    console.log(`Setting ${email} as Main Admin...`);

    const snapshot = await db.collection('users').where('email', '==', email).get();
    if (snapshot.empty) {
        console.error('User not found!');
        process.exit(1);
    }

    const docId = snapshot.docs[0].id;
    await db.collection('users').doc(docId).update({
        isMainAdmin: true
    });

    console.log('Success! Account updated with isMainAdmin: true');
    process.exit(0);
}

setMainAdmin().catch(err => {
    console.error(err);
    process.exit(1);
});
