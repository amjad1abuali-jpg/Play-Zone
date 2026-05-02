import { useState, useEffect } from 'react';
import { adminGetUsers, adminUpdateUser } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
export default function AdminUsersPage() {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    useEffect(() => {
        adminGetUsers().then(u => { setUsers(u); setLoading(false); }).catch(() => setLoading(false));
    }, []);
    const updateUser = async (id, data) => {
        await adminUpdateUser(id, data).catch(e => alert(e.message));
        setUsers(prev => prev.map(u => u.id === id ? { ...u, ...data } : u));
    };
    const ROLE_LABELS = { player: 'Player', owner: 'Owner', admin: 'Admin' };
    const filtered = users
        .filter(u => filter === 'all' || u.role === filter)
        .filter(u => !search || u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));
    const ROLE_COLORS = { player: 'badge-info', owner: 'badge-warning', admin: 'badge-danger' };
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Users</h1>
                    <p className="page-subtitle">Manage platform users and accounts</p>
                </div>
                <input
                    className="form-input"
                    style={{ width: 220 }}
                    placeholder="Search by name or email…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>
            <div className="tabs">
                {['all', 'player', 'owner', 'admin'].map(r => (
                    <button key={r} className={`tab ${filter === r ? 'active' : ''}`} onClick={() => setFilter(r)}>
                        {r.charAt(0).toUpperCase() + r.slice(1)}
                        {r !== 'all' && <> ({users.filter(u => u.role === r).length})</>}
                    </button>
                ))}
            </div>
            {loading ? (
                <div className="loading"><span className="spinner"></span> Loading users…</div>
            ) : (
                <div className="card">
                    <div className="table-wrapper">
                        <table className="table">
                            <thead>
                                <tr><th>Name</th><th>Email</th><th>Role</th><th>Approval</th><th>Status</th><th>Actions</th></tr>
                            </thead>
                            <tbody>
                                {filtered.map(u => (
                                    <tr key={u.id}>
                                        <td className="font-bold">{u.name}</td>
                                        <td className="text-secondary">{u.email}</td>
                                        <td><span className={`badge ${ROLE_COLORS[u.role] || 'badge-neutral'}`}>{u.role}</span></td>
                                        <td>
                                            <span className={`badge ${u.isApproved !== false ? 'badge-success' : 'badge-warning'}`}>
                                                {u.isApproved !== false ? 'Approved' : 'Pending'}
                                            </span>
                                        </td>
                                        <td><span className={`badge ${u.isActive !== false ? 'badge-success' : 'badge-danger'}`}>{u.isActive !== false ? 'Active' : 'Suspended'}</span></td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                {(u.role !== 'admin' || (currentUser?.isMainAdmin && u.id !== currentUser?.id)) && (
                                                    u.isActive !== false
                                                        ? <button className="btn btn-danger btn-sm" onClick={() => updateUser(u.id, { isActive: false })}>Suspend</button>
                                                        : <button className="btn btn-success btn-sm" onClick={() => updateUser(u.id, { isActive: true })}>Activate</button>
                                                )}
                                                {u.isApproved === false && (
                                                    <button className="btn btn-success btn-sm" onClick={() => updateUser(u.id, { isApproved: true })}>Approve</button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="text-muted text-sm mt-2">{filtered.length} users shown</div>
                </div>
            )}
        </div>
    );
}