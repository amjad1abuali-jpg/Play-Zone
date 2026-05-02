import React, { useState, useEffect } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    ActivityIndicator, Alert, Modal, ScrollView, TextInput, Platform
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { getPaymentMethods, addPaymentMethod, deletePaymentMethod, setDefaultPaymentMethod } from '../api';
import { Colors, Spacing, FontSize, BorderRadius } from '../theme';
import { useAuth } from '../contexts/AuthContext';
function luhnCheck(num) {
    const digits = String(num).replace(/\D/g, '');
    if (!digits || digits.length < 13 || digits.length > 19) return false;
    let sum = 0;
    let isOdd = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let d = parseInt(digits[i], 10);
        if (isOdd) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
        isOdd = !isOdd;
    }
    return sum % 10 === 0;
}
function detectBrand(num) {
    const n = String(num).replace(/\D/g, '');
    if (/^4/.test(n)) return '💳 Visa';
    if (/^5[1-5]/.test(n) || /^2[2-7]/.test(n)) return '💳 Mastercard';
    if (/^3[47]/.test(n)) return '💳 Amex';
    return '💳 Card';
}
function formatCardDisplay(text) {
    const cleaned = text.replace(/\D/g, '').slice(0, 16);
    return cleaned.match(/.{1,4}/g)?.join(' ') || cleaned;
}
const BRAND_ICONS = { visa: '💳 Visa', mastercard: '💳 Mastercard', amex: '💳 Amex', discover: '💳 Discover', unknown: '💳 Card' };
export default function PaymentMethodsScreen({ navigation }) {
    const [cards, setCards] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAdd, setShowAdd] = useState(false);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ cardNumber: '', cardholderName: '', expMonth: '', expYear: '', cvv: '' });
    const [errors, setErrors] = useState({});
    const { user } = useAuth();
    const set = (k, v) => setForm(p => ({ ...p, [k]: v }));
    useFocusEffect(useCallback(() => {
        loadCards();
    }, []));
    const loadCards = async () => {
        setLoading(true);
        const data = await getPaymentMethods().catch(() => []);
        setCards(data);
        setLoading(false);
    };
    const validate = () => {
        const e = {};
        const rawNum = form.cardNumber.replace(/\D/g, '');
        if (!luhnCheck(rawNum)) e.cardNumber = 'Invalid card number';
        if (!form.expMonth || parseInt(form.expMonth) < 1 || parseInt(form.expMonth) > 12) e.expMonth = 'Invalid month (01-12)';
        const currentYear = new Date().getFullYear();
        if (!form.expYear || parseInt(form.expYear) < currentYear) e.expYear = `Must be ${currentYear} or later`;
        if (!form.cvv || form.cvv.length < 3 || form.cvv.length > 4) e.cvv = 'CVV must be 3-4 digits';
        setErrors(e);
        return Object.keys(e).length === 0;
    };
    const handleAdd = async () => {
        if (!validate()) return;
        setSaving(true);
        try {
            const raw = form.cardNumber.replace(/\D/g, '');
            await addPaymentMethod({
                cardNumber: raw,
                cardholderName: form.cardholderName,
                expMonth: parseInt(form.expMonth),
                expYear: parseInt(form.expYear),
            });
            Alert.alert('✅ Card Added', 'Your card has been securely tokenized and saved.');
            setShowAdd(false);
            setForm({ cardNumber: '', cardholderName: '', expMonth: '', expYear: '', cvv: '' });
            setErrors({});
            loadCards();
        } catch (e) {
            Alert.alert('Error', e.message);
        }
        setSaving(false);
    };
    const handleDelete = (id) => {
        Alert.alert('Delete Card', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                        await deletePaymentMethod(id);
                        setCards(prev => prev.filter(c => c.id !== id));
                    } catch (e) { Alert.alert('Error', e.message); }
                }
            }
        ]);
    };
    const handleSetDefault = async (id) => {
        try {
            await setDefaultPaymentMethod(id);
            setCards(prev => prev.map(c => ({ ...c, isDefault: c.id === id })));
        } catch (e) { Alert.alert('Error', e.message); }
    };
    if (loading) return <View style={styles.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backBtnText}>←</Text>
                </TouchableOpacity>
                <Text style={styles.title}>Payment Methods</Text>
                <TouchableOpacity style={styles.addBtn} onPress={() => setShowAdd(true)}>
                    <Text style={styles.addBtnText}>+ Add</Text>
                </TouchableOpacity>
            </View>
            <FlatList
                data={cards}
                keyExtractor={c => c.id}
                contentContainerStyle={styles.list}
                ListEmptyComponent={
                    <View style={styles.empty}>
                        <Text style={styles.emptyIcon}>💳</Text>
                        <Text style={styles.emptyText}>No saved cards yet</Text>
                        <Text style={styles.emptySubText}>Add a card to enable fast checkout</Text>
                    </View>
                }
                renderItem={({ item: c }) => (
                    <View style={[styles.cardRow, c.isDefault && styles.cardRowDefault]}>
                        <View style={styles.cardLeft}>
                            <Text style={styles.cardBrand}>{BRAND_ICONS[c.brand] || '💳 Card'}</Text>
                            <Text style={styles.cardMask}>•••• •••• •••• {c.last4}</Text>
                            <Text style={styles.cardExpiry}>Expires {String(c.expMonth).padStart(2, '0')}/{c.expYear}</Text>
                            {c.cardholderName ? <Text style={styles.cardName}>{c.cardholderName}</Text> : null}
                        </View>
                        <View style={styles.cardRight}>
                            {c.isDefault ? (
                                <View style={styles.defaultBadge}><Text style={styles.defaultBadgeText}>Default</Text></View>
                            ) : (
                                <TouchableOpacity onPress={() => handleSetDefault(c.id)} style={styles.setDefaultBtn}>
                                    <Text style={styles.setDefaultBtnText}>Set Default</Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity onPress={() => handleDelete(c.id)} style={styles.deleteBtn}>
                                <Text style={styles.deleteBtnText}>🗑</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            />
            <View style={styles.securityNote}>
                <Text style={styles.securityNoteText}>🔒 Card numbers are never stored. Only last 4 digits and a secure token are saved.</Text>
            </View>
            {/* Add Card Modal */}
            <Modal visible={showAdd} animationType="slide" presentationStyle="pageSheet">
                <View style={styles.modal}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Add New Card</Text>
                        <TouchableOpacity onPress={() => { setShowAdd(false); setErrors({}); }}>
                            <Text style={{ color: Colors.primary, fontSize: FontSize.md }}>✕</Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={styles.modalBody}>
                        <View style={styles.cardPreview}>
                            <Text style={styles.cardPreviewBrand}>{detectBrand(form.cardNumber)}</Text>
                            <Text style={styles.cardPreviewNum}>
                                {form.cardNumber || '•••• •••• •••• ••••'}
                            </Text>
                            <View style={styles.cardPreviewRow}>
                                <Text style={styles.cardPreviewLabel}>CARDHOLDER</Text>
                                <Text style={styles.cardPreviewLabel}>EXPIRES</Text>
                            </View>
                            <View style={styles.cardPreviewRow}>
                                <Text style={styles.cardPreviewVal}>{form.cardholderName || 'YOUR NAME'}</Text>
                                <Text style={styles.cardPreviewVal}>
                                    {form.expMonth ? String(form.expMonth).padStart(2, '0') : 'MM'}/{form.expYear?.slice(-2) || 'YY'}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.label}>Card Number</Text>
                        <TextInput
                            style={[styles.input, errors.cardNumber && styles.inputError]}
                            placeholder="1234 5678 9012 3456"
                            placeholderTextColor={Colors.textMuted}
                            keyboardType="numeric"
                            value={form.cardNumber}
                            onChangeText={v => set('cardNumber', formatCardDisplay(v))}
                            maxLength={19}
                        />
                        {errors.cardNumber && <Text style={styles.errText}>⚠ {errors.cardNumber}</Text>}
                        <Text style={styles.label}>Cardholder Name (optional)</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Name on card"
                            placeholderTextColor={Colors.textMuted}
                            value={form.cardholderName}
                            onChangeText={v => set('cardholderName', v)}
                            autoCapitalize="characters"
                        />
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.label}>Exp. Month</Text>
                                <TextInput
                                    style={[styles.input, errors.expMonth && styles.inputError]}
                                    placeholder="MM"
                                    placeholderTextColor={Colors.textMuted}
                                    keyboardType="numeric"
                                    value={form.expMonth}
                                    onChangeText={v => set('expMonth', v.slice(0, 2))}
                                    maxLength={2}
                                />
                                {errors.expMonth && <Text style={styles.errText}>⚠ {errors.expMonth}</Text>}
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.label}>Exp. Year</Text>
                                <TextInput
                                    style={[styles.input, errors.expYear && styles.inputError]}
                                    placeholder="YYYY"
                                    placeholderTextColor={Colors.textMuted}
                                    keyboardType="numeric"
                                    value={form.expYear}
                                    onChangeText={v => set('expYear', v.slice(0, 4))}
                                    maxLength={4}
                                />
                                {errors.expYear && <Text style={styles.errText}>⚠ {errors.expYear}</Text>}
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.label}>CVV</Text>
                                <TextInput
                                    style={[styles.input, errors.cvv && styles.inputError]}
                                    placeholder="•••"
                                    placeholderTextColor={Colors.textMuted}
                                    keyboardType="numeric"
                                    value={form.cvv}
                                    onChangeText={v => set('cvv', v.slice(0, 4))}
                                    maxLength={4}
                                    secureTextEntry
                                />
                                {errors.cvv && <Text style={styles.errText}>⚠ {errors.cvv}</Text>}
                            </View>
                        </View>
                        <View style={styles.cvvNote}>
                            <Text style={styles.cvvNoteText}>🔒 CVV is used for validation only and is never stored.</Text>
                        </View>
                        <TouchableOpacity style={styles.addCardBtn} onPress={handleAdd} disabled={saving}>
                            {saving ? <ActivityIndicator color="#0b0f1a" /> : <Text style={styles.addCardBtnText}>Save Card Securely</Text>}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </Modal>
        </View>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
    header: { backgroundColor: Colors.surface, padding: Spacing.lg, paddingTop: 50, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: Colors.border },
    backBtn: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 8, marginRight: 12 },
    backBtnText: { color: Colors.primary, fontSize: FontSize.lg, fontWeight: '700' },
    title: { flex: 1, fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    addBtn: { backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: BorderRadius.sm },
    addBtnText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.sm },
    list: { padding: Spacing.md, gap: 12 },
    empty: { alignItems: 'center', paddingTop: 60 },
    emptyIcon: { fontSize: 48, marginBottom: 12 },
    emptyText: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.md, marginBottom: 4 },
    emptySubText: { color: Colors.textMuted, fontSize: FontSize.sm },
    cardRow: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, flexDirection: 'row', borderWidth: 1, borderColor: Colors.border },
    cardRowDefault: { borderColor: Colors.primary, backgroundColor: 'rgba(34,211,238,0.06)' },
    cardLeft: { flex: 1 },
    cardBrand: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.md, marginBottom: 4 },
    cardMask: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.lg, letterSpacing: 2, marginBottom: 4 },
    cardExpiry: { color: Colors.textSecondary, fontSize: FontSize.xs },
    cardName: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
    cardRight: { alignItems: 'flex-end', justifyContent: 'space-between' },
    defaultBadge: { backgroundColor: 'rgba(34,211,238,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: BorderRadius.round },
    defaultBadgeText: { color: Colors.primary, fontSize: FontSize.xs, fontWeight: '700' },
    setDefaultBtn: { backgroundColor: Colors.surface, paddingHorizontal: 10, paddingVertical: 5, borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: Colors.border },
    setDefaultBtnText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
    deleteBtn: { padding: 6 },
    deleteBtnText: { fontSize: 18 },
    securityNote: { margin: 16, backgroundColor: 'rgba(16,185,129,0.08)', borderRadius: BorderRadius.sm, padding: 12, borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)' },
    securityNoteText: { color: Colors.success, fontSize: FontSize.xs, textAlign: 'center' },
    modal: { flex: 1, backgroundColor: Colors.background },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: Colors.border, backgroundColor: Colors.surface },
    modalTitle: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    modalBody: { padding: Spacing.md },
    cardPreview: { backgroundColor: '#1a2540', borderRadius: 16, padding: 20, marginBottom: 24, minHeight: 140 },
    cardPreviewBrand: { color: 'rgba(255,255,255,0.9)', fontWeight: '700', fontSize: 16, marginBottom: 16 },
    cardPreviewNum: { color: '#fff', fontSize: 20, letterSpacing: 3, fontWeight: '700', marginBottom: 20 },
    cardPreviewRow: { flexDirection: 'row', justifyContent: 'space-between' },
    cardPreviewLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
    cardPreviewVal: { color: '#fff', fontWeight: '700', fontSize: 13 },
    label: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 14, marginBottom: 6 },
    input: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: 14, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border, fontSize: FontSize.md, marginBottom: 4 },
    inputError: { borderColor: Colors.danger },
    errText: { color: Colors.danger, fontSize: FontSize.xs, marginBottom: 8 },
    cvvNote: { backgroundColor: 'rgba(34,211,238,0.06)', borderRadius: BorderRadius.sm, padding: 10, marginTop: 12, marginBottom: 8 },
    cvvNoteText: { color: Colors.primary, fontSize: FontSize.xs, textAlign: 'center' },
    addCardBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, padding: 16, alignItems: 'center', marginTop: 16 },
    addCardBtnText: { color: '#0b0f1a', fontWeight: '800', fontSize: FontSize.md },
});