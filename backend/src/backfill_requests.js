const { initFirestore } = require('./config/firestore');
const db = initFirestore();
async function backfill() {
    const reqSnap = await db.collection('teamJoinRequests').get();
    for (const doc of reqSnap.docs) {
        const data = doc.data();
        if (!data.creatorId && data.teamPostId) {
            const postDoc = await db.collection('teamPosts').doc(data.teamPostId).get();
            if (postDoc.exists) {
                const creatorId = postDoc.data().creatorId;
                await doc.ref.update({ creatorId });
            } else {
            }
        }
    }
    process.exit(0);
}
backfill().catch(console.error);