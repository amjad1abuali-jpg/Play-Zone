import { useState, useEffect } from 'react';
import { getSystemSettings, saveSystemSettings } from '../../api';
export default function AdminSettingsPage() {
    const [settings, setSettings] = useState({ cancellationWindowHours: 24, depositPolicyDefault: 'optional', allowedPaymentMethods: ['cash', 'deposit'] });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    useEffect(() => {
        getSystemSettings().then(s => { setSettings(s); setLoading(false); }).catch(() => setLoading(false));
    }, []);
    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        await saveSystemSettings(settings).catch(e => alert(e.message));
        setSaving(false);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
    };
    const togglePayment = (method) => {
        setSettings(prev => ({
            ...prev,
            allowedPaymentMethods: prev.allowedPaymentMethods.includes(method)
                ? prev.allowedPaymentMethods.filter(m => m !== method)
                : [...prev.allowedPaymentMethods, method],
        }));
    };
    if (loading) return <div className="loading"><span className="spinner"></span> Loading…</div>;
    return (
        <div className="page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">System Settings</h1>
                    <p className="page-subtitle">Configure platform-wide policies</p>
                </div>
            </div>
            <div className="card" style={{ maxWidth: 600 }}>
                <form onSubmit={handleSave}>
                    <div className="form-group">
                        <label className="form-label">Cancellation Window (hours before booking)</label>
                        <input
                            className="form-input"
                            type="number"
                            min={0}
                            value={settings.cancellationWindowHours}
                            onChange={e => setSettings(prev => ({ ...prev, cancellationWindowHours: parseInt(e.target.value) }))}
                        />
                        <div className="text-muted text-sm mt-2">Players can cancel up to this many hours before their booking starts.</div>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Service Fee (Amount in JOD)</label>
                        <input
                            className="form-input"
                            type="number"
                            step="0.01"
                            min={0}
                            value={settings.adminFeeJOD}
                            onChange={e => setSettings(prev => ({ ...prev, adminFeeJOD: parseFloat(e.target.value) }))}
                        />
                        <div className="text-muted text-sm mt-2">This fee is added to every booking total across the platform.</div>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Deposit Policy Default</label>
                        <select
                            className="form-select"
                            value={settings.depositPolicyDefault}
                            onChange={e => setSettings(prev => ({ ...prev, depositPolicyDefault: e.target.value }))}
                        >
                            <option value="optional">Optional</option>
                            <option value="required">Required</option>
                            <option value="disabled">Disabled</option>
                        </select>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Allowed Payment Methods</label>
                        <div className="flex gap-2" style={{ flexWrap: 'wrap', marginTop: 8 }}>
                            {['cash', 'visa', 'deposit'].map(m => (
                                <button key={m} type="button"
                                    className={`badge ${settings.allowedPaymentMethods.includes(m) ? 'badge-success' : 'badge-neutral'}`}
                                    style={{ cursor: 'pointer', padding: '8px 16px', fontSize: 13 }}
                                    onClick={() => togglePayment(m)}>
                                    {m.charAt(0).toUpperCase() + m.slice(1)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Promotion Prices (Featured Tiers in JOD)</label>
                        <div className="form-row" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                            {[0, 1, 2, 3].map(i => (
                                <input
                                    key={i}
                                    className="form-input"
                                    type="number"
                                    placeholder={`Price ${i + 1}`}
                                    value={settings.promotionPrices?.[i] || ''}
                                    onChange={e => {
                                        const newPrices = [...(settings.promotionPrices || [0, 0, 0, 0])];
                                        newPrices[i] = parseFloat(e.target.value) || 0;
                                        setSettings(prev => ({ ...prev, promotionPrices: newPrices }));
                                    }}
                                />
                            ))}
                        </div>
                        <div className="text-muted text-sm mt-2">These prices will be available for owners to choose from when promoting a facility.</div>
                    </div>
                    <div className="flex gap-3 mt-4">
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? <><span className="spinner"></span> Saving…</> : 'Save Settings'}
                        </button>
                        {saved && <span className="text-success" style={{ alignSelf: 'center', fontSize: 14 }}>✓ Saved successfully</span>}
                    </div>
                </form>
            </div>
        </div>
    );
}