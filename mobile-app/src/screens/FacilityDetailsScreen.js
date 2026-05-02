import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    ActivityIndicator, Alert, TextInput, Image, Linking, Modal, Dimensions,
    Keyboard, TouchableWithoutFeedback
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getCourts, getReviews, getFacilityAvailability, submitReview } from '../api';
import CalendarPicker from './CalendarPicker';
import { Colors, Spacing, FontSize, BorderRadius } from '../theme';
const SPORT_ICONS = {
    football: { lib: 'MCI', name: 'soccer' },
    padel: { lib: 'MCI', name: 'racquetball' },
    tennis: { lib: 'MCI', name: 'tennis' },
    basketball: { lib: 'MCI', name: 'basketball' },
    volleyball: { lib: 'MCI', name: 'volleyball' },
    swimming: { lib: 'MCI', name: 'swim' },
    fitness: { lib: 'MCI', name: 'dumbbell' },
    running: { lib: 'MCI', name: 'run' },
    other: { lib: 'Ionicons', name: 'trophy' }
};
const TABS = ['Overview', 'Availability', 'Reviews'];
const { width: SCREEN_WIDTH } = Dimensions.get('window');
export default function FacilityDetailsScreen({ route, navigation }) {
    const { facility } = route.params;
    const [activeTab, setActiveTab] = useState('Overview');
    const [courts, setCourts] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [availability, setAvailability] = useState(null);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(false);
    const [myRating, setMyRating] = useState(0);
    const [myComment, setMyComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [activePhotoIndex, setActivePhotoIndex] = useState(0);
    const [isExpanded, setIsExpanded] = useState(false);
    const photos = facility.photos && facility.photos.length > 0
        ? facility.photos
        : (facility.photoUrl ? [facility.photoUrl] : []);
    useEffect(() => {
        getCourts(facility.id).then(setCourts).catch(() => { });
        getReviews(facility.id).then(setReviews).catch(() => { });
    }, []);
    const loadAvailability = async () => {
        setLoading(true);
        try {
            const av = await getFacilityAvailability(facility.id, selectedDate);
            setAvailability(av);
        } catch (e) { Alert.alert('Error', e.message); }
        setLoading(false);
    };
    const handleSubmitReview = async () => {
        if (myRating === 0) { Alert.alert('Please select a star rating first'); return; }
        setSubmitting(true);
        try {
            const newReview = await submitReview(facility.id, { rating: myRating, comment: myComment });
            setReviews(prev => [newReview, ...prev]);
            setMyRating(0); setMyComment('');
            Alert.alert('✅ Review submitted!', 'Thanks for your feedback.');
        } catch (e) { Alert.alert('Error', e.message); }
        setSubmitting(false);
    };
    const amenityIcons = { parking: '🅿️', showers: '🚿', lighting: '💡', cafe: '☕', changing_rooms: '👕', indoor: '🏛️', outdoor: '🌳' };
    return (
        <View style={styles.container}>
            <View style={styles.heroHeader}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Text style={styles.backBtnText}>←</Text>
                </TouchableOpacity>
                {photos.length > 0 ? (
                    <View style={styles.carouselContainer}>
                        <ScrollView
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            onScroll={(e) => {
                                const x = e.nativeEvent.contentOffset.x;
                                const index = Math.round(x / SCREEN_WIDTH);
                                if (index !== activePhotoIndex) setActivePhotoIndex(index);
                            }}
                            scrollEventThrottle={16}
                        >
                            {photos.map((url, i) => (
                                <Image key={i} source={{ uri: url }} style={styles.facilityPhoto} />
                            ))}
                        </ScrollView>
                        {photos.length > 1 && (
                            <View style={styles.pagination}>
                                {photos.map((_, i) => (
                                    <View key={i} style={[styles.dot, activePhotoIndex === i && styles.dotActive]} />
                                ))}
                            </View>
                        )}
                        <TouchableOpacity style={styles.expandBtn} onPress={() => setIsExpanded(true)}>
                            <Text style={styles.expandBtnText}>⛶</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <Text style={styles.facilityEmoji}>🏟️</Text>
                )}
                <Text style={styles.facilityName}>{facility.name}</Text>
                <Text style={styles.facilityLocation}>📍 {facility.city}, {facility.area}</Text>
                <View style={styles.facilityMeta}>
                    <View style={styles.badge}><Text style={styles.badgeText}>⭐ {facility.ratingAvg || 0} ({facility.reviewCount || 0})</Text></View>
                    <View style={[styles.badge, { backgroundColor: 'rgba(16,185,129,0.15)' }]}>
                        <Text style={[styles.badgeText, { color: Colors.success }]}>From {facility.priceFrom || '?'} JD</Text>
                    </View>
                </View>
            </View>
            <Modal visible={isExpanded} transparent={false} animationType="fade">
                <View style={styles.expandedContainer}>
                    <TouchableOpacity style={styles.closeExpandedBtn} onPress={() => setIsExpanded(false)}>
                        <Text style={styles.closeExpandedBtnText}>✕</Text>
                    </TouchableOpacity>
                    <ScrollView
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        contentOffset={{ x: activePhotoIndex * SCREEN_WIDTH, y: 0 }}
                        onScroll={(e) => {
                            const x = e.nativeEvent.contentOffset.x;
                            const index = Math.round(x / SCREEN_WIDTH);
                            if (index !== activePhotoIndex) setActivePhotoIndex(index);
                        }}
                        scrollEventThrottle={16}
                    >
                        {photos.map((url, i) => (
                            <Image
                                key={i}
                                source={{ uri: url }}
                                style={styles.expandedPhoto}
                                resizeMode="contain"
                            />
                        ))}
                    </ScrollView>
                    {photos.length > 1 && (
                        <View style={styles.expandedPagination}>
                            <Text style={styles.expandedPaginationText}>{activePhotoIndex + 1} / {photos.length}</Text>
                        </View>
                    )}
                </View>
            </Modal>
            <View style={styles.tabRow}>
                {TABS.map(tab => (
                    <TouchableOpacity key={tab} style={[styles.tab, activeTab === tab && styles.tabActive]} onPress={() => setActiveTab(tab)}>
                        <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
                    </TouchableOpacity>
                ))}
            </View>
            <ScrollView
                style={styles.content}
                contentContainerStyle={{ padding: Spacing.md }}
                keyboardShouldPersistTaps="handled"
            >
                {activeTab === 'Overview' && (
                    <>
                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Description</Text>
                            <Text style={styles.description}>{facility.description || 'No description available.'}</Text>
                        </View>
                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Facilities</Text>
                            <View style={styles.amenitiesRow}>
                                {(facility.amenities || []).map(a => (
                                    <View key={a} style={styles.amenityChip}>
                                        <Text style={styles.amenityText}>{amenityIcons[a] || '✓'} {a}</Text>
                                    </View>
                                ))}
                                {(facility.amenities || []).length === 0 && <Text style={styles.muted}>Not specified</Text>}
                            </View>
                            {facility.locationUrl && (
                                <View style={{ marginTop: 20 }}>
                                    <View style={{ borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 16, marginBottom: 12 }}>
                                        <Text style={[styles.cardTitle, { marginBottom: 4 }]}>Location</Text>
                                        <Text style={styles.muted}>Tap the map to open in Google Maps</Text>
                                    </View>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => Linking.openURL(facility.locationUrl)}
                                        style={styles.mapContainer}
                                    >
                                        <Image
                                            source={require('../../assets/map_preview.jpg')}
                                            style={styles.mapPreview}
                                            resizeMode="cover"
                                        />
                                        <View style={styles.mapOverlay}>
                                            <Text style={styles.mapOverlayText}>📍 Get Directions</Text>
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Payment Methods</Text>
                            <View style={styles.amenitiesRow}>
                                {(facility.paymentMethods || ['cash']).map(p => (
                                    <View key={p} style={[styles.amenityChip, { backgroundColor: 'rgba(245,158,11,0.15)' }]}>
                                        <Text style={[styles.amenityText, { color: Colors.accent }]}>💳 {p}</Text>
                                    </View>
                                ))}
                            </View>
                        </View>
                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Courts ({courts.length})</Text>
                            {courts.map(c => (
                                <View key={c.id} style={styles.courtRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.courtName}>{c.name}</Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            {(() => {
                                                const icon = SPORT_ICONS[c.sportType?.toLowerCase()] || { lib: 'Ionicons', name: 'trophy' };
                                                const IconComp = icon.lib === 'MCI' ? MaterialCommunityIcons : Ionicons;
                                                return (
                                                    <IconComp
                                                        name={icon.name}
                                                        size={14}
                                                        color={Colors.textSecondary}
                                                        style={{ marginRight: 6 }}
                                                    />
                                                );
                                            })()}
                                            <Text style={styles.courtSport}>{c.sportType}</Text>
                                        </View>
                                    </View>
                                    <View style={{ alignItems: 'flex-end' }}>
                                        <Text style={styles.courtPrice}>{c.pricePerHour} JD/hr</Text>
                                        <TouchableOpacity style={styles.bookCourtBtn} onPress={() => navigation.navigate('Booking', { court: c, facility })}>
                                            <Text style={styles.bookCourtBtnText}>Book</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ))}
                            {courts.length === 0 && <Text style={styles.muted}>No courts listed</Text>}
                        </View>
                    </>
                )}
                {activeTab === 'Availability' && (
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Check Availability</Text>
                        <CalendarPicker
                            selectedDate={selectedDate}
                            onSelect={(date) => {
                                setSelectedDate(date);
                                setLoading(true);
                                getFacilityAvailability(facility.id, date)
                                    .then(setAvailability)
                                    .catch(e => Alert.alert('Error', e.message))
                                    .finally(() => setLoading(false));
                            }}
                        />
                        {loading && <ActivityIndicator color={Colors.primary} style={{ marginTop: 16 }} />}
                        {availability && availability.courts?.map(c => (
                            <View key={c.courtId} style={styles.availCard}>
                                <Text style={styles.availCourtName}>{c.courtName}</Text>
                                {c.bookedSlots.length === 0
                                    ? <Text style={styles.availFree}>✅ Fully available on {availability.date}</Text>
                                    : c.bookedSlots.map((s, i) => <Text key={i} style={styles.availBooked}>🔴 Booked: {s.startTime} – {s.endTime}</Text>)
                                }
                            </View>
                        ))}
                    </View>
                )}
                {activeTab === 'Reviews' && (
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View>
                            <View style={styles.card}>
                                <Text style={styles.cardTitle}>Write a Review</Text>
                                <View style={styles.starRow}>
                                    {[1, 2, 3, 4, 5].map(n => (
                                        <TouchableOpacity key={n} onPress={() => { Keyboard.dismiss(); setMyRating(n); }}>
                                            <Text style={{ fontSize: 32, color: n <= myRating ? '#f59e0b' : Colors.border }}> ★</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <TextInput
                                    style={[styles.input, { minHeight: 80, textAlignVertical: 'top', marginTop: 10 }]}
                                    placeholder="Share your experience…"
                                    placeholderTextColor={Colors.textMuted}
                                    value={myComment}
                                    onChangeText={setMyComment}
                                    multiline
                                />
                                <TouchableOpacity style={[styles.searchBtn, { marginTop: 10 }]} onPress={() => { Keyboard.dismiss(); handleSubmitReview(); }} disabled={submitting}>
                                    {submitting ? <ActivityIndicator color="#000" /> : <Text style={styles.searchBtnText}>Submit Review</Text>}
                                </TouchableOpacity>
                            </View>
                            {reviews.length === 0
                                ? <View style={styles.card}><Text style={styles.muted}>No reviews yet. Be the first!</Text></View>
                                : reviews.map(r => (
                                    <View key={r.id} style={styles.reviewCard}>
                                        <View style={styles.reviewHeader}>
                                            <Text style={styles.reviewUser}>{r.userName}</Text>
                                            <View style={styles.badge}><Text style={styles.badgeText}>⭐ {r.rating}</Text></View>
                                        </View>
                                        <Text style={styles.reviewComment}>{r.comment}</Text>
                                        <Text style={styles.reviewDate}>{r.createdAt?.slice(0, 10)}</Text>
                                    </View>
                                ))
                            }
                        </View>
                    </TouchableWithoutFeedback>
                )}
            </ScrollView>
        </View>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    heroHeader: { backgroundColor: Colors.surface, padding: Spacing.lg, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: Colors.border, alignItems: 'center' },
    backBtn: { position: 'absolute', top: 50, left: 16, backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 8, zIndex: 10 },
    backBtnText: { color: Colors.primary, fontSize: FontSize.lg, fontWeight: '700' },
    carouselContainer: { width: '100%', height: 200, borderRadius: BorderRadius.md, overflow: 'hidden', marginBottom: 12 },
    facilityPhoto: { width: SCREEN_WIDTH, height: 200, borderRadius: BorderRadius.md }, // width matches screen for paging
    facilityEmoji: { fontSize: 48, marginBottom: 8 },
    facilityName: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center' },
    facilityLocation: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: 4 },
    facilityMeta: { flexDirection: 'row', gap: 8, marginTop: 10 },
    badge: { backgroundColor: 'rgba(245,158,11,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: BorderRadius.round },
    badgeText: { color: Colors.accent, fontWeight: '600', fontSize: FontSize.xs },
    tabRow: { flexDirection: 'row', backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
    tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
    tabActive: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
    tabText: { color: Colors.textSecondary, fontWeight: '500', fontSize: FontSize.sm },
    tabTextActive: { color: Colors.primary, fontWeight: '700' },
    content: { flex: 1 },
    card: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border },
    cardTitle: { fontSize: FontSize.md, fontWeight: '700', color: Colors.textPrimary, marginBottom: 12 },
    description: { color: Colors.textSecondary, lineHeight: 22 },
    amenitiesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    amenityChip: { backgroundColor: 'rgba(16,185,129,0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: BorderRadius.round },
    amenityText: { color: Colors.success, fontSize: FontSize.xs },
    courtRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
    courtName: { fontWeight: '700', color: Colors.textPrimary, fontSize: FontSize.md },
    courtSport: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
    courtPrice: { color: Colors.primary, fontWeight: '700', fontSize: FontSize.sm },
    bookCourtBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, paddingHorizontal: 14, paddingVertical: 7, marginTop: 4 },
    bookCourtBtnText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.xs },
    muted: { color: Colors.textMuted, fontSize: FontSize.sm },
    label: { color: Colors.textSecondary, fontSize: FontSize.sm, marginBottom: 6 },
    input: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: 12, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border, marginBottom: 12 },
    searchBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, padding: 12, alignItems: 'center' },
    searchBtnText: { color: '#0b0f1a', fontWeight: '700' },
    availCard: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: Spacing.sm, marginTop: 10, borderWidth: 1, borderColor: Colors.border },
    availCourtName: { fontWeight: '700', color: Colors.textPrimary, marginBottom: 4 },
    availFree: { color: Colors.success, fontSize: FontSize.sm },
    availBooked: { color: Colors.danger, fontSize: FontSize.sm },
    starRow: { flexDirection: 'row', marginVertical: 8 },
    reviewCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border },
    reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    reviewUser: { fontWeight: '700', color: Colors.textPrimary },
    reviewComment: { color: Colors.textSecondary, lineHeight: 20 },
    reviewDate: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 6 },
    mapContainer: { borderRadius: BorderRadius.md, overflow: 'hidden', position: 'relative', height: 180, borderWidth: 1, borderColor: Colors.border },
    mapPreview: { width: '100%', height: '100%' },
    mapOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.6)', paddingVertical: 10, alignItems: 'center' },
    mapOverlayText: { color: '#fff', fontWeight: '800', fontSize: FontSize.sm },
    pagination: { position: 'absolute', bottom: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
    dotActive: { backgroundColor: Colors.primary, width: 20 },
    expandBtn: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: BorderRadius.sm, padding: 8 },
    expandBtnText: { fontSize: 18 },
    expandedContainer: { flex: 1, backgroundColor: '#000' },
    closeExpandedBtn: { position: 'absolute', top: 50, right: 20, zIndex: 10, padding: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: BorderRadius.round },
    closeExpandedBtnText: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
    expandedPhoto: { width: SCREEN_WIDTH, height: '100%' },
    expandedPagination: { position: 'absolute', bottom: 40, left: 0, right: 0, height: 40, justifyContent: 'center', alignItems: 'center' },
    expandedPaginationText: { color: '#fff', fontWeight: 'bold', backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: BorderRadius.round },
});