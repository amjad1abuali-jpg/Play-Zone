import { useState, useEffect } from 'react';
import { adminGetFacilities, adminUpdateFacility } from '../../api';
export default function AdminFacilitiesPage() {
    const [facilities, setFacilities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('pending');
    useEffect(() => {
        adminGetFacilities().then(f => { setFacilities(f); setLoading(false); }).catch(() => setLoading(false));
    }, []);
    const update = async (id, data) => {
        await adminUpdateFacility(id, data).catch(e => alert(e.message));
        setFacilities(prev => prev.map(f => f.id === id ? { ...f, ...data } : f));
    };
    const filtered = filter === 'all' ? facilities : facilities.filter(f => f.isApproved === (filter === 'approved'));
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Facility Approvals</h1>
                    <p className="page-subtitle">Review and approve facilities submitted by owners</p>
                </div>
            </div>
            <div className="tabs">
                {['pending', 'approved', 'all'].map(s => (
                    <button key={s} className={`tab ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                        {s !== 'all' && <> ({facilities.filter(f => f.isApproved === (s === 'approved')).length})</>}
                    </button>
                ))}
            </div>
            {loading ? (
                <div className="loading"><span className="spinner"></span> Loading…</div>
            ) : filtered.length === 0 ? (
                <div className="empty-state"><div className="empty-icon">🏟️</div><h3>No {filter} facilities</h3></div>
            ) : (
                <div className="card">
                    <div className="table-wrapper">
                        <table className="table">
                            <thead>
                                <tr><th>Facility Name</th><th>City</th><th>Sports</th><th>Rating</th><th>Featured</th><th>Status</th><th>Actions</th></tr>
                            </thead>
                            <tbody>
                                {filtered.map(f => (
                                    <tr key={f.id}>
                                        <td className="font-bold">{f.name}</td>
                                        <td>{f.city}</td>
                                        <td>{(f.sportsSupported || []).slice(0, 2).join(', ')}{f.sportsSupported?.length > 2 ? '…' : ''}</td>
                                        <td>⭐ {f.ratingAvg || 0}</td>
                                        <td>
                                            {f.isFeatured ? (
                                                <span className="badge badge-info" style={{ padding: '8px 12px', fontSize: '12px' }}>
                                                    ★ Featured ({f.featuredAmount || 0} JD)
                                                </span>
                                            ) : (
                                                <span className="text-muted" style={{ fontSize: '12px' }}>
                                                    Not Featured
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <span className={`badge ${f.isApproved ? 'badge-success' : 'badge-warning'}`}>
                                                {f.isApproved ? 'Approved' : 'Pending'}
                                            </span>
                                        </td>
                                        <td>
                                            {!f.isApproved
                                                ? <button className="btn btn-success btn-sm" onClick={() => update(f.id, { isApproved: true })}>Approve</button>
                                                : <button className="btn btn-danger btn-sm" onClick={() => update(f.id, { isApproved: false })}>Revoke</button>
                                            }
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}