import React, { useState, useCallback } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    ActivityIndicator, Alert, RefreshControl
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getMyBookings, cancelBooking } from '../api';
import { Colors, Spacing, FontSize, BorderRadius, Shadows } from '../theme';
const STATUS_COLORS = {
    confirmed: Colors.success, pending: Colors.warning,
    cancelled: Colors.danger, completed: Colors.primary, 'no-show': Colors.textMuted,
};
export default function MyBookingsScreen({ navigation }) {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [tab, setTab] = useState('upcoming');
    const loadBookings = async () => {
        const b = await getMyBookings().catch(() => []);
        setBookings(b);
        setLoading(false);
        setRefreshing(false);
    };
    useFocusEffect(useCallback(() => {
        setLoading(true);
        loadBookings();
    }, []));
    const handleCancel = async (id) => {
        Alert.alert('Cancel Booking', 'Are you sure you want to cancel? (24h policy applies)', [
            { text: 'No' },
            {
                text: 'Yes, Cancel', style: 'destructive',
                onPress: async () => {
                    try {
                        await cancelBooking(id);
                        Alert.alert('Success', 'Booking cancelled successfully.');
                        setBookings(prev => prev.map(b => b.id === id ? { ...b, status: 'cancelled' } : b));
                    } catch (e) {
                        Alert.alert('Cancellation Rejected', e.message);
                    }
                }
            }
        ]);
    };
    const today = new Date().toISOString().split('T')[0];
    const filtered = bookings.filter(b =>
        tab === 'upcoming'
            ? ['confirmed', 'pending'].includes(b.status) && b.date >= today
            : b.status === 'completed' || b.date < today || b.status === 'cancelled'
    );
    if (loading) return <View style={styles.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>My Bookings</Text>
            </View>
            <View style={styles.tabRow}>
                {['upcoming', 'history'].map(t => (
                    <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
                        <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t.charAt(0).toUpperCase() + t.slice(1)}</Text>
                    </TouchableOpacity>
                ))}
            </View>
            <FlatList
                data={filtered}
                keyExtractor={b => b.id}
                contentContainerStyle={styles.list}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBookings(); }} colors={[Colors.primary]} tintColor={Colors.primary} />}
                ListEmptyComponent={<View style={styles.empty}><Ionicons name="calendar-outline" size={48} color={Colors.border} style={{ marginBottom: 12 }} /><Text style={styles.emptyText}>No {tab} bookings</Text></View>}
                renderItem={({ item: b }) => (
                    <View style={styles.bookingCard}>
                        <View style={styles.cardTop}>
                            <Text style={styles.facilityName}>{b.facilityName || 'Facility'}</Text>
                            <View style={[styles.statusBadge, { backgroundColor: (STATUS_COLORS[b.status] || Colors.textMuted) + '20' }]}>
                                <Text style={[styles.statusText, { color: STATUS_COLORS[b.status] || Colors.textMuted }]}>{b.status}</Text>
                            </View>
                        </View>
                        <Text style={styles.courtText}>{b.courtName || 'Court'}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Ionicons name="time-outline" size={14} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                            <Text style={styles.dateText}>{b.date} · {b.startTime} – {b.endTime}</Text>
                        </View>
                        {b.refundStatus === 'refunded' && (
                            <View style={styles.refundBadge}>
                                <Ionicons name="card-outline" size={12} color={Colors.success} style={{ marginRight: 4 }} />
                                <Text style={styles.refundText}>Refunded {b.refundAmountJOD ? b.refundAmountJOD + ' JD' : ''}</Text>
                            </View>
                        )}
                        <View style={styles.cardFooter}>
                            <Text style={styles.price}>{b.totalPrice} JD · {b.paymentMethod}</Text>
                            {['confirmed', 'pending'].includes(b.status) && b.date >= today && (
                                <TouchableOpacity style={styles.cancelBtn} onPress={() => handleCancel(b.id)}>
                                    <Text style={styles.cancelBtnText}>Cancel</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}
            />
        </View>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
    header: { backgroundColor: Colors.surface, padding: Spacing.lg, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: Colors.border },
    title: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    tabRow: { flexDirection: 'row', backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
    tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
    tabActive: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
    tabText: { color: Colors.textSecondary, fontWeight: '500' },
    tabTextActive: { color: Colors.primary, fontWeight: '700' },
    list: { padding: Spacing.md, gap: 10 },
    empty: { alignItems: 'center', paddingTop: 60 },
    emptyIcon: { fontSize: 48, marginBottom: 12 },
    emptyText: { color: Colors.textMuted, fontSize: FontSize.md },
    bookingCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadows.card },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    facilityName: { fontWeight: '700', color: Colors.textPrimary, fontSize: FontSize.md },
    courtText: { color: Colors.primary, fontSize: FontSize.sm, fontWeight: '600', marginBottom: 4 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: BorderRadius.round },
    statusText: { fontWeight: '600', fontSize: FontSize.xs, textTransform: 'capitalize' },
    dateText: { color: Colors.textSecondary, fontSize: FontSize.sm },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
    price: { fontWeight: '700', color: Colors.primary },
    cancelBtn: { backgroundColor: Colors.danger + '20', paddingHorizontal: 12, paddingVertical: 6, borderRadius: BorderRadius.sm },
    cancelBtnText: { color: Colors.danger, fontWeight: '600', fontSize: FontSize.xs },
    refundBadge: { backgroundColor: 'rgba(16,185,129,0.12)', borderRadius: BorderRadius.sm, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', marginTop: 4, marginBottom: 6 },
    refundText: { color: Colors.success, fontSize: FontSize.xs, fontWeight: '700' },
});