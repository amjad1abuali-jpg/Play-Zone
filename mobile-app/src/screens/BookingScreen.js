import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    TextInput, ActivityIndicator, Alert, Platform
} from 'react-native';
import { getFacilities, getSports, BASE_URL } from '../api';
import { createBooking, getPaymentMethods, authorizePayment, capturePayment, getAppConfig } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { Colors, Spacing, FontSize, BorderRadius } from '../theme';
import CalendarPicker from './CalendarPicker';
const PAYMENT_METHODS = [
    { key: 'cash', label: '💵 Cash on arrival', desc: 'Pay at the court' },
    { key: 'visa', label: '💳 Visa Card', desc: 'Use saved card or add new' },
    { key: 'wallet', label: '💰 Digital Wallet', desc: 'Pay using your internal balance' },
    { key: 'deposit', label: '🤝 Deposit (عربون)', desc: 'Pay partial amount upfront' },
];
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 === 0 ? '00' : '30'}`;
const BRAND_ICONS = { visa: '💳 Visa', mastercard: '💳 Mastercard', amex: '💳 Amex', unknown: '💳 Card' };
export default function BookingScreen({ route, navigation }) {
    const { user } = useAuth();
    const { court, facility } = route.params;
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [showCalendar, setShowCalendar] = useState(false);
    const [startHour, setStartHour] = useState(18);
    const [duration, setDuration] = useState(1);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [loading, setLoading] = useState(false);
    const [adminFee, setAdminFee] = useState(0.2);
    const [savedCards, setSavedCards] = useState([]);
    const [selectedCardId, setSelectedCardId] = useState(null);
    const [loadingConfig, setLoadingConfig] = useState(true);
    useEffect(() => {
        Promise.all([
            getAppConfig().catch(() => ({ adminFeeJOD: 0.2 })),
            getPaymentMethods().catch(() => []),
        ]).then(([cfg, cards]) => {
            setAdminFee(cfg.adminFeeJOD ?? 0.2);
            setSavedCards(cards);
            const def = cards.find(c => c.isDefault);
            if (def) setSelectedCardId(def.id);
        }).finally(() => setLoadingConfig(false));
    }, []);
    const startTime = hhmm(startHour);
    const endTime = hhmm(startHour + duration);
    const totalPrice = parseFloat((court.pricePerHour * duration).toFixed(2));
    const finalTotal = parseFloat((totalPrice + adminFee).toFixed(2));
    const depositAmount = court.depositAmount || Math.round(totalPrice * 0.3);
    const handleBook = async () => {
        if (paymentMethod === 'wallet') {
            if ((user?.walletBalance || 0) < finalTotal) {
                Alert.alert('Insufficient Balance', 'Your wallet balance is not enough for this booking.');
                return;
            }
        }
        if (['visa', 'deposit'].includes(paymentMethod)) {
            if (!selectedCardId) {
                Alert.alert('No Card Selected', 'Please add or select a saved card to pay the ' + (paymentMethod === 'visa' ? 'total' : 'deposit') + '.', [
                    { text: 'Manage Cards', onPress: () => navigation.navigate('PaymentMethods') },
                    { text: 'Cancel', style: 'cancel' },
                ]);
                return;
            }
        }
        setLoading(true);
        try {
            let paymentId = null;
            if (['visa', 'deposit'].includes(paymentMethod) && selectedCardId) {
                const amountUpfront = paymentMethod === 'visa' ? finalTotal : (depositAmount + adminFee);
                const auth = await authorizePayment({
                    paymentMethodId: selectedCardId,
                    amountJOD: amountUpfront,
                });
                const cap = await capturePayment(auth.paymentId);
                paymentId = auth.paymentId;
            }
            await createBooking({
                courtId: court.id,
                facilityId: facility.id,
                date, startTime, endTime,
                paymentMethod,
                paymentId,
            });
            Alert.alert('✅ Booked!', `Your slot at ${facility.name} on ${date} ${startTime}–${endTime} is confirmed!`, [
                { text: 'My Bookings', onPress: () => navigation.navigate('MyBookings') },
                { text: 'OK', onPress: () => navigation.goBack() },
            ]);
        } catch (err) {
            Alert.alert('Booking Failed', err.message);
        } finally {
            setLoading(false);
        }
    };
    if (loadingConfig) return <View style={styles.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
    const selectedCard = savedCards.find(c => c.id === selectedCardId);
    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backBtnText}>←</Text>
                </TouchableOpacity>
                <Text style={styles.title}>Book a Slot</Text>
            </View>
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.facilityInfo}>
                    <Text style={styles.facilityName}>{facility.name}</Text>
                    <Text style={styles.courtName}>🎾 {court.name}</Text>
                    <Text style={styles.courtSport}>{court.sportType} · {court.pricePerHour} JD/hr</Text>
                </View>
                {/* Inline Calendar Picker */}
                <View style={styles.card}>
                    <Text style={styles.label}>Date</Text>
                    <TouchableOpacity style={styles.input} onPress={() => setShowCalendar(s => !s)}>
                        <Text style={{ color: Colors.textPrimary }}>📅 {date}</Text>
                    </TouchableOpacity>
                    {showCalendar && (
                        <CalendarPicker
                            selectedDate={date}
                            minDate={new Date().toISOString().split('T')[0]}
                            onSelect={(d) => { setDate(d); setShowCalendar(false); }}
                        />
                    )}
                </View>
                <View style={styles.card}>
                    <Text style={styles.label}>Start Time</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                            {[8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map(h => (
                                <TouchableOpacity
                                    key={h}
                                    style={[styles.timeBtn, startHour === h && styles.timeBtnActive]}
                                    onPress={() => setStartHour(h)}
                                >
                                    <Text style={[styles.timeBtnText, startHour === h && styles.timeBtnTextActive]}>{hhmm(h)}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </ScrollView>
                </View>
                <View style={styles.card}>
                    <Text style={styles.label}>Duration</Text>
                    <View style={styles.durationRow}>
                        {[1, 1.5, 2, 2.5, 3].map(d => (
                            <TouchableOpacity key={d} style={[styles.durationBtn, duration === d && styles.timeBtnActive]} onPress={() => setDuration(d)}>
                                <Text style={[styles.timeBtnText, duration === d && styles.timeBtnTextActive]}>{d}h</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
                <View style={styles.card}>
                    <Text style={styles.label}>Payment Method</Text>
                    {PAYMENT_METHODS.filter(p => p.key === 'wallet' || (facility.paymentMethods || ['cash']).includes(p.key)).map(pm => (
                        <TouchableOpacity key={pm.key} style={[styles.payRow, paymentMethod === pm.key && styles.payRowActive]} onPress={() => setPaymentMethod(pm.key)}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.payLabel}>{pm.label}</Text>
                                <Text style={styles.payDesc}>{pm.desc}</Text>
                            </View>
                            {paymentMethod === pm.key && <Text style={styles.check}>✓</Text>}
                        </TouchableOpacity>
                    ))}
                </View>
                {/* Saved Card Selector */}
                {['visa', 'deposit'].includes(paymentMethod) && (
                    <View style={styles.card}>
                        <Text style={styles.label}>💳 Select Card for {paymentMethod === 'visa' ? 'Payment' : 'Deposit'}</Text>
                        {savedCards.length === 0 ? (
                            <TouchableOpacity style={styles.addCardBtn} onPress={() => navigation.navigate('PaymentMethods')}>
                                <Text style={styles.addCardBtnText}>+ Add a Card</Text>
                            </TouchableOpacity>
                        ) : (
                            <>
                                {savedCards.map(c => (
                                    <TouchableOpacity
                                        key={c.id}
                                        style={[styles.savedCard, selectedCardId === c.id && styles.savedCardActive]}
                                        onPress={() => setSelectedCardId(c.id)}
                                    >
                                        <Text style={styles.savedCardText}>{BRAND_ICONS[c.brand] || '💳'} •••• {c.last4}</Text>
                                        <Text style={styles.savedCardExpiry}>Exp {String(c.expMonth).padStart(2, '0')}/{c.expYear}</Text>
                                        {selectedCardId === c.id && <Text style={styles.check}>✓</Text>}
                                    </TouchableOpacity>
                                ))}
                                <TouchableOpacity style={styles.manageCardsBtn} onPress={() => navigation.navigate('PaymentMethods')}>
                                    <Text style={styles.manageCardsBtnText}>Manage Cards</Text>
                                </TouchableOpacity>
                            </>
                        )}
                        <View style={styles.stripeNote}>
                            <Text style={styles.stripeNoteText}>🔒 Secured · Only last 4 digits stored</Text>
                        </View>
                    </View>
                )}
                {paymentMethod === 'deposit' && (
                    <View style={[styles.card, { borderColor: Colors.accent, backgroundColor: 'rgba(245,158,11,0.06)' }]}>
                        <Text style={[styles.label, { color: Colors.accent }]}>عربون (Deposit) Details</Text>
                        <Text style={{ color: Colors.textSecondary, lineHeight: 22 }}>
                            Pay <Text style={{ color: Colors.accent, fontWeight: '800' }}>{depositAmount} JD</Text> upfront to secure your slot.
                            The remaining <Text style={{ color: Colors.textPrimary, fontWeight: '700' }}>{totalPrice - depositAmount} JD</Text> is paid at the court.
                        </Text>
                    </View>
                )}
                {paymentMethod === 'wallet' && (
                    <View style={[styles.card, { borderColor: Colors.primary, backgroundColor: 'rgba(34,211,238,0.06)' }]}>
                        <Text style={[styles.label, { color: Colors.primary }]}>💰 Wallet Balance</Text>
                        <Text style={{ color: Colors.textSecondary, fontSize: 16 }}>
                            Available: <Text style={{ color: Colors.primary, fontWeight: '800' }}>{user?.walletBalance || 0} JOD</Text>
                        </Text>
                        {(user?.walletBalance || 0) < finalTotal && (
                            <Text style={{ color: Colors.danger, fontSize: 12, marginTop: 4 }}>
                                ⚠️ Insufficient balance to cover {finalTotal} JOD
                            </Text>
                        )}
                    </View>
                )}
                <View style={styles.summary}>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Date</Text>
                        <Text style={styles.summaryVal}>{date}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Time</Text>
                        <Text style={styles.summaryVal}>{startTime} – {endTime}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Subtotal</Text>
                        <Text style={styles.summaryVal}>{totalPrice} JD</Text>
                    </View>
                    {adminFee > 0 && (
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>Service Fee</Text>
                            <Text style={styles.summaryVal}>{adminFee} JD</Text>
                        </View>
                    )}
                    <View style={{ height: 1, backgroundColor: Colors.border, marginVertical: 10 }} />
                    {paymentMethod === 'deposit' ? (
                        <>
                            <View style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: Colors.success, fontWeight: '700' }]}>Pay Now (Visa)</Text>
                                <Text style={[styles.summaryVal, { color: Colors.success, fontWeight: '800' }]}>{(depositAmount + adminFee).toFixed(2)} JD</Text>
                            </View>
                            <View style={styles.summaryRow}>
                                <Text style={styles.summaryLabel}>Pay at Court (Cash)</Text>
                                <Text style={styles.summaryVal}>{(totalPrice - depositAmount).toFixed(2)} JD</Text>
                            </View>
                        </>
                    ) : (
                        <View style={[styles.summaryRow, styles.summaryTotal]}>
                            <Text style={styles.totalLabel}>Total</Text>
                            <Text style={styles.totalVal}>{finalTotal} JD</Text>
                        </View>
                    )}
                    {paymentMethod === 'deposit' && <Text style={styles.depositNote}>Due now: {depositAmount} JD</Text>}
                    {paymentMethod === 'cash' && (
                        <Text style={[styles.depositNote, { color: Colors.primary }]}>💡 Pay total (including fee) to facility staff.</Text>
                    )}
                </View>
                <TouchableOpacity style={styles.bookBtn} onPress={handleBook} disabled={loading}>
                    {loading ? <ActivityIndicator color="#0b0f1a" /> : <Text style={styles.bookBtnText}>Confirm Booking</Text>}
                </TouchableOpacity>
            </ScrollView>
        </View>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
    header: { backgroundColor: Colors.surface, padding: Spacing.lg, paddingTop: 50, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderBottomColor: Colors.border },
    backBtn: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 8 },
    backBtnText: { color: Colors.primary, fontSize: FontSize.lg, fontWeight: '700' },
    title: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    content: { padding: Spacing.md, gap: 12 },
    facilityInfo: { backgroundColor: 'rgba(34,211,238,0.08)', borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: 'rgba(34,211,238,0.2)' },
    facilityName: { fontSize: FontSize.md, fontWeight: '700', color: Colors.textPrimary },
    courtName: { color: Colors.primary, fontWeight: '700', fontSize: FontSize.md, marginTop: 4 },
    courtSport: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: 2 },
    card: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border },
    label: { fontSize: FontSize.xs, fontWeight: '700', color: Colors.textSecondary, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 },
    input: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: 12, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border, marginBottom: 4 },
    timeBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: BorderRadius.sm, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
    timeBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    timeBtnText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
    timeBtnTextActive: { color: '#0b0f1a' },
    durationRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    durationBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: BorderRadius.sm, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
    payRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: Colors.border, marginBottom: 6 },
    payRowActive: { borderColor: Colors.primary, backgroundColor: 'rgba(34,211,238,0.08)' },
    payLabel: { fontWeight: '600', color: Colors.textPrimary, fontSize: FontSize.sm },
    payDesc: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
    check: { color: Colors.primary, fontWeight: '800', fontSize: FontSize.md, marginLeft: 8 },
    savedCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: Colors.border, marginBottom: 8 },
    savedCardActive: { borderColor: Colors.primary, backgroundColor: 'rgba(34,211,238,0.08)' },
    savedCardText: { flex: 1, color: Colors.textPrimary, fontWeight: '700' },
    savedCardExpiry: { color: Colors.textMuted, fontSize: FontSize.xs },
    addCardBtn: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: Colors.border, borderStyle: 'dashed' },
    addCardBtnText: { color: Colors.primary, fontWeight: '700' },
    manageCardsBtn: { paddingVertical: 8, alignItems: 'center' },
    manageCardsBtnText: { color: Colors.primary, fontSize: FontSize.xs, fontWeight: '600' },
    stripeNote: { backgroundColor: 'rgba(34,211,238,0.06)', borderRadius: BorderRadius.sm, padding: 8, marginTop: 8 },
    stripeNoteText: { color: Colors.primary, fontSize: FontSize.xs, textAlign: 'center' },
    summary: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: Colors.border },
    summaryLabel: { color: Colors.textSecondary, fontSize: FontSize.sm },
    summaryVal: { color: Colors.textPrimary, fontWeight: '600', fontSize: FontSize.sm },
    summaryTotal: { borderBottomWidth: 0, paddingTop: 12 },
    totalLabel: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.md },
    totalVal: { color: Colors.primary, fontWeight: '800', fontSize: FontSize.xl },
    depositNote: { color: Colors.accent, fontSize: FontSize.sm, marginTop: 8, fontWeight: '700' },
    bookBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, padding: 16, alignItems: 'center', marginTop: 4 },
    bookBtnText: { color: '#0b0f1a', fontWeight: '800', fontSize: FontSize.md },
});