import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    ActivityIndicator, TextInput, ScrollView, Linking, Platform, Modal, Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Callout, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { getFacilities, getSports, BASE_URL } from '../api';
import { Colors, Spacing, FontSize, BorderRadius } from '../theme';
const SPORT_ICONS = {
    football: '⚽', padel: '🎾', tennis: '🏸', basketball: '🏀',
    volleyball: '🏐', swimming: '🏊', fitness: '💪', running: '🏃', other: '🏅'
};
function parseMapsUrl(url) {
    if (!url) return null;
    const patterns = [
        /@(-?\d+\.\d+),(-?\d+\.\d+)/,
        /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/,
        /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
        /ll=(-?\d+\.\d+),(-?\d+\.\d+)/,
        /place\/(-?\d+\.\d+),(-?\d+\.\d+)/,
    ];
    for (const p of patterns) {
        const m = url.match(p);
        if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };
    }
    return null;
}
function haversine(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return +(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
}
function normalizeArabic(text) {
    if (!text) return '';
    return text
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/[ى]/g, 'ي')
        .replace(/[\u064B-\u0652]/g, '') // remove harakat
        .toLowerCase()
        .trim();
}
const REGIONS_FILTER = ['All', 'Amman', 'Irbid', 'Zarqa', 'Aqaba', 'Jerash', 'Madaba', 'Karak'];
const AMMAN = { latitude: 31.95, longitude: 35.93, latitudeDelta: 0.3, longitudeDelta: 0.3 };
export default function AllLocationsScreen({ navigation }) {
    const mapRef = useRef(null);
    const [facilities, setFacilities] = useState([]);
    const [sports, setSports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [userLoc, setUserLoc] = useState(null);
    const [regionFilter, setRegionFilter] = useState('All');
    const [sportFilter, setSportFilter] = useState('All');
    const [search, setSearch] = useState('');
    const [selectedVenue, setSelectedVenue] = useState(null);
    const [viewMode, setViewMode] = useState('map');
    const [showFilters, setShowFilters] = useState(false);
    useEffect(() => {
        loadData();
        requestLocation();
    }, []);
    const requestLocation = async () => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
                const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                setUserLoc(loc);
                mapRef.current?.animateToRegion({
                    latitude: loc.lat, longitude: loc.lng,
                    latitudeDelta: 0.25, longitudeDelta: 0.25
                }, 600);
            }
        } catch { }
    };
    const loadData = async () => {
        setLoading(true);
        try {
            const [facsRaw, sps] = await Promise.all([getFacilities(), getSports().catch(() => [])]);
            const facs = Array.isArray(facsRaw) ? facsRaw : (facsRaw.data || facsRaw.facilities || []);
            setFacilities(facs);
            setSports(sps);
        } catch (err) {
            console.error('Error loading map data:', err);
            Alert.alert('Data Error', 'Could not load venue data. Check your connection.\n' + err.message);
        }
        setLoading(false);
    };
    const resolveCoords = (f) => {
        if (f.location?.lat && f.location?.lng) return f.location;
        if (f.geoLocation?.lat && f.geoLocation?.lng) return { lat: f.geoLocation.lat, lng: f.geoLocation.lng };
        if (f.latitude && f.longitude) return { lat: f.latitude, lng: f.longitude };
        if (f.locationUrl) return parseMapsUrl(f.locationUrl);
        return null;
    };
    const arranged = React.useMemo(() => facilities
        .filter(f => regionFilter === 'All' || f.city === regionFilter)
        .filter(f => sportFilter === 'All' || (f.sportsSupported || []).some(s => s.toLowerCase() === sportFilter.toLowerCase()))
        .filter(f => {
            if (!search.trim()) return true;
            const s = search.toLowerCase();
            const ns = normalizeArabic(s);
            const target = `${f.name} ${f.area || ''} ${f.city}`.toLowerCase();
            const nt = normalizeArabic(target);
            return target.includes(s) || nt.includes(ns);
        })
        .map(f => {
            const coords = resolveCoords(f);
            const distanceKm = (coords && userLoc)
                ? haversine(userLoc.lat, userLoc.lng, coords.lat, coords.lng)
                : null;
            return { ...f, coords, distanceKm };
        })
        .sort((a, b) => {
            if (a.distanceKm == null && b.distanceKm == null) return 0;
            if (a.distanceKm == null) return 1;
            if (b.distanceKm == null) return -1;
            return a.distanceKm - b.distanceKm;
        }), [facilities, regionFilter, sportFilter, search, userLoc]);
    const mappable = arranged.filter(f => f.coords);
    const openInMaps = (f) => {
        if (f.locationUrl) { Linking.openURL(f.locationUrl); return; }
        if (f.coords) { Linking.openURL(`https://www.google.com/maps?q=${f.coords.lat},${f.coords.lng}`); return; }
        Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.name + ' ' + (f.city || '') + ' Jordan')}`);
    };
    const flyToVenue = (f) => {
        if (!f.coords) return;
        setSelectedVenue(f);
        setViewMode('map');
        mapRef.current?.animateToRegion({
            latitude: f.coords.lat, longitude: f.coords.lng,
            latitudeDelta: 0.04, longitudeDelta: 0.04
        }, 500);
    };
    if (loading) return (
        <View style={s.center}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={{ color: Colors.textMuted, marginTop: 10 }}>Loading venues…</Text>
        </View>
    );
    return (
        <View style={s.container}>
            {/* ── Header ────────────────────────────────────────── */}
            <View style={s.header}>
                <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={20} color={Colors.primary} />
                </TouchableOpacity>
                <Text style={s.title}>Venues Map</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    {/* Filter icon with badge */}
                    <TouchableOpacity
                        style={[s.filterBtn, (regionFilter !== 'All' || sportFilter !== 'All') && s.filterBtnActive]}
                        onPress={() => setShowFilters(true)}
                    >
                        <Ionicons name="options" size={20} color={regionFilter !== 'All' || sportFilter !== 'All' ? Colors.primary : Colors.textPrimary} />
                        {(regionFilter !== 'All' || sportFilter !== 'All') && (
                            <View style={s.filterBadge}>
                                <Text style={s.filterBadgeText}>
                                    {(regionFilter !== 'All' ? 1 : 0) + (sportFilter !== 'All' ? 1 : 0)}
                                </Text>
                            </View>
                        )}
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.toggleBtn, viewMode === 'map' && s.toggleBtnActive]}
                        onPress={() => setViewMode('map')}>
                        <Ionicons name="map" size={18} color={viewMode === 'map' ? '#0b0f1a' : Colors.textPrimary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.toggleBtn, viewMode === 'list' && s.toggleBtnActive]}
                        onPress={() => setViewMode('list')}>
                        <Ionicons name="list" size={18} color={viewMode === 'list' ? '#0b0f1a' : Colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>
            {/* ── Filter Bottom Sheet ─────────────────────────── */}
            <Modal visible={showFilters} animationType="slide" transparent presentationStyle="overFullScreen">
                <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} activeOpacity={1} onPress={() => setShowFilters(false)} />
                <View style={{ backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: Spacing.lg, paddingBottom: 36, position: 'absolute', bottom: 0, left: 0, right: 0 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18, alignItems: 'center' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Ionicons name="search" size={20} color={Colors.primary} style={{ marginRight: 8 }} />
                            <Text style={{ color: Colors.textPrimary, fontSize: FontSize.lg, fontWeight: '800' }}>Filters</Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            {(regionFilter !== 'All' || sportFilter !== 'All') && (
                                <TouchableOpacity onPress={() => { setRegionFilter('All'); setSportFilter('All'); }}>
                                    <Text style={{ color: Colors.danger, fontSize: FontSize.sm, fontWeight: '700' }}>Clear all</Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity onPress={() => setShowFilters(false)}>
                                <Text style={{ color: Colors.primary, fontSize: FontSize.sm, fontWeight: '700' }}>Done</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                    {/* Area / Region */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                        <Ionicons name="location-outline" size={14} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                        <Text style={{ color: Colors.textSecondary, fontSize: FontSize.sm, fontWeight: '700' }}>Area / Region</Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                        {REGIONS_FILTER.map(r => (
                            <TouchableOpacity
                                key={r}
                                style={[s.pill, regionFilter === r && s.pillActive, { marginBottom: 2 }]}
                                onPress={() => setRegionFilter(r)}
                            >
                                <Text style={[s.pillText, regionFilter === r && s.pillTextActive]}>{r}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                    {/* Sport type */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                        <Ionicons name="trophy-outline" size={14} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                        <Text style={{ color: Colors.textSecondary, fontSize: FontSize.sm, fontWeight: '700' }}>Sport Type</Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {['All', ...sports.map(s => s.name)].map(sp => (
                            <TouchableOpacity
                                key={sp}
                                style={[s.pill, sportFilter === sp && s.pillActive, { marginBottom: 2 }]}
                                onPress={() => setSportFilter(sp)}
                            >
                                <Text style={[s.pillText, sportFilter === sp && s.pillTextActive]}>
                                    {sp === 'All' ? '🏅 All' : `${SPORT_ICONS[sp.toLowerCase()] || '🏅'} ${sp}`}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </Modal>
            {/* ── Search bar ─────────────────────────────────────── */}
            <View style={s.searchRow}>
                <Ionicons name="search" size={16} color={Colors.textMuted} style={{ marginRight: 6 }} />
                <TextInput
                    style={s.searchInput}
                    placeholder="Search venue or area…"
                    placeholderTextColor={Colors.textMuted}
                    value={search}
                    onChangeText={setSearch}
                />
                {search ? (
                    <TouchableOpacity onPress={() => setSearch('')}>
                        <Ionicons name="close-circle" size={18} color={Colors.textMuted} style={{ paddingHorizontal: 6 }} />
                    </TouchableOpacity>
                ) : null}
            </View>
            {/* ── Stats banner ───────────────────────────────────── */}
            <View style={s.statsBanner}>
                <View style={{ flex: 1 }}>
                    <Text style={s.statsText}>
                        {mappable.length} / {arranged.length} venues mapped ({facilities.length} total raw)
                    </Text>
                    <Text style={{ fontSize: 9, color: Colors.textMuted }}>
                        API: {BASE_URL} · Lat: {userLoc?.lat?.toFixed(3)}, Lng: {userLoc?.lng?.toFixed(3)}
                    </Text>
                </View>
                {arranged.length > mappable.length && (
                    <Text style={[s.statsText, { color: Colors.accent }]}>
                        {arranged.length - mappable.length} hidden
                    </Text>
                )}
            </View>
            {/* ── Map or List ────────────────────────────────────── */}
            {viewMode === 'map' ? (
                <View style={{ flex: 1 }}>
                    <MapView
                        ref={mapRef}
                        style={s.map}
                        provider={PROVIDER_DEFAULT}
                        initialRegion={AMMAN}
                        showsUserLocation={true}
                        showsMyLocationButton={true}
                    >
                        {mappable.map(f => (
                            <Marker
                                key={f.id}
                                coordinate={{ latitude: f.coords.lat, longitude: f.coords.lng }}
                                pinColor={selectedVenue?.id === f.id ? '#22d3ee' : '#16a34a'}
                                onPress={() => setSelectedVenue(f)}
                            >
                                <Callout tooltip onPress={() => openInMaps(f)}>
                                    <View style={s.callout}>
                                        <Text style={s.calloutName}>{f.name}</Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
                                            <Ionicons name="location-outline" size={12} color={Colors.textSecondary} style={{ marginRight: 4 }} />
                                            <Text style={s.calloutSub}>{f.area ? `${f.area}, ` : ''}{f.city}</Text>
                                        </View>
                                        {f.distanceKm != null && (
                                            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
                                                <Ionicons name="navigate-outline" size={12} color={Colors.primary} style={{ marginRight: 4 }} />
                                                <Text style={s.calloutDist}>{f.distanceKm} km away</Text>
                                            </View>
                                        )}
                                        {(f.sportsSupported || []).length > 0 && (
                                            <Text style={s.calloutSports}>
                                                {(f.sportsSupported || []).map(sp => SPORT_ICONS[sp.toLowerCase()] || '🏅').join(' ')}
                                            </Text>
                                        )}
                                        <Text style={s.calloutOpen}>View details →</Text>
                                    </View>
                                </Callout>
                            </Marker>
                        ))}
                    </MapView>
                    {/* ── Selected venue panel ───────────────────── */}
                    {selectedVenue && (
                        <View style={s.venuePanel}>
                            <View style={{ flex: 1 }}>
                                <Text style={s.venuePanelName}>{selectedVenue.name}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                    <Ionicons name="location" size={12} color={Colors.textMuted} style={{ marginRight: 4 }} />
                                    <Text style={s.venuePanelSub}>{selectedVenue.area ? `${selectedVenue.area}, ` : ''}{selectedVenue.city}
                                        {selectedVenue.distanceKm != null ? `  ·  ${selectedVenue.distanceKm} km` : ''}
                                    </Text>
                                </View>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                <TouchableOpacity style={s.panelBtn} onPress={() => openInMaps(selectedVenue)}>
                                    <Ionicons name="navigate" size={14} color="#0b0f1a" style={{ marginRight: 4 }} />
                                    <Text style={s.panelBtnText}>Open</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[s.panelBtn, { backgroundColor: Colors.surface }]}
                                    onPress={() => navigation.navigate('FacilityDetails', { facility: selectedVenue })}>
                                    <Text style={[s.panelBtnText, { color: Colors.textPrimary }]}>Book</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => setSelectedVenue(null)}>
                                    <Ionicons name="close" size={24} color={Colors.textMuted} />
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    {/* No-location notice */}
                    {mappable.length === 0 && (
                        <View style={s.noMapOverlay}>
                            <Text style={{ fontSize: 40, marginBottom: 16 }}>🏟️</Text>
                            <Text style={s.noMapText}>{arranged.length === 0 ? "No venues found" : "No venues have location data yet."}</Text>
                            <Text style={s.noMapSub}>
                                {arranged.length === 0
                                    ? "Check your connection or change filters."
                                    : "Owners can add map pins in the web portal."}
                            </Text>
                            <TouchableOpacity style={{ marginTop: 24, backgroundColor: Colors.primary, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 10 }}
                                onPress={loadData}>
                                <Text style={{ color: '#fff', fontWeight: '800' }}>Refresh Data</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            ) : (
                /* ── List view ───────────────────────────────────── */
                <ScrollView contentContainerStyle={{ padding: Spacing.md, gap: 10 }}>
                    {arranged.length === 0 && (
                        <View style={s.emptyList}>
                            <Text style={{ fontSize: 40, marginBottom: 12 }}>🏟️</Text>
                            <Text style={s.emptyListText}>No venues found</Text>
                            <TouchableOpacity style={{ marginTop: 16, backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8 }}
                                onPress={loadData}>
                                <Text style={{ color: '#fff', fontWeight: '700' }}>Retry</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                    {arranged.map(f => (
                        <TouchableOpacity key={f.id} style={s.listCard} onPress={() => f.coords ? flyToVenue(f) : openInMaps(f)}>
                            <View style={{ flex: 1 }}>
                                <Text style={s.listCardName}>{f.name}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                    <Ionicons name="location-outline" size={14} color={Colors.textMuted} style={{ marginRight: 4 }} />
                                    <Text style={s.listCardSub}>{f.area ? `${f.area}, ` : ''}{f.city}</Text>
                                </View>
                                {(f.sportsSupported || []).length > 0 && (
                                    <Text style={{ color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 }}>
                                        {(f.sportsSupported || []).map(sp => `${SPORT_ICONS[sp.toLowerCase()] || '🏅'} ${sp}`).join('  ')}
                                    </Text>
                                )}
                            </View>
                            <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                {f.distanceKm != null && (
                                    <View style={s.distBadge}>
                                        <Ionicons name="navigate" size={10} color={Colors.primary} style={{ marginRight: 2 }} />
                                        <Text style={s.distBadgeText}>{f.distanceKm} km</Text>
                                    </View>
                                )}
                                <Text style={{ color: f.coords ? Colors.primary : Colors.textMuted, fontSize: FontSize.xs }}>
                                    {f.coords ? '🗺️ View on map' : '📍 No location'}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
    header: { backgroundColor: Colors.surface, padding: Spacing.md, paddingTop: 50, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: Colors.border },
    backBtn: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 8, marginRight: 10 },
    backBtnText: { color: Colors.primary, fontSize: FontSize.lg, fontWeight: '700' },
    title: { flex: 1, fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    toggleBtn: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 8, borderWidth: 1, borderColor: Colors.border, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
    toggleBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    filterBtn: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border, position: 'relative' },
    filterBtnActive: { borderColor: Colors.primary },
    filterBadge: { position: 'absolute', top: -4, right: -4, backgroundColor: Colors.danger, borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
    filterBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
    toggleBtnText: { fontSize: 16 },
    toggleBtnTextActive: { color: '#0b0f1a' },
    searchRow: { flexDirection: 'row', alignItems: 'center', margin: Spacing.sm, backgroundColor: Colors.card, borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 12, paddingVertical: 8 },
    searchInput: { flex: 1, color: Colors.textPrimary, fontSize: FontSize.sm },
    regionScroll: { maxHeight: 42 },
    pill: { backgroundColor: Colors.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: Colors.border },
    pillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    pillText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
    pillTextActive: { color: '#0b0f1a' },
    statsBanner: { backgroundColor: Colors.surface, paddingHorizontal: Spacing.md, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: Colors.border, flexDirection: 'row', justifyContent: 'space-between' },
    statsText: { color: Colors.textMuted, fontSize: FontSize.xs },
    map: { flex: 1 },
    callout: { backgroundColor: Colors.surface, borderRadius: 10, padding: 12, minWidth: 180, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, elevation: 4 },
    calloutName: { color: Colors.textPrimary, fontWeight: '800', fontSize: 14, marginBottom: 3 },
    calloutSub: { color: Colors.textSecondary, fontSize: 12, marginBottom: 2 },
    calloutDist: { color: Colors.primary, fontSize: 12, fontWeight: '600', marginBottom: 2 },
    calloutSports: { fontSize: 14, marginBottom: 4 },
    calloutOpen: { color: Colors.primary, fontSize: 11, fontWeight: '700', marginTop: 4 },
    venuePanel: { position: 'absolute', bottom: 20, left: 12, right: 12, backgroundColor: Colors.surface, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, elevation: 8, borderWidth: 1, borderColor: Colors.border },
    venuePanelName: { color: Colors.textPrimary, fontWeight: '800', fontSize: FontSize.md },
    venuePanelSub: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
    panelBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, paddingHorizontal: 12, paddingVertical: 8 },
    panelBtnText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.xs },
    noMapOverlay: { position: 'absolute', top: '35%', left: 20, right: 20, alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, padding: 24, borderWidth: 1, borderColor: Colors.border },
    noMapText: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.md, marginTop: 8, textAlign: 'center' },
    noMapSub: { color: Colors.textMuted, fontSize: FontSize.xs, textAlign: 'center', marginTop: 4 },
    listCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 14, borderWidth: 1, borderColor: Colors.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
    listCardName: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.md },
    listCardSub: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
    distBadge: { backgroundColor: 'rgba(34,211,238,0.1)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: 'rgba(34,211,238,0.2)' },
    distBadgeText: { color: Colors.primary, fontSize: 10, fontWeight: '700' },
    emptyList: { alignItems: 'center', paddingTop: 60, gap: 10 },
    emptyListText: { color: Colors.textMuted, fontSize: FontSize.md },
});