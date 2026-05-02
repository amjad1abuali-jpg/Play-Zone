import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ownerPayFees, ownerPayFeature, getOwnerFacilities, ownerSaveCard, getPublicConfig } from '../api';
import logo from '../assets/logo.png';

const ownerNav = [
    { to: '/owner', label: 'Dashboard', icon: '📊', end: true },
    { to: '/owner/facilities', label: 'My Facilities', icon: '🏟️' },
    { to: '/owner/reservations', label: 'Reservations', icon: '📅' },
    { to: '/owner/analytics', label: 'Analytics', icon: '📈' },
    { to: '/owner/receipts', label: 'Financial Statements', icon: '📄' },
];

const adminNav = [
    { to: '/admin/facilities', label: 'Facility Approvals', icon: '🏟️' },
    { to: '/admin/users', label: 'Users', icon: '👥' },
    { to: '/admin/shops', label: 'Sports Shops', icon: '🛍️' },
    { to: '/admin/receipts', label: 'Financial Statements', icon: '📄' },
    { to: '/admin/ads', label: 'Advertising', icon: '📢' },
    { to: '/admin/settings', label: 'System Settings', icon: '⚙️' },
];

export default function Sidebar() {
    const { user, logout, refreshProfile } = useAuth();
    const navigate = useNavigate();
    const [paying, setPaying] = useState(false);
    const [showPayModal, setShowPayModal] = useState(false);
    const [showCardModal, setShowCardModal] = useState(false);
    const [payType, setPayType] = useState(''); // 'fees' or 'feature'
    const [facilities, setFacilities] = useState([]);
    const [selectedFac, setSelectedFac] = useState('');
    const [promoPrices, setPromoPrices] = useState([10, 20, 30, 40]);
    const [selectedPrice, setSelectedPrice] = useState(10);
    
    // Card Form State
    const [cardData, setCardData] = useState({ 
        number: '', 
        name: user?.savedCard?.name || user?.name || '', 
        expiry: user?.savedCard?.expiry || '', 
        cvv: '' 
    });

    useEffect(() => {
        if (user?.role === 'owner') {
            getPublicConfig().then(cfg => {
                if (cfg.promotionPrices) {
                    setPromoPrices(cfg.promotionPrices);
                    setSelectedPrice(cfg.promotionPrices[0]);
                }
            }).catch(() => {});
        }
    }, [user]);

    if (!user) return null;

    const handlePayClick = async (type) => {
        if (type === 'feature') {
            const facs = await getOwnerFacilities();
            setFacilities(facs);
            if (facs.length > 0) setSelectedFac(facs[0].id);
        }
        setPayType(type);
        setShowPayModal(true);
    };

    const confirmPayment = async () => {
        setPaying(true);
        try {
            if (payType === 'fees') {
                await ownerPayFees();
                alert('Admin fees paid successfully!');
            } else {
                await ownerPayFeature(selectedFac, selectedPrice);
                alert(`Facility promoted successfully for ${selectedPrice} JD!`);
            }
            setShowPayModal(false);
            refreshProfile();
        } catch (err) {
            alert(err.message);
        } finally {
            setPaying(false);
        }
    };

    const handleSaveCard = async () => {
        if (!cardData.number || !cardData.name || !cardData.expiry) {
            alert('Please fill all card details');
            return;
        }
        setPaying(true);
        try {
            await ownerSaveCard(cardData);
            alert('Payment card saved successfully!');
            setShowCardModal(false);
            refreshProfile();
        } catch (err) {
            alert(err.message);
        } finally {
            setPaying(false);
        }
    };

    const navItems = user.role === 'admin' ? adminNav : ownerNav;
    const roleLabel = user.role === 'admin' ? 'Administrator' : 'Facility Owner';

    return (
        <aside className="sidebar">
            <div className="sidebar-logo">
                <img src={logo} alt="Play Zone Logo" style={{ width: '36px', height: '36px', objectFit: 'contain', borderRadius: '50%', background: 'transparent' }} />
                <div>
                    <div className="logo-text">Play Zone</div>
                    <div className="logo-sub">{roleLabel} Portal</div>
                </div>
            </div>
            <nav className="sidebar-nav">
                <div className="sidebar-section-label">Navigation</div>
                {navItems.map(item => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                    >
                        <span className="nav-icon">{item.icon}</span>
                        {item.label}
                    </NavLink>
                ))}

                {user.role === 'owner' && (
                    <div className="payment-card-section">
                        <div className="sidebar-section-label" style={{ marginTop: '24px' }}>Payments</div>
                        <div 
                            className="mini-visa-card" 
                            style={{ cursor: 'pointer' }}
                            onClick={() => setShowCardModal(true)}
                            title="Click to add/update card"
                        >
                            <div className="card-chip"></div>
                            <div className="card-number">
                                {user.savedCard ? `**** **** **** ${user.savedCard.last4}` : 'Click to add card'}
                            </div>
                            <div className="card-footer">
                                <span>{user.savedCard?.name || user.name}</span>
                                <span>{user.savedCard?.expiry || '--/--'}</span>
                            </div>
                        </div>
                        <div className="payment-actions">
                            <button className="pay-btn fees" onClick={() => handlePayClick('fees')}>
                                <span className="icon">⚖️</span> Pay Fees ({user.pendingFees || 0} JD)
                            </button>
                            <button className="pay-btn feature" onClick={() => handlePayClick('feature')}>
                                <span className="icon">⭐</span> Promote Facility
                            </button>
                        </div>
                    </div>
                )}
            </nav>
            <div className="sidebar-footer">
                <div className="user-info">
                    <div className="user-avatar">{user.name?.[0]?.toUpperCase() || '?'}</div>
                    <div>
                        <div className="user-name">{user.name}</div>
                        <div className="user-role">{user.role}</div>
                    </div>
                </div>
                <button
                    className="btn btn-secondary w-full btn-sm"
                    onClick={() => { logout(); navigate('/login'); }}
                >
                    🚪 Sign Out
                </button>
            </div>

            {/* Payment Modal */}
            {showPayModal && (
                <div className="modal-overlay">
                    <div className="modal-content payment-modal" style={{ width: '400px' }}>
                        <h3>{payType === 'fees' ? 'Pay Admin Fees' : 'Promote Facility'}</h3>
                        <p className="text-secondary mb-4">
                            {payType === 'fees' 
                                ? `Pay your outstanding platform fees: ${user.pendingFees} JD` 
                                : 'Make your facility appear at the top of search results (Featured status).'}
                        </p>

                        {payType === 'feature' && (
                            <div className="mb-4">
                                <div className="mb-3">
                                    <label className="form-label">Select Facility</label>
                                    <select className="form-select" value={selectedFac} onChange={e => setSelectedFac(e.target.value)}>
                                        {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                                    </select>
                                </div>
                                <div className="mb-3">
                                    <label className="form-label">Choose Price Tier</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {promoPrices.map(price => (
                                            <button 
                                                key={price}
                                                className={`btn btn-sm ${selectedPrice === price ? 'btn-primary' : 'btn-secondary'}`}
                                                onClick={() => setSelectedPrice(price)}
                                            >
                                                {price} JD
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="card-form">
                            <div className="mb-3">
                                <label className="form-label">Payment Method</label>
                                <div className="text-sm p-3 rounded border border-white/5" style={{ background: 'rgba(0,0,0,0.2)' }}>
                                    {user.savedCard 
                                        ? `Using saved card (**** ${user.savedCard.last4})` 
                                        : 'No saved card found. Please add a card first.'}
                                </div>
                            </div>
                        </div>

                        <div className="modal-footer mt-4">
                            <button className="btn btn-secondary" onClick={() => setShowPayModal(false)}>Cancel</button>
                            <button 
                                className="btn btn-primary" 
                                onClick={confirmPayment} 
                                disabled={paying || !user.savedCard}
                            >
                                {paying ? 'Processing...' : `Pay ${payType === 'fees' ? user.pendingFees : selectedPrice} JD Now`}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Card Modal */}
            {showCardModal && (
                <div className="modal-overlay">
                    <div className="modal-content payment-modal" style={{ width: '400px' }}>
                        <h3>💳 {user.savedCard ? 'Update Card' : 'Add Payment Card'}</h3>
                        <p className="text-secondary mb-4">Enter your card details to enable one-click payments.</p>

                        <div className="card-form">
                            <div className="mb-3">
                                <label className="form-label">Cardholder Name</label>
                                <input 
                                    className="form-input" 
                                    placeholder="e.g. Amjad Khalil" 
                                    value={cardData.name}
                                    autoComplete="cc-name"
                                    onChange={e => setCardData({...cardData, name: e.target.value})}
                                />
                            </div>
                            <div className="mb-3">
                                <label className="form-label">Card Number</label>
                                <input 
                                    className="form-input" 
                                    placeholder="4242 4242 4242 4242"
                                    value={cardData.number}
                                    autoComplete="cc-number"
                                    onChange={e => setCardData({...cardData, number: e.target.value})}
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                <div>
                                    <label className="form-label">Expiry</label>
                                    <input 
                                        className="form-input" 
                                        placeholder="MM / YY"
                                        value={cardData.expiry}
                                        autoComplete="cc-exp"
                                        onChange={e => setCardData({...cardData, expiry: e.target.value})}
                                    />
                                </div>
                                <div>
                                    <label className="form-label">CVV</label>
                                    <input 
                                        className="form-input" 
                                        type="password"
                                        placeholder="123"
                                        value={cardData.cvv}
                                        autoComplete="cc-csc"
                                        onChange={e => setCardData({...cardData, cvv: e.target.value})}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="modal-footer mt-4">
                            <button className="btn btn-secondary" onClick={() => setShowCardModal(false)}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleSaveCard} disabled={paying}>
                                {paying ? 'Saving...' : 'Save Card'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </aside>
    );
}