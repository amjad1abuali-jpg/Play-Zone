const https = require('https');
const http = require('http');
const { getDb } = require('./src/config/firestore');
function fetchWithRedirects(url, n = 10) {
    return new Promise((resolve, reject) => {
        if (n <= 0) { reject(new Error('Too many redirects')); return; }
        const lib = url.startsWith('https') ? https : http;
        const req = lib.get(url, { timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122' } }, (res) => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                const next = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).href;
                res.resume();
                fetchWithRedirects(next, n - 1).then(resolve).catch(reject);
                return;
            }
            let body = '';
            res.on('data', c => { body += c; if (body.length > 200000) req.destroy(); });
            res.on('end', () => resolve({ url, body: body.substring(0, 50000) }));
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
    });
}
function extractCoords(text) {
    const patterns = [
        /@(-?\d{1,3}\.\d{4,}),(-?\d{1,3}\.\d{4,})/,
        /\[(-?\d{1,3}\.\d{4,}),(-?\d{1,3}\.\d{4,})\]/,
        /"lat":(-?\d{1,3}\.\d{4,}),"lng":(-?\d{1,3}\.\d{4,})/,
        /!3d(-?\d{1,3}\.\d{4,})!4d(-?\d{1,3}\.\d{4,})/,
        /\?q=(-?\d{1,3}\.\d{4,}),(-?\d{1,3}\.\d{4,})/,
        /ll=(-?\d{1,3}\.\d{4,}),(-?\d{1,3}\.\d{4,})/,
    ];
    for (const p of patterns) {
        const m = text.match(p);
        if (m) {
            const lat = parseFloat(m[1]);
            const lng = parseFloat(m[2]);
            if (lat > 29 && lat < 34 && lng > 34 && lng < 40) return { lat, lng };
            if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
        }
    }
    return null;
}
async function main() {
    const db = getDb();
    const snap = await db.collection('facilities').get();
    const toUpdate = snap.docs.filter(d => {
        const f = d.data();
        return f.locationUrl && !f.geoLocation;
    });
    for (const doc of toUpdate) {
        const f = doc.data();
        process.stdout.write(`  "${f.name}": `);
        try {
            const { url: finalUrl, body } = await fetchWithRedirects(f.locationUrl);
            const coords = extractCoords(finalUrl) || extractCoords(body);
            if (coords) {
                await doc.ref.update({ geoLocation: coords });
            } else {
            }
        } catch (e) {
        }
    }
    const snap2 = await db.collection('facilities').get();
    snap2.docs.forEach(d => {
        const f = d.data();
        const geo = f.geoLocation;
    });
    process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });