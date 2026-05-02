const { getDb } = require('./src/config/firestore');
async function main() {
    const args = process.argv.slice(2);
    const db = getDb();
    if (args[0] === '--all' || args[0] === '--list') {
        const snap = await db.collection('facilities').get();
        snap.docs.forEach(d => {
            const f = d.data();
            const geo = f.geoLocation;
            const status = geo ? `✅ ${geo.lat}, ${geo.lng}` : '❌ No coords';
        });
        process.exit(0);
    }
    if (args.length < 3) {
        process.exit(1);
    }
    const [id, lat, lng] = args;
    const geoLocation = { lat: parseFloat(lat), lng: parseFloat(lng) };
    if (isNaN(geoLocation.lat) || isNaN(geoLocation.lng)) {
        console.error('Invalid lat/lng values');
        process.exit(1);
    }
    const doc = await db.collection('facilities').doc(id).get();
    if (!doc.exists) {
        console.error(`Facility ${id} not found`);
        process.exit(1);
    }
    await db.collection('facilities').doc(id).update({ geoLocation });
    process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });