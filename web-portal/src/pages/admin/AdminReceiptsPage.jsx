import { useState, useEffect } from 'react';
import { adminGetFinancialStatements } from '../../api';

export default function AdminReceiptsPage() {
    const [data, setData] = useState({ playerReceipts: [], ownerReceipts: [], owners: [] });
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('player'); // 'player' or 'owner'
    const [selectedOwnerId, setSelectedOwnerId] = useState('all');
    const [selectedMonth, setSelectedMonth] = useState(''); // YYYY-MM

    useEffect(() => {
        adminGetFinancialStatements()
            .then(res => {
                setData(res);
                const months = [...new Set([...res.playerReceipts, ...res.ownerReceipts].map(r => r.month))].sort().reverse();
                if (months.length > 0) setSelectedMonth(months[0]);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    let receipts = view === 'player' ? data.playerReceipts : data.ownerReceipts;
    
    // Filter by owner if selected
    if (view === 'owner' && selectedOwnerId !== 'all') {
        receipts = receipts.filter(r => r.ownerId === selectedOwnerId);
    }

    // Filter by month if selected
    if (selectedMonth) {
        receipts = receipts.filter(r => r.month === selectedMonth);
    }

    // Aggregates
    const totalAmount = receipts.reduce((sum, r) => sum + r.amount, 0);
    
    const monthlyData = receipts.reduce((acc, r) => {
        acc[r.month] = (acc[r.month] || 0) + r.amount;
        return acc;
    }, {});

    const sortedMonths = Object.keys(monthlyData).sort().reverse();

    if (loading) return <div className="loading"><span className="spinner"></span> Loading financial data...</div>;

    return (
        <div className="page receipts-page">
            <div className="page-header" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '20px', marginBottom: '20px' }}>
                <div>
                    <h1 className="page-title" style={{ color: '#0f172a' }}>Financial Statements</h1>
                    <p className="page-subtitle">Official transaction records and revenue summary</p>
                </div>
                <div className="flex gap-3 items-center">
                    <div className="flex items-center gap-2 mr-4">
                        <span className="text-sm font-bold" style={{ color: '#000' }}>Month:</span>
                        <input 
                            type="month"
                            className="form-input text-sm py-1"
                            value={selectedMonth}
                            onChange={e => setSelectedMonth(e.target.value)}
                            style={{ background: 'white', borderColor: '#cbd5e1', color: '#000', width: 'auto' }}
                        />
                    </div>
                    {view === 'owner' && (
                        <div className="flex items-center gap-2 mr-4">
                            <span className="text-sm font-bold" style={{ color: '#000' }}>Filter Owner:</span>
                            <select 
                                className="form-select text-sm py-1" 
                                value={selectedOwnerId} 
                                onChange={e => setSelectedOwnerId(e.target.value)}
                                style={{ background: 'white', borderColor: '#cbd5e1', color: '#000', fontWeight: 'bold' }}
                            >
                                <option value="all" style={{ color: '#000' }}>All Owners</option>
                                {data.owners.map(o => (
                                    <option key={o.id} value={o.id} style={{ color: '#000' }}>{o.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    <button 
                        className={`btn ${view === 'player' ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setView('player')}
                    >
                        Player Receipts
                    </button>
                    <button 
                        className={`btn ${view === 'owner' ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setView('owner')}
                    >
                        Owner Receipts
                    </button>
                </div>
            </div>



            <div className="card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: '40px', boxShadow: 'none', borderRadius: '0' }}>
                <div style={{ textAlign: 'center', marginBottom: '40px', borderBottom: '2px solid #0f172a', paddingBottom: '20px' }}>
                    <h2 style={{ color: '#0f172a', margin: '0', fontSize: '24px', letterSpacing: '2px', textTransform: 'uppercase' }}>
                        Bank Statement - {view.toUpperCase()} RECEIPTS
                    </h2>
                    <p style={{ color: '#64748b', fontSize: '12px', marginTop: '5px' }}>Play Zone Platform Official Financial Record</p>
                </div>

                <div style={{ marginBottom: '30px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
                        <div style={{ padding: '20px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                            <div style={{ fontSize: '12px', textTransform: 'uppercase', color: '#64748b', fontWeight: 'bold', marginBottom: '8px' }}>Total Transactions</div>
                            <div style={{ fontSize: '24px', fontWeight: '800', color: '#000' }}>{receipts.length}</div>
                        </div>
                        <div style={{ padding: '20px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                            <div style={{ fontSize: '12px', textTransform: 'uppercase', color: '#64748b', fontWeight: 'bold', marginBottom: '8px' }}>Total Amount</div>
                            <div style={{ fontSize: '24px', fontWeight: '800', color: '#000' }}>{totalAmount.toFixed(2)} JOD</div>
                        </div>
                        <div style={{ padding: '20px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                            <div style={{ fontSize: '12px', textTransform: 'uppercase', color: '#64748b', fontWeight: 'bold', marginBottom: '8px' }}>Selected Period</div>
                            <div style={{ fontSize: '24px', fontWeight: '800', color: '#000' }}>{selectedMonth || 'All Time'}</div>
                        </div>
                    </div>
                </div>

                <div>
                    <h3 className="text-sm font-bold uppercase tracking-widest mb-4" style={{ color: '#000', borderLeft: '4px solid #000', paddingLeft: '10px' }}>
                        Transaction History
                    </h3>
                    <div className="table-wrapper">
                        <table className="table" style={{ border: '1px solid #e2e8f0' }}>
                            <thead>
                                <tr style={{ background: '#f1f5f9' }}>
                                    <th style={{ color: '#000', fontWeight: 'bold' }}>Date</th>
                                    <th style={{ color: '#000', fontWeight: 'bold' }}>Type</th>
                                    <th style={{ color: '#000', fontWeight: 'bold' }}>From</th>
                                    <th style={{ color: '#000', fontWeight: 'bold', textAlign: 'right' }}>Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {receipts.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp)).map(r => (
                                    <tr key={r.id}>
                                        <td style={{ fontSize: '13px', color: '#000', fontWeight: '500' }}>{new Date(r.timestamp).toLocaleDateString()}</td>
                                        <td style={{ fontSize: '13px', color: '#000', fontWeight: '500' }}>{r.type}</td>
                                        <td style={{ fontSize: '13px', color: '#000', fontWeight: '500' }}>{r.from}</td>
                                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#000' }}>
                                            + {r.amount.toFixed(2)} JD
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div style={{ marginTop: '60px', textAlign: 'right', borderTop: '1px solid #e2e8f0', paddingTop: '20px' }}>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>Closing Balance as of {new Date().toLocaleDateString()}</div>
                    <div style={{ fontSize: '24px', fontWeight: '800', color: '#0f172a' }}>Total: {totalAmount.toFixed(2)} JOD</div>
                </div>
            </div>
        </div>
    );
}
