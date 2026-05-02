const admin = require("firebase-admin");
const path = require("path");
let db;
function initFirestore() {
    if (!admin.apps.length) {
        const serviceAccountPath = path.join(__dirname, "../../serviceAccountKey.json");
        const serviceAccount = require(serviceAccountPath);
        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
            projectId: process.env.FIRESTORE_PROJECT_ID || serviceAccount.project_id,
        });
    }
    db = admin.firestore();
    return db;
}
function getDb() {
    if (!db) return initFirestore();
    return db;
}
module.exports = { initFirestore, getDb };