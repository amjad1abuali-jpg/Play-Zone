const { getDb } = require('./src/config/firestore');
const admin = require('firebase-admin');
async function initWallets() {
    const db = getDb();
    const snap = await db.collection('users').get();
    const batch = db.batch();
    let count = 0;
    snap.docs.forEach(doc => {
        const data = doc.data();
        if (data.walletBalance === undefined) {
            batch.update(doc.ref, {
                walletBalance: 0,
                updatedAt: new Date().toISOString()
            });
            count++;
        }
    });
    if (count > 0) {
        await batch.commit();
    } else {
    }
    process.exit(0);
}
initWallets().catch(err => {
    console.error(err);
    process.exit(1);
});