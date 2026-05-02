const { initFirestore } = require('./config/firestore');
const db = initFirestore();
async function check() {
    const currentUserId = 'demo-player-id';
    const snap = await db.collection('teamJoinRequests')
        .where('creatorId', '==', currentUserId)
        .where('status', '==', 'accepted')
        .get();
    if (snap.empty) {
    } else {
        snap.forEach(doc => {
        });
    }
    process.exit(0);
}
check().catch(console.error);