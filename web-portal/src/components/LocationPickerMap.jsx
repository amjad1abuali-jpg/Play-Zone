import { useEffect, useRef } from 'react';
let L = null;
export default function LocationPickerMap({ lat, lng, onChange }) {
    const mapRef = useRef(null);
    const leafletMapRef = useRef(null);
    const markerRef = useRef(null);
    const hasCoords = lat && lng && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng));
    const centerLat = hasCoords ? parseFloat(lat) : 31.95;
    const centerLng = hasCoords ? parseFloat(lng) : 35.93;
    useEffect(() => {
        if (!mapRef.current) return;
        if (!document.getElementById('leaflet-css')) {
            const link = document.createElement('link');
            link.id = 'leaflet-css';
            link.rel = 'stylesheet';
            link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
            document.head.appendChild(link);
        }
        import('leaflet').then((leaflet) => {
            L = leaflet.default || leaflet;
            if (leafletMapRef.current) {
                leafletMapRef.current.remove();
                leafletMapRef.current = null;
                markerRef.current = null;
            }
            const map = L.map(mapRef.current, { zoomControl: true }).setView([centerLat, centerLng], hasCoords ? 15 : 12);
            leafletMapRef.current = map;
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                maxZoom: 19,
            }).addTo(map);
            const icon = L.divIcon({
                html: '<div style="width:24px;height:24px;background:#22d3ee;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>',
                iconSize: [24, 24],
                iconAnchor: [12, 12],
                className: '',
            });
            if (hasCoords) {
                markerRef.current = L.marker([centerLat, centerLng], { icon, draggable: true }).addTo(map);
                markerRef.current.on('dragend', (e) => {
                    const { lat: newLat, lng: newLng } = e.target.getLatLng();
                    onChange(newLat.toFixed(6), newLng.toFixed(6));
                });
            }
            map.on('click', (e) => {
                const { lat: clickLat, lng: clickLng } = e.latlng;
                if (markerRef.current) {
                    markerRef.current.setLatLng([clickLat, clickLng]);
                } else {
                    markerRef.current = L.marker([clickLat, clickLng], { icon, draggable: true }).addTo(map);
                    markerRef.current.on('dragend', (ev) => {
                        const { lat: nl, lng: nlng } = ev.target.getLatLng();
                        onChange(nl.toFixed(6), nlng.toFixed(6));
                    });
                }
                onChange(clickLat.toFixed(6), clickLng.toFixed(6));
            });
        });
        return () => {
            if (leafletMapRef.current) {
                leafletMapRef.current.remove();
                leafletMapRef.current = null;
                markerRef.current = null;
            }
        };
    }, []); // Only mount once
    useEffect(() => {
        if (!markerRef.current || !hasCoords) return;
        markerRef.current.setLatLng([parseFloat(lat), parseFloat(lng)]);
        leafletMapRef.current?.panTo([parseFloat(lat), parseFloat(lng)]);
    }, [lat, lng]);
    return (
        <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(34,211,238,0.3)' }}>
            <div ref={mapRef} style={{ height: 260, width: '100%', background: '#1a2035' }} />
            <div style={{ padding: '8px 12px', background: 'rgba(34,211,238,0.06)', fontSize: 12, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>📍 Click anywhere on the map to place the pin · Drag pin to adjust</span>
                {hasCoords && <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{parseFloat(lat).toFixed(5)}, {parseFloat(lng).toFixed(5)}</span>}
            </div>
        </div>
    );
}