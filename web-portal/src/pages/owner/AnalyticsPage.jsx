import { useState, useEffect } from 'react';
import { getOwnerFacilities, getAnalytics, ownerPayFees } from '../../api';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    LineChart, Line, PieChart, Pie, Cell, Legend
} from 'recharts';
const COLORS = ['#22d3ee', '#f59e0b', '#10b981', '#6366f1', '#ef4444', '#8b5cf6'];
export default function AnalyticsPage() {
    const [facilities, setFacilities] = useState([]);
    const [selectedFacId, setSelectedFacId] = useState('');
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(false);
    const [paying, setPaying] = useState(false);
    useEffect(() => {
        getOwnerFacilities().then(facs => {
            setFacilities(facs);
            if (facs.length > 0) setSelectedFacId(facs[0].id);
        }).catch(() => { });
    }, []);
    useEffect(() => {
        if (!selectedFacId) return;
        loadAnalytics();
    }, [selectedFacId]);
    const loadAnalytics = () => {
        setLoading(true);
        getAnalytics(selectedFacId).then(a => { setAnalytics(a); setLoading(false); }).catch(() => setLoading(false));
    };
    const handlePayFees = async () => {
        if (!window.confirm(`Are you sure you want to pay ${analytics.pendingFeesOwed} JD to the platform via Visa?`)) return;
        setPaying(true);
        try {
            await ownerPayFees();
            alert('Fees paid successfully!');
            loadAnalytics();
        } catch (err) {
            alert(err.message || 'Payment failed');
        } finally {
            setPaying(false);
        }
    };
    const peakHoursData = analytics
        ? Object.entries(analytics.peakHours || {}).map(([h, count]) => ({ hour: `${h}:00`, bookings: count })).sort((a, b) => a.hour.localeCompare(b.hour))
        : [];
    const sportData = analytics
        ? Object.entries(analytics.sportPopularity || {}).map(([sport, count]) => ({ sport, count }))
        : [];
    const revenueData = analytics ? [
        { period: 'Today', revenue: analytics.revenue?.today || 0 },
        { period: 'This Week', revenue: analytics.revenue?.week || 0 },
        { period: 'This Month', revenue: analytics.revenue?.month || 0 },
        { period: 'Total', revenue: analytics.revenue?.total || 0 },
    ] : [];
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Analytics</h1>
                    <p className="page-subtitle">Track your facility performance</p>
                </div>
                {facilities.length > 1 && (
                    <select className="form-select" style={{ width: 220 }} value={selectedFacId} onChange={e => setSelectedFacId(e.target.value)}>
                        {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                )}
            </div>
            {loading ? (
                <div className="loading"><span className="spinner"></span> Loading analytics…</div>
            ) : !analytics ? (
                <div className="empty-state"><div className="empty-icon">📊</div><h3>No facilities to analyze</h3></div>
            ) : (
                <>
                    <div className="stats-grid">
                        <div className="stat-card"><div className="stat-icon">📅</div><div className="stat-value">{analytics.bookings?.total || 0}</div><div className="stat-label">Total Bookings</div></div>
                        <div className="stat-card"><div className="stat-icon">💰</div><div className="stat-value">{analytics.revenue?.total || 0} JD</div><div className="stat-label">Total Revenue</div></div>
                        <div className="stat-card" style={{ borderColor: '#f59e0b' }}><div className="stat-icon">⚖️</div><div className="stat-value" style={{ color: '#f59e0b' }}>{analytics.pendingFeesOwed || 0} JD</div><div className="stat-label">Owed to Admin</div></div>
                        <div className="stat-card"><div className="stat-icon">⭐</div><div className="stat-value">{analytics.ratingAvg || '—'}</div><div className="stat-label">Avg Rating ({analytics.reviewCount} reviews)</div></div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 24 }}>
                        <div className="card">
                            <div className="card-title">Revenue by Period</div>
                            <div className="chart-container">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={revenueData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                        <XAxis dataKey="period" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                                        <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                                        <Tooltip contentStyle={{ background: '#1a2236', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
                                        <Bar dataKey="revenue" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="card">
                            <div className="card-title">Peak Booking Hours</div>
                            <div className="chart-container">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={peakHoursData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                        <XAxis dataKey="hour" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                                        <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                                        <Tooltip contentStyle={{ background: '#1a2236', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
                                        <Line type="monotone" dataKey="bookings" stroke="#f59e0b" strokeWidth={2} dot={{ fill: '#f59e0b' }} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        {sportData.length > 0 && (
                            <div className="card">
                                <div className="card-title">Sport Popularity</div>
                                <div className="chart-container">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie data={sportData} dataKey="count" nameKey="sport" cx="50%" cy="50%" outerRadius={90} label={({ sport }) => sport}>
                                                {sportData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                            </Pie>
                                            <Tooltip contentStyle={{ background: '#1a2236', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
                                            <Legend />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}