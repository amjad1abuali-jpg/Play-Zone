import { useState, useEffect } from 'react';
import { getOwnerFacilities, getAnalytics, getFacilityBookings } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
export default function OwnerDashboard() {
    const { user } = useAuth();
    const [facilities, setFacilities] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        async function load() {
            try {
                const facs = await getOwnerFacilities();
                setFacilities(facs);
                if (facs.length > 0) {
                    const analyt = await getAnalytics(facs[0].id);
                    setStats(analyt);
                }
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        }
        load();
    }, []);
    if (loading) return <div className="loading"><span className="spinner"></span> Loading…</div>;
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]} 👋</h1>
                    <p className="page-subtitle">Here's your facility overview for today</p>
                </div>
            </div>
            {facilities.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">🏟️</div>
                    <h3>No facilities yet</h3>
                    <p>Add your first facility to get started</p>
                </div>
            ) : (
                <>
                    <div className="stats-grid">
                        <div className="stat-card">
                            <div className="stat-icon">📅</div>
                            <div className="stat-value">{stats?.bookings?.today ?? 0}</div>
                            <div className="stat-label">Today's Bookings</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">📆</div>
                            <div className="stat-value">{stats?.bookings?.week ?? 0}</div>
                            <div className="stat-label">This Week</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">💰</div>
                            <div className="stat-value">{stats?.revenue?.month ?? 0} JD</div>
                            <div className="stat-label">Monthly Revenue</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">⭐</div>
                            <div className="stat-value">{stats?.ratingAvg ?? '—'}</div>
                            <div className="stat-label">Rating ({stats?.reviewCount ?? 0} reviews)</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">🏟️</div>
                            <div className="stat-value">{facilities.length}</div>
                            <div className="stat-label">Facilities</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">📊</div>
                            <div className="stat-value">{stats?.bookings?.total ?? 0}</div>
                            <div className="stat-label">Total Bookings</div>
                        </div>
                    </div>
                    <div className="card mt-4">
                        <div className="card-title">My Facilities</div>
                        <div className="table-wrapper">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Facility</th>
                                        <th>City</th>
                                        <th>Sports</th>
                                        <th>Rating</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {facilities.map(f => (
                                        <tr key={f.id}>
                                            <td className="font-bold">{f.name}</td>
                                            <td>{f.city} – {f.area}</td>
                                            <td>{(f.sportsSupported || []).join(', ')}</td>
                                            <td>⭐ {f.ratingAvg || 0}</td>
                                            <td>
                                                <span className={`badge ${f.isApproved ? 'badge-success' : 'badge-warning'}`}>
                                                    {f.isApproved ? 'Approved' : 'Pending'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}