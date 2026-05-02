import { useState, useEffect, useRef } from 'react';
import { getOwnerFacilities, createFacility, updateFacility, deleteFacility, getCourts, createCourt, deleteCourt, getSports } from '../../api';
import { storage } from '../../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import LocationPickerMap from '../../components/LocationPickerMap';
const AMENITIES_LIST = ['parking', 'showers', 'lighting', 'cafe', 'changing_rooms', 'indoor', 'outdoor'];
const PAYMENT_LIST = ['cash', 'visa', 'deposit'];
const EMPTY_FACILITY = {
    name: '', description: '', address: '', city: 'Amman', area: '',
    sportsSupported: [], amenities: [], paymentMethods: ['cash'], priceFrom: '',
    photos: [],
    locationUrl: '',
    latitude: '', longitude: '',
};
export default function FacilitiesPage() {
    const [facilities, setFacilities] = useState([]);
    const [sports, setSports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editFac, setEditFac] = useState(null);
    const [form, setForm] = useState(EMPTY_FACILITY);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [selectedFac, setSelectedFac] = useState(null);
    const [courts, setCourts] = useState([]);
    const [showCourtModal, setShowCourtModal] = useState(false);
    const [courtForm, setCourtForm] = useState({ name: '', sportType: '', pricePerHour: '', depositAmount: '' });
    useEffect(() => {
        async function load() {
            const [facs, sps] = await Promise.all([getOwnerFacilities().catch(() => []), getSports().catch(() => [])]);
            setFacilities(facs);
            setSports(sps);
            setLoading(false);
        }
        load();
    }, []);
    const [uploadingPhotos, setUploadingPhotos] = useState(false);
    const fileInputRef = useRef(null);
    const uploadPhoto = async (file) => {
        const storageRef = ref(storage, `facilities/${Date.now()}_${file.name}`);
        await uploadBytes(storageRef, file);
        return getDownloadURL(storageRef);
    };
    const handlePhotoFiles = async (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;
        setUploadingPhotos(true);
        try {
            const urls = await Promise.all(files.map(uploadPhoto));
            setForm(p => ({ ...p, photos: [...(p.photos || []), ...urls] }));
        } catch (err) { setError('Photo upload failed: ' + err.message); }
        setUploadingPhotos(false);
        e.target.value = '';
    };
    const openCreate = () => { setForm(EMPTY_FACILITY); setEditFac(null); setShowModal(true); setError(''); };
    const openEdit = (f) => {
        setForm({
            ...f,
            sportsSupported: f.sportsSupported || [],
            amenities: f.amenities || [],
            paymentMethods: f.paymentMethods || ['cash'],
            priceFrom: f.priceFrom || '',
            photos: f.photos || (f.photoUrl ? [f.photoUrl] : []),
            locationUrl: f.locationUrl || '',
            latitude: f.geoLocation?.lat ? String(f.geoLocation.lat) : '',
            longitude: f.geoLocation?.lng ? String(f.geoLocation.lng) : '',
        });
        setEditFac(f);
        setShowModal(true);
        setError('');
    };
    const toggleArr = (key, value) => {
        setForm(prev => ({
            ...prev,
            [key]: prev[key].includes(value) ? prev[key].filter(v => v !== value) : [...prev[key], value],
        }));
    };
    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const payload = { ...form };
            const lat = parseFloat(form.latitude);
            const lng = parseFloat(form.longitude);
            if (!isNaN(lat) && !isNaN(lng)) {
                payload.geoLocation = { lat, lng };
            }
            delete payload.latitude;
            delete payload.longitude;
            if (editFac) {
                const updated = await updateFacility(editFac.id, payload);
                setFacilities(prev => prev.map(f => f.id === updated.id ? updated : f));
            } else {
                const created = await createFacility(payload);
                setFacilities(prev => [...prev, created]);
            }
            setShowModal(false);
        } catch (err) { setError(err.message); }
        finally { setSaving(false); }
    };
    const handleDelete = async (f) => {
        if (!confirm(`Delete "${f.name}"?`)) return;
        await deleteFacility(f.id).catch(e => alert(e.message));
        setFacilities(prev => prev.filter(x => x.id !== f.id));
        if (selectedFac?.id === f.id) setSelectedFac(null);
    };
    const openCourts = async (f) => {
        setSelectedFac(f);
        const cs = await getCourts(f.id).catch(() => []);
        setCourts(cs);
    };
    const addCourt = async (e) => {
        e.preventDefault();
        const c = await createCourt(selectedFac.id, courtForm).catch(e => { alert(e.message); return null; });
        if (c) { setCourts(prev => [...prev, c]); setShowCourtModal(false); setCourtForm({ name: '', sportType: '', pricePerHour: '', depositAmount: '' }); }
    };
    const removeCourt = async (courtId) => {
        await deleteCourt(selectedFac.id, courtId).catch(e => alert(e.message));
        setCourts(prev => prev.filter(c => c.id !== courtId));
    };
    if (loading) return <div className="loading"><span className="spinner"></span> Loading…</div>;
    const JORDAN_CITIES = ['Amman', 'Irbid', 'Zarqa', 'Aqaba', 'Jerash', 'Madaba', 'Karak', 'Salt'];
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">My Facilities</h1>
                    <p className="page-subtitle">Manage your sports facilities and courts</p>
                </div>
                <button id="add-facility-btn" className="btn btn-primary" onClick={openCreate}>+ Add Facility</button>
            </div>
            {facilities.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">🏟️</div>
                    <h3>No facilities yet</h3>
                    <p>Click "Add Facility" to create your first one</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: selectedFac ? '1fr 1fr' : '1fr', gap: 20 }}>
                    <div>
                        <div className="card-title">Facilities ({facilities.length})</div>
                        {facilities.map(f => (
                            <div key={f.id} className="card mb-4" style={{ cursor: 'pointer', borderColor: selectedFac?.id === f.id ? 'var(--primary)' : '' }}
                                onClick={() => openCourts(f)}>
                                <div className="flex-between">
                                    <div>
                                        <div className="font-bold" style={{ fontSize: 16 }}>{f.name}</div>
                                        <div className="text-secondary text-sm">{f.city} · {f.area}</div>
                                        <div className="text-sm mt-2">
                                            {(f.sportsSupported || []).map(s => <span key={s} className="badge badge-info" style={{ marginRight: 4 }}>{s}</span>)}
                                        </div>
                                        {f.locationUrl && (
                                            <a href={f.locationUrl} target="_blank" rel="noreferrer" className="text-sm mt-1" style={{ display: 'block', color: 'var(--primary)', textDecoration: 'none' }} onClick={e => e.stopPropagation()}>
                                                📍 View Location
                                            </a>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                                        <span className={`badge ${f.isApproved ? 'badge-success' : 'badge-warning'}`}>
                                            {f.isApproved ? 'Approved' : 'Pending'}
                                        </span>
                                        <div className="flex gap-2">
                                            <button id={`edit-fac-${f.id}`} className="btn btn-secondary btn-sm" onClick={e => { e.stopPropagation(); openEdit(f); }}>Edit</button>
                                            <button id={`del-fac-${f.id}`} className="btn btn-danger btn-sm" onClick={e => { e.stopPropagation(); handleDelete(f); }}>Delete</button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                    {selectedFac && (
                        <div>
                            <div className="flex-between mb-2">
                                <div className="card-title">Courts — {selectedFac.name}</div>
                                <button className="btn btn-primary btn-sm" onClick={() => setShowCourtModal(true)}>+ Add Court</button>
                            </div>
                            {courts.length === 0 ? (
                                <div className="empty-state"><div className="empty-icon">🎾</div><h3>No courts yet</h3></div>
                            ) : courts.map(c => (
                                <div key={c.id} className="card mb-4">
                                    <div className="flex-between">
                                        <div>
                                            <div className="font-bold">{c.name}</div>
                                            <div className="text-secondary text-sm">{c.sportType} · {c.pricePerHour} JD/hr</div>
                                            {c.depositAmount && <div className="text-sm text-muted">Deposit: {c.depositAmount} JD</div>}
                                        </div>
                                        <button className="btn btn-danger btn-sm" onClick={() => removeCourt(c.id)}>Remove</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
            {/* Facility Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <div className="modal-title">{editFac ? 'Edit Facility' : 'New Facility'}</div>
                            <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setShowModal(false)}>✕</button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                {error && <div className="login-error">{error}</div>}
                                <div className="form-group">
                                    <label className="form-label">Facility Name *</label>
                                    <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label className="form-label">City *</label>
                                        <select className="form-select" value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))}>
                                            {JORDAN_CITIES.map(c => <option key={c}>{c}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Area *</label>
                                        <input className="form-input" value={form.area} onChange={e => setForm(p => ({ ...p, area: e.target.value }))} required />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Address *</label>
                                    <input className="form-input" value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Description</label>
                                    <textarea className="form-textarea" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Location URL (Google Maps) <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 12 }}>(optional)</span></label>
                                    <input className="form-input" type="url" placeholder="https://maps.google.com/..." value={form.locationUrl} onChange={e => setForm(p => ({ ...p, locationUrl: e.target.value }))} />
                                </div>
                                <div style={{ marginBottom: 14 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                                        <p style={{ margin: 0, fontWeight: 700, color: 'var(--primary)', fontSize: 13 }}>📍 Pin Location on Map</p>
                                        <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Click map · Drag pin to adjust</span>
                                    </div>
                                    <LocationPickerMap
                                        lat={form.latitude}
                                        lng={form.longitude}
                                        onChange={(lat, lng) => setForm(p => ({ ...p, latitude: lat, longitude: lng }))}
                                    />
                                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                                        <div style={{ flex: 1 }}>
                                            <label className="form-label" style={{ fontSize: 11, marginBottom: 2 }}>Latitude</label>
                                            <input className="form-input" type="number" step="any" placeholder="31.9539" value={form.latitude} onChange={e => setForm(p => ({ ...p, latitude: e.target.value }))} style={{ padding: '6px 10px', fontSize: 12 }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <label className="form-label" style={{ fontSize: 11, marginBottom: 2 }}>Longitude</label>
                                            <input className="form-input" type="number" step="any" placeholder="35.9106" value={form.longitude} onChange={e => setForm(p => ({ ...p, longitude: e.target.value }))} style={{ padding: '6px 10px', fontSize: 12 }} />
                                        </div>
                                    </div>
                                    {form.latitude && form.longitude && (
                                        <p style={{ margin: '6px 0 0', color: '#22c55e', fontSize: 11, fontWeight: 600 }}>✅ Pin set at {parseFloat(form.latitude).toFixed(5)}, {parseFloat(form.longitude).toFixed(5)}</p>
                                    )}
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Price From (JD/hr)</label>
                                    <input className="form-input" type="number" value={form.priceFrom} onChange={e => setForm(p => ({ ...p, priceFrom: e.target.value }))} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Facility Photos</label>
                                    {/* Hidden file input for real upload */}
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        multiple
                                        style={{ display: 'none' }}
                                        onChange={handlePhotoFiles}
                                    />
                                    <div className="flex gap-2" style={{ marginBottom: 8 }}>
                                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileInputRef.current?.click()} disabled={uploadingPhotos}>
                                            {uploadingPhotos ? '⏳ Uploading…' : '📷 Upload from Device'}
                                        </button>
                                        <span style={{ color: 'var(--text-muted)', fontSize: 12, alignSelf: 'center' }}>or paste a URL:</span>
                                    </div>
                                    <div className="flex gap-2" style={{ marginBottom: 8 }}>
                                        <input
                                            className="form-input"
                                            type="url"
                                            placeholder="https://example.com/photo.jpg"
                                            id="photoUrlInput"
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    const val = e.target.value.trim();
                                                    if (val) { setForm(p => ({ ...p, photos: [...(p.photos || []), val] })); e.target.value = ''; }
                                                }
                                            }}
                                        />
                                        <button type="button" className="btn btn-secondary btn-sm" style={{ whiteSpace: 'nowrap' }}
                                            onClick={() => {
                                                const input = document.getElementById('photoUrlInput');
                                                const val = input?.value.trim();
                                                if (val) { setForm(p => ({ ...p, photos: [...(p.photos || []), val] })); if (input) input.value = ''; }
                                            }}>+ Add</button>
                                    </div>
                                    {(form.photos || []).length > 0 && (
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                            {form.photos.map((url, i) => (
                                                <div key={i} style={{ position: 'relative', width: 90, height: 90 }}>
                                                    <img src={url} alt={`Photo ${i + 1}`} style={{ width: 90, height: 90, objectFit: 'cover', borderRadius: 8, border: '2px solid var(--border)' }} onError={e => e.target.style.opacity = '0.3'} />
                                                    <button type="button" onClick={() => setForm(p => ({ ...p, photos: p.photos.filter((_, j) => j !== i) }))}
                                                        style={{ position: 'absolute', top: -6, right: -6, background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', fontSize: 12, lineHeight: '20px', textAlign: 'center' }}>✕</button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Sports Supported</label>
                                    <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                                        {sports.map(s => (
                                            <button key={s.id} type="button"
                                                className={`badge ${form.sportsSupported.includes(s.id) ? 'badge-info' : 'badge-neutral'}`}
                                                style={{ cursor: 'pointer', padding: '6px 12px' }}
                                                onClick={() => toggleArr('sportsSupported', s.id)}>
                                                {s.icon} {s.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Amenities</label>
                                    <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                                        {AMENITIES_LIST.map(a => (
                                            <button key={a} type="button"
                                                className={`badge ${form.amenities.includes(a) ? 'badge-success' : 'badge-neutral'}`}
                                                style={{ cursor: 'pointer', padding: '6px 12px' }}
                                                onClick={() => toggleArr('amenities', a)}>
                                                {a}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Payment Methods</label>
                                    <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                                        {PAYMENT_LIST.map(p => (
                                            <button key={p} type="button"
                                                className={`badge ${form.paymentMethods.includes(p) ? 'badge-warning' : 'badge-neutral'}`}
                                                style={{ cursor: 'pointer', padding: '6px 12px' }}
                                                onClick={() => toggleArr('paymentMethods', p)}>
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>
                                    {saving ? <><span className="spinner"></span></> : (editFac ? 'Save Changes' : 'Create Facility')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Court Modal */}
            {showCourtModal && (
                <div className="modal-overlay" onClick={() => setShowCourtModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <div className="modal-title">Add Court</div>
                            <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setShowCourtModal(false)}>✕</button>
                        </div>
                        <form onSubmit={addCourt}>
                            <div className="modal-body">
                                <div className="form-group"><label className="form-label">Court Name *</label>
                                    <input className="form-input" value={courtForm.name} onChange={e => setCourtForm(p => ({ ...p, name: e.target.value }))} required /></div>
                                <div className="form-group"><label className="form-label">Sport Type *</label>
                                    <select className="form-select" value={courtForm.sportType} onChange={e => setCourtForm(p => ({ ...p, sportType: e.target.value }))} required>
                                        <option value="">Select sport</option>
                                        {sports.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select></div>
                                <div className="form-row">
                                    <div className="form-group"><label className="form-label">Price/Hour (JD) *</label>
                                        <input className="form-input" type="number" value={courtForm.pricePerHour} onChange={e => setCourtForm(p => ({ ...p, pricePerHour: e.target.value }))} required /></div>
                                    <div className="form-group"><label className="form-label">Deposit (JD)</label>
                                        <input className="form-input" type="number" value={courtForm.depositAmount} onChange={e => setCourtForm(p => ({ ...p, depositAmount: e.target.value }))} /></div>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowCourtModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary">Add Court</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}