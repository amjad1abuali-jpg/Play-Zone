import { useState, useEffect } from 'react';
import { getOwnerFacilities, getFacilityBookings, updateBookingStatus } from '../../api';
const STATUS_COLORS = {
    pending: 'badge-warning',
    confirmed: 'badge-success',
    cancelled: 'badge-danger',
    completed: 'badge-info',
    'no-show': 'badge-neutral',
};
export default function ReservationsPage() {
    const [facilities, setFacilities] = useState([]);
    const [selectedFacId, setSelectedFacId] = useState('');
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState('all');
    useEffect(() => {
        getOwnerFacilities().then(facs => {
            setFacilities(facs);
            if (facs.length > 0) { setSelectedFacId(facs[0].id); }
        }).catch(() => { });
    }, []);
    useEffect(() => {
        if (!selectedFacId) return;
        setLoading(true);
        getFacilityBookings(selectedFacId).then(b => {
            setBookings(b);
            setLoading(false);
        }).catch(() => setLoading(false));
    }, [selectedFacId]);
    const handleStatus = async (bookingId, status) => {
        await updateBookingStatus(bookingId, status).catch(e => alert(e.message));
        setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status } : b));
    };
    const filtered = filter === 'all' ? bookings : bookings.filter(b => b.status === filter);
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Reservations</h1>
                    <p className="page-subtitle">Manage bookings for your courts</p>
                </div>
                {facilities.length > 1 && (
                    <select className="form-select" style={{ width: 200 }} value={selectedFacId} onChange={e => setSelectedFacId(e.target.value)}>
                        {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                )}
            </div>
            <div className="tabs">
                {['all', 'completed', 'cancelled'].map(s => (
                    <button key={s} className={`tab ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                ))}
            </div>
            {loading ? (
                <div className="loading"><span className="spinner"></span> Loading reservations…</div>
            ) : filtered.length === 0 ? (
                <div className="empty-state"><div className="empty-icon">📅</div><h3>No {filter !== 'all' ? filter : ''} bookings</h3></div>
            ) : (
                <div className="card">
                    <div className="table-wrapper">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Time</th>
                                    <th>Player</th>
                                    <th>Payment</th>
                                    <th>Total</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map(b => (
                                    <tr key={b.id}>
                                        <td>{b.date}</td>
                                        <td>{b.startTime} – {b.endTime}</td>
                                        <td>{b.userName}</td>
                                        <td><span className="badge badge-neutral">{b.paymentMethod}</span></td>
                                        <td className="font-bold">{b.totalPrice} JD</td>
                                        <td><span className={`badge ${STATUS_COLORS[b.status] || 'badge-neutral'}`}>{b.status}</span></td>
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