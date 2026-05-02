import { useState, useEffect } from 'react';
import { adminGetAds, adminCreateAd, adminDeleteAd } from '../../api';

export default function AdminAdsPage() {
    const [ads, setAds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingAd, setEditingAd] = useState(null); // ad object if editing
    const [newAd, setNewAd] = useState({ title: '', imageUrl: '', linkUrl: '' });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadAds();
    }, []);

    const loadAds = () => {
        setLoading(true);
        adminGetAds()
            .then(res => {
                setAds(res);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    };

    const handleOpenModal = (ad = null) => {
        if (ad) {
            setEditingAd(ad);
            setNewAd({ title: ad.title, imageUrl: ad.imageUrl, linkUrl: ad.linkUrl || '' });
        } else {
            setEditingAd(null);
            setNewAd({ title: '', imageUrl: '', linkUrl: '' });
        }
        setShowModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (editingAd) {
                await adminUpdateAd(editingAd.id, newAd);
            } else {
                await adminCreateAd(newAd);
            }
            setShowModal(false);
            loadAds();
        } catch (err) {
            alert('Failed to save ad');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this advertisement?')) return;
        try {
            await adminDeleteAd(id);
            loadAds();
        } catch (err) {
            alert('Failed to delete ad');
        }
    };

    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Advertising</h1>
                    <p className="page-subtitle">Manage mobile app banners and sponsored content</p>
                </div>
                <button className="btn btn-primary" onClick={() => handleOpenModal()}>
                    <span>+</span> New Advertisement
                </button>
            </div>

            {loading ? (
                <div className="loading"><span className="spinner"></span> Loading ads...</div>
            ) : ads.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">📢</div>
                    <h3>No advertisements yet</h3>
                    <p>Create your first sponsored banner to show on the mobile home screen.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {ads.map(ad => (
                        <div key={ad.id} className="card overflow-hidden">
                            <div style={{ height: '160px', background: '#000', overflow: 'hidden' }}>
                                <img src={ad.imageUrl} alt={ad.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.8 }} />
                            </div>
                            <div className="p-4">
                                <div className="flex justify-between items-start mb-2">
                                    <h3 className="font-bold">{ad.title}</h3>
                                    <div className="flex gap-2">
                                        <button className="btn btn-secondary btn-sm" onClick={() => handleOpenModal(ad)}>
                                            Edit
                                        </button>
                                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(ad.id)}>
                                            Delete
                                        </button>
                                    </div>
                                </div>
                                <p className="text-xs text-muted truncate mb-3">{ad.linkUrl || 'No link set'}</p>
                                <div className="flex items-center gap-2">
                                    <span className="badge badge-success">Active</span>
                                    <span className="text-xs text-muted">Added {new Date(ad.createdAt).toLocaleDateString()}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showModal && (
                <div className="modal-overlay">
                    <div className="modal-content" style={{ width: '500px' }}>
                        <h3>{editingAd ? '✏️ Edit Advertisement' : '🚀 Create New Advertisement'}</h3>
                        <p className="text-secondary mb-4">{editingAd ? 'Modify the banner details below.' : 'This banner will appear on the mobile app home screen.'}</p>
                        
                        <form onSubmit={handleSave}>
                            <div className="mb-4">
                                <label className="form-label">Title / Reference Name</label>
                                <input 
                                    className="form-input" 
                                    placeholder="e.g. Summer Sale 20% Off" 
                                    required
                                    value={newAd.title}
                                    onChange={e => setNewAd({...newAd, title: e.target.value})}
                                />
                            </div>
                            <div className="mb-4">
                                <label className="form-label">Banner Image URL</label>
                                <input 
                                    className="form-input" 
                                    placeholder="https://example.com/banner.jpg" 
                                    required
                                    value={newAd.imageUrl}
                                    onChange={e => setNewAd({...newAd, imageUrl: e.target.value})}
                                />
                                <small className="text-muted mt-1 block">Recommended size: 1200x400 (3:1 ratio)</small>
                            </div>
                            <div className="mb-6">
                                <label className="form-label">Link URL (Optional)</label>
                                <input 
                                    className="form-input" 
                                    placeholder="https://example.com/promo" 
                                    value={newAd.linkUrl}
                                    onChange={e => setNewAd({...newAd, linkUrl: e.target.value})}
                                />
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>
                                    {saving ? 'Saving...' : (editingAd ? 'Update Ad' : 'Launch Advertisement')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
