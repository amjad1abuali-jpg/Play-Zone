const https = require('https');
const { getDb } = require('./src/config/firestore');
function geocode(query) {
    return new Promise((resolve) => {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&countrycodes=jo`;
        https.get(url, { headers: { 'User-Agent': 'SportCourtApp/1.0' } }, (res) => {
            let body = '';
            res.on('data', c => body += c);
            res.on('end', () => {
                try {
                    const results = JSON.parse(body);
                    if (results.length > 0) {
                        resolve({ lat: parseFloat(results[0].lat), lng: parseFloat(results[0].lon), display: results[0].display_name });
                    } else { resolve(null); }
                } catch { resolve(null); }
            });
        }).on('error', () => resolve(null));
    });
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function main() {
    const db = getDb();
    const snap = await db.collection('facilities').get();
    const toResolve = snap.docs.filter(d => !d.data().geoLocation);
    let resolved = 0;
    for (const doc of toResolve) {
        const f = doc.data();
        const queries = [
            `${f.name} ${f.area || ''} ${f.city} Jordan`,
            `${f.name} ${f.city} Jordan`,
            `${f.address || f.name} ${f.city} Jordan`,
        ].filter(Boolean);
        let coords = null;
        for (const q of queries) {
            coords = await geocode(q.trim());
            if (coords) break;
            await sleep(1100); // Nominatim rate limit: 1 request/second
        }
        if (coords) {
            await doc.ref.update({ geoLocation: { lat: coords.lat, lng: coords.lng } });
            resolved++;
        } else {
        }
        await sleep(1100); // Respect rate limit
    }
    process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });