import { useState, useEffect } from 'react';
const BASE = '/api';
const JORDAN_GOVS = ['Amman', 'Irbid', 'Zarqa', 'Aqaba', 'Jerash', 'Madaba', 'Karak', 'Salt', 'Mafraq', 'Ajloun'];
const CATEGORIES = ['Football', 'Padel', 'Tennis', 'Basketball', 'Volleyball', 'Swimming', 'Fitness', 'Running', 'Cycling', 'Boxing', 'Rackets', 'Balls', 'Accessories', 'Clothes', 'Shoes', 'Other'];
const EMPTY = { name: '', address: '', city: 'Amman', area: '', phone: '', whatsapp: '', categories: [], hours: 'Sat–Thu 9AM–10PM', description: '', locationUrl: '' };
async function apiFetch(path, options = {}) {
    const token = localStorage.getItem('token');
    const res = await fetch(`${BASE}${path}`, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
}
export default function AdminShopsPage() {
    const [shops, setShops] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editShop, setEditShop] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        apiFetch('/stores').then(s => { setShops(Array.isArray(s) ? s : []); setLoading(false); }).catch(() => setLoading(false));
    }, []);
    const openCreate = () => { setForm(EMPTY); setEditShop(null); setShowModal(true); setError(''); };
    const openEdit = (s) => { setForm({ ...s, categories: s.categories || [] }); setEditShop(s); setShowModal(true); setError(''); };
    const toggleCategory = (cat) => {
        setForm(p => {
            const exists = p.categories.some(c => c.toLowerCase() === cat.toLowerCase());
            return {
                ...p,
                categories: exists
                    ? p.categories.filter(c => c.toLowerCase() !== cat.toLowerCase())
                    : [...p.categories, cat]
            };
        });
    };
    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true); setError('');
        try {
            if (editShop) {
                const updated = await apiFetch(`/stores/${editShop.id}`, { method: 'PUT', body: JSON.stringify(form) });
                setShops(p => p.map(s => s.id === updated.id ? updated : s));
            } else {
                const created = await apiFetch('/stores', { method: 'POST', body: JSON.stringify(form) });
                setShops(p => [...p, created]);
            }
            setShowModal(false);
        } catch (err) { setError(err.message); }
        setSaving(false);
    };
    const handleDelete = async (shop) => {
        if (!confirm(`Delete "${shop.name}"?`)) return;
        await apiFetch(`/stores/${shop.id}`, { method: 'DELETE' }).catch(e => alert(e.message));
        setShops(p => p.filter(s => s.id !== shop.id));
    };
    if (loading) return <div className="loading"><span className="spinner"></span> Loading…</div>;
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Sports Shops</h1>
                    <p className="page-subtitle">Manage sports equipment suppliers listed in the app</p>
                </div>
                <button className="btn btn-primary" onClick={openCreate}>+ Add Shop</button>
            </div>
            {shops.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">🛍️</div>
                    <h3>No shops yet</h3>
                    <p>Click "Add Shop" to add the first sports shop</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
                    {shops.map(s => (
                        <div key={s.id} className="card">
                            <div className="flex-between mb-2">
                                <div className="font-bold" style={{ fontSize: 16 }}>{s.name}</div>
                                <div className="flex gap-2">
                                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(s)}>Edit</button>
                                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(s)}>Delete</button>
                                </div>
                            </div>
                            <div className="text-secondary text-sm">📍 {s.address}, {s.area ? `${s.area}, ` : ''}{s.city}</div>
                            {s.locationUrl && <div className="text-sm mt-1">🔗 <a href={s.locationUrl} target="_blank" rel="noreferrer" className="text-primary">Map link</a></div>}
                            {s.phone && <div className="text-sm mt-1">📞 {s.phone}</div>}
                            {s.hours && <div className="text-sm text-muted">🕐 {s.hours}</div>}
                            <div className="flex gap-2 mt-2" style={{ flexWrap: 'wrap' }}>
                                {(s.categories || []).map(c => <span key={c} className="badge badge-info" style={{ fontSize: 11 }}>{c}</span>)}
                            </div>
                        </div>
                    ))}
                </div>
            )}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
                        <div className="modal-header">
                            <div className="modal-title">{editShop ? 'Edit Shop' : 'New Shop'}</div>
                            <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setShowModal(false)}>✕</button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                {error && <div className="login-error">{error}</div>}
                                <div className="form-group">
                                    <label className="form-label">Shop Name *</label>
                                    <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label className="form-label">City *</label>
                                        <select className="form-select" value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))}>
                                            {JORDAN_GOVS.map(g => <option key={g}>{g}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Phone</label>
                                        <input className="form-input" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="07x-xxx-xxxx" />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Address *</label>
                                    <input className="form-input" value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} required />
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label className="form-label">WhatsApp</label>
                                        <input className="form-input" value={form.whatsapp} onChange={e => setForm(p => ({ ...p, whatsapp: e.target.value }))} placeholder="962xx-xxx-xxxx" />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Opening Hours</label>
                                        <input className="form-input" value={form.hours} onChange={e => setForm(p => ({ ...p, hours: e.target.value }))} />
                                    </div>
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label className="form-label">Area (District)</label>
                                        <input className="form-input" value={form.area} onChange={e => setForm(p => ({ ...p, area: e.target.value }))} placeholder="e.g. Khalda" />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Location URL (Google Maps)</label>
                                        <input className="form-input" value={form.locationUrl} onChange={e => setForm(p => ({ ...p, locationUrl: e.target.value }))} placeholder="https://maps.app.goo.gl/..." />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Description</label>
                                    <textarea className="form-textarea" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Sport Categories</label>
                                    <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                                        {CATEGORIES.map(cat => (
                                            <button key={cat} type="button"
                                                className={`badge ${form.categories.some(c => c.toLowerCase() === cat.toLowerCase()) ? 'badge-info' : 'badge-neutral'}`}
                                                style={{ cursor: 'pointer', padding: '6px 12px' }}
                                                onClick={() => toggleCategory(cat)}>
                                                {cat}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>
                                    {saving ? <><span className="spinner"></span></> : (editShop ? 'Save Changes' : 'Create Shop')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}