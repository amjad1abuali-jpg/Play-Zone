const { initFirestore } = require('./config/firestore');
const db = initFirestore();
const { v4: uuidv4 } = require('uuid');
async function mock() {
    const currentUserId = 'demo-player-id';
    const suhaId = '36ff0167-27e1-4876-b33a-e0167be9233a';
    const id = uuidv4();
    await db.collection('teamJoinRequests').doc(id).set({
        id,
        teamPostId: 'mock-post-id',
        creatorId: currentUserId,
        userId: suhaId,
        userName: 'Suha',
        status: 'accepted',
        createdAt: new Date().toISOString()
    });
    process.exit(0);
}
mock().catch(console.error);