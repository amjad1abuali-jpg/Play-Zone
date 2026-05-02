import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    TextInput, ScrollView, ActivityIndicator, Modal, Image,
    Keyboard, TouchableWithoutFeedback, Dimensions
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getSports, getFacilities, getSearchSuggestions, getAds } from '../api';
import { Colors, Spacing, FontSize, BorderRadius, Shadows } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function AdsBanner({ ads }) {
    const [activeIndex, setActiveIndex] = useState(0);
    const flatListRef = useRef(null);
    const timerRef = useRef(null);

    const startTimer = () => {
        stopTimer();
        timerRef.current = setInterval(() => {
            if (ads && ads.length > 1) {
                const nextIndex = (activeIndex + 1) % ads.length;
                flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
                setActiveIndex(nextIndex);
            }
        }, 3500);
    };

    const stopTimer = () => {
        if (timerRef.current) clearInterval(timerRef.current);
    };

    useEffect(() => {
        startTimer();
        return () => stopTimer();
    }, [activeIndex, ads]);

    if (!ads || ads.length === 0) return null;

    return (
        <View style={styles.adsContainer}>
            <FlatList
                ref={flatListRef}
                data={ads}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={item => item.id}
                snapToInterval={SCREEN_WIDTH}
                decelerationRate="fast"
                onScrollBeginDrag={stopTimer}
                onScrollEndDrag={startTimer}
                onMomentumScrollEnd={(e) => {
                    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                    if (index !== activeIndex) setActiveIndex(index);
                }}
                getItemLayout={(_, index) => ({
                    length: SCREEN_WIDTH,
                    offset: SCREEN_WIDTH * index,
                    index,
                })}
                renderItem={({ item }) => (
                    <View style={{ width: SCREEN_WIDTH, alignItems: 'center' }}>
                        <View style={styles.adItem}>
                            <Image source={{ uri: item.imageUrl }} style={styles.adImage} />
                            <View style={styles.adOverlay}>
                                <Text style={styles.adTitle}>{item.title}</Text>
                            </View>
                        </View>
                    </View>
                )}
            />
            <View style={styles.adDots}>
                {ads.map((_, i) => (
                    <View key={i} style={[styles.adDot, i === activeIndex && styles.adDotActive]} />
                ))}
            </View>
        </View>
    );
}

const GOVERNORATES = ['All', 'Amman', 'Irbid', 'Zarqa', 'Aqaba', 'Jerash', 'Madaba', 'Karak', 'Salt', 'Mafraq', 'Ajloun'];
const AMMAN_AREAS = ['All Areas', 'Jubeiha', 'Abdoun', 'Swefieh', 'Khalda', 'Al-Rabieh', 'Dabouq', 'Tla Al-Ali', 'Marka', 'Jabal Amman', 'Shmeisani'];
const RATING_OPTIONS = [{ label: 'Any', value: 0 }, { label: '3★+', value: 3 }, { label: '4★+', value: 4 }, { label: '4.5★+', value: 4.5 }];
const SPORT_ICONS = {
    football: { lib: 'MCI', name: 'soccer' },
    padel: { lib: 'MCI', name: 'racquetball' },
    tennis: { lib: 'MCI', name: 'tennis' },
    basketball: { lib: 'MCI', name: 'basketball' },
    volleyball: { lib: 'MCI', name: 'volleyball' },
    swimming: { lib: 'MCI', name: 'swim' },
    gym: { lib: 'MCI', name: 'dumbbell' },
    fitness: { lib: 'MCI', name: 'dumbbell' },
    running: { lib: 'MCI', name: 'run' },
    other: { lib: 'Ionicons', name: 'trophy' }
};
function SearchHeader({
    sports, selectedSport, setSelectedSport, search: parentSearch, onSearch,
    governorate, setGovernorate, ammanArea, setAmmanArea,
    activeFilterCount, facilitiesCount, setFilterVisible, resetFilters, doSearch,
    navigation
}) {
    const [localSearch, setLocalSearch] = useState(parentSearch);
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);

    useEffect(() => {
        setLocalSearch(parentSearch);
    }, [parentSearch]);

    const handleTextChange = async (text) => {
        setLocalSearch(text);
        if (text.length >= 2) {
            try {
                const res = await getSearchSuggestions(text);
                setSuggestions(res);
                setShowSuggestions(true);
            } catch {
                setSuggestions([]);
            }
        } else {
            setSuggestions([]);
            setShowSuggestions(false);
        }
    };

    const handleSearchTrigger = () => {
        setShowSuggestions(false);
        onSearch(localSearch);
    };
    return (
        <View style={styles.header}>
            <View style={styles.topRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Image
                        source={require('../../assets/logo.png')}
                        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.surface }}
                        resizeMode="contain"
                    />
                    <Text style={[styles.greeting, { marginLeft: 12 }]}>Play Zone</Text>
                </View>
                <TouchableOpacity style={[styles.locBtn, { borderColor: Colors.primary, backgroundColor: 'rgba(34,211,238,0.1)' }]} onPress={() => navigation.navigate('AllLocations')}>
                    <Ionicons name="location-sharp" size={24} color={Colors.primary} />
                </TouchableOpacity>
            </View>
            <View style={styles.searchRow}>
                <View style={{ flex: 1, position: 'relative', zIndex: 100 }}>
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search facility, sport, or area…"
                        placeholderTextColor={Colors.textMuted}
                        value={localSearch}
                        onChangeText={handleTextChange}
                        onSubmitEditing={handleSearchTrigger}
                        onFocus={() => localSearch.length >= 2 && setShowSuggestions(true)}
                        returnKeyType="search"
                        autoCorrect={false}
                        selectionColor={Colors.primary}
                        cursorColor={Colors.primary}
                    />
                    {showSuggestions && suggestions.length > 0 && (
                        <View style={styles.suggestionsList}>
                            {suggestions.map((s, idx) => (
                                <TouchableOpacity 
                                    key={idx} 
                                    style={styles.suggestionItem}
                                    onPress={() => {
                                        setLocalSearch(s.text);
                                        setShowSuggestions(false);
                                        if (s.type === 'facility') {
                                            navigation.navigate('FacilityDetails', { facility: { id: s.id, name: s.text } });
                                        } else {
                                            onSearch(s.text);
                                        }
                                    }}
                                >
                                    <Ionicons 
                                        name={s.type === 'facility' ? 'business' : s.type === 'location' ? 'location' : 'football'} 
                                        size={16} 
                                        color={Colors.primary} 
                                        style={{ marginRight: 10 }}
                                    />
                                    <Text style={styles.suggestionText} numberOfLines={1}>{s.text}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                </View>
                <TouchableOpacity style={styles.searchBtn} onPress={handleSearchTrigger}>
                    <Ionicons name="search" size={20} color={Colors.textPrimary} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]} onPress={() => setFilterVisible(true)}>
                    <Ionicons name="options" size={20} color={activeFilterCount > 0 ? Colors.primary : Colors.textPrimary} />
                    {activeFilterCount > 0 && (
                        <View style={styles.filterBadge}><Text style={styles.filterBadgeText}>{activeFilterCount}</Text></View>
                    )}
                </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sportsScroll} contentContainerStyle={{ paddingHorizontal: Spacing.md, gap: 8 }}>
                <TouchableOpacity
                    style={[styles.sportChip, !selectedSport && styles.sportChipActive]}
                    onPress={() => {
                        setSelectedSport(null);
                        doSearch(undefined, null); // Clear sport filter
                    }}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Ionicons name="trophy" size={14} color={!selectedSport ? '#0b0f1a' : Colors.textSecondary} style={{ marginRight: 4 }} />
                        <Text style={[styles.sportChipText, !selectedSport && styles.sportChipTextActive]}>All</Text>
                    </View>
                </TouchableOpacity>
                {sports.map(s => (
                    <TouchableOpacity
                        key={s.id}
                        style={[styles.sportChip, selectedSport === s.name && styles.sportChipActive]}
                        onPress={() => {
                            setSelectedSport(s.name);
                            doSearch(undefined, s.name); // Search with new sport
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            {(() => {
                                const icon = SPORT_ICONS[s.name.toLowerCase()] || { lib: 'Ionicons', name: 'trophy' };
                                const IconComp = icon.lib === 'MCI' ? MaterialCommunityIcons : Ionicons;
                                return (
                                    <IconComp
                                        name={icon.name}
                                        size={14}
                                        color={selectedSport === s.name ? '#0b0f1a' : Colors.textSecondary}
                                        style={{ marginRight: 6 }}
                                    />
                                );
                            })()}
                            <Text style={[styles.sportChipText, selectedSport === s.name && styles.sportChipTextActive]}>
                                {s.name}
                            </Text>
                        </View>
                    </TouchableOpacity>
                ))}
            </ScrollView>
            <View style={styles.resultsRow}>
                <Text style={styles.resultsText}>{facilitiesCount} facilities found</Text>
                {activeFilterCount > 0 && (
                    <TouchableOpacity onPress={() => { resetFilters(); doSearch(''); }}>
                        <Text style={{ color: Colors.danger, fontSize: FontSize.xs }}>✕ Clear filters</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}
export default function HomeScreen({ navigation }) {
    const [sports, setSports] = useState([]);
    const [ads, setAds] = useState([]);
    const [selectedSport, setSelectedSport] = useState(null);
    const [search, setSearch] = useState('');
    const [facilities, setFacilities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterVisible, setFilterVisible] = useState(false);
    const [userLocation, setUserLocation] = useState(null); // { lat, lng }
    const [locationDenied, setLocationDenied] = useState(false);
    const haversine = (lat1, lng1, lat2, lng2) => {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
        return +(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
    };
    useEffect(() => {
        (async () => {
            try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status === 'granted') {
                    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                    setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                } else {
                    setLocationDenied(true);
                }
            } catch {
                setLocationDenied(true);
            }
        })();
    }, []);
    const [governorate, setGovernorate] = useState('All');
    const [ammanArea, setAmmanArea] = useState('All Areas');
    const [minRating, setMinRating] = useState(0);
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    useEffect(() => {
        getSports().then(setSports).catch(() => { });
        getAds().then(setAds).catch(() => { });
        doSearch();
    }, []);
    const doSearch = useCallback(async (searchOverride, sportOverride) => {
        setLoading(true);
        try {
            const params = {};
            const finalSearch = searchOverride !== undefined ? searchOverride : search;
            const finalSport = sportOverride !== undefined ? sportOverride : selectedSport;
            if (finalSport) params.sport = finalSport;
            if (finalSearch && finalSearch.trim()) params.search = finalSearch.trim();
            const isClearing = searchOverride === '';
            if (!isClearing && governorate !== 'All') params.city = governorate;
            if (!isClearing && governorate === 'Amman' && ammanArea !== 'All Areas') params.area = ammanArea;
            if (!isClearing && minRating > 0) params.ratingMin = minRating;
            if (!isClearing && minPrice) params.priceMin = minPrice;
            if (!isClearing && maxPrice) params.priceMax = maxPrice;
            const result = await getFacilities(params);
            let list = Array.isArray(result) ? result : result.data || result.facilities || [];
            if (userLocation) {
                list = list.map(f => ({
                    ...f,
                    distanceKm: (f.location?.lat && f.location?.lng)
                        ? haversine(userLocation.lat, userLocation.lng, f.location.lat, f.location.lng)
                        : null
                })).sort((a, b) => {
                    if (a.distanceKm == null && b.distanceKm == null) return 0;
                    if (a.distanceKm == null) return 1;
                    if (b.distanceKm == null) return -1;
                    return a.distanceKm - b.distanceKm;
                });
            }
            setFacilities(list);
        } catch { setFacilities([]); }
        setLoading(false);
    }, [selectedSport, search, governorate, ammanArea, minRating, minPrice, maxPrice]);
    const applyFilters = () => { setFilterVisible(false); doSearch(); };
    const resetFilters = useCallback(() => {
        setGovernorate('All'); setAmmanArea('All Areas'); setMinRating(0); setMinPrice(''); setMaxPrice('');
    }, []);
    const activeFilterCount = [
        governorate !== 'All', ammanArea !== 'All Areas', minRating > 0, !!minPrice, !!maxPrice
    ].filter(Boolean).length;
    return (
        <View style={styles.container}>
            <SearchHeader
                sports={sports}
                selectedSport={selectedSport}
                setSelectedSport={setSelectedSport}
                search={search}
                onSearch={(val) => {
                    setSearch(val);
                    doSearch(val);
                }}
                governorate={governorate}
                setGovernorate={setGovernorate}
                ammanArea={ammanArea}
                setAmmanArea={setAmmanArea}
                activeFilterCount={activeFilterCount}
                facilitiesCount={facilities.length}
                setFilterVisible={setFilterVisible}
                resetFilters={resetFilters}
                doSearch={doSearch}
                navigation={navigation}
            />
            <FlatList
                data={facilities}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                ListHeaderComponent={<AdsBanner ads={ads} />}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.emptyView}>
                            <Text style={{ fontSize: 48 }}>🏟️</Text>
                            <Text style={styles.emptyText}>No facilities found</Text>
                            <Text style={styles.emptySubText}>Try changing your filters</Text>
                        </View>
                    ) : null
                }
                renderItem={({ item: f }) => (
                    <TouchableOpacity style={styles.facilityCard} onPress={() => navigation.navigate('FacilityDetails', { facility: f })}>
                        <View style={styles.cardTop}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.facilityName}>{f.name}</Text>
                                <Text style={styles.facilityArea}>📍 {f.area ? `${f.area}, ` : ''}{f.city}</Text>
                            </View>
                            <View style={styles.ratingBadge}>
                                <Text style={styles.ratingText}>⭐ {f.ratingAvg || '—'}</Text>
                            </View>
                        </View>
                        <View style={styles.sportsRow}>
                            {(f.sportsSupported || []).slice(0, 4).map(s => (
                                <View key={s} style={styles.sportTag}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        {(() => {
                                            const icon = SPORT_ICONS[s.toLowerCase()] || { lib: 'Ionicons', name: 'trophy' };
                                            const IconComp = icon.lib === 'MCI' ? MaterialCommunityIcons : Ionicons;
                                            return (
                                                <IconComp
                                                    name={icon.name}
                                                    size={12}
                                                    color={Colors.primary}
                                                    style={{ marginRight: 4 }}
                                                />
                                            );
                                        })()}
                                        <Text style={styles.sportTagText}>{s}</Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                        <View style={styles.cardBottom}>
                            <Text style={styles.priceText}>From {f.priceFrom || '?'} JD/hr</Text>
                            {f.distanceKm != null && (
                                <View style={styles.distanceBadge}><Text style={styles.distanceBadgeText}>📍 {f.distanceKm} km</Text></View>
                            )}
                            <View style={styles.bookBtn}><Text style={styles.bookBtnText}>Book Now →</Text></View>
                        </View>
                    </TouchableOpacity>
                )}
            />
            {loading && <ActivityIndicator style={styles.loader} color={Colors.primary} size="large" />}
            {/* Advanced Filter Modal */}
            <Modal visible={filterVisible} transparent animationType="slide" onRequestClose={() => setFilterVisible(false)}>
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.filterModal}>
                            <View style={styles.modalHeader}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Ionicons name="options-outline" size={24} color={Colors.primary} style={{ marginRight: 8 }} />
                                    <Text style={styles.modalTitle}>Filters</Text>
                                </View>
                                <TouchableOpacity onPress={() => { Keyboard.dismiss(); setFilterVisible(false); }}>
                                    <Ionicons name="close" size={24} color={Colors.textMuted} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView
                                contentContainerStyle={{ padding: Spacing.md, gap: 20 }}
                                keyboardShouldPersistTaps="handled"
                            >
                                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                                    <View>
                                        {/* Governorate */}
                                        <View style={{ marginBottom: 20 }}>
                                            <Text style={styles.filterLabel}>Governorate</Text>
                                            <View style={styles.chipWrap}>
                                                {GOVERNORATES.map(g => (
                                                    <TouchableOpacity key={g} style={[styles.filterChip, governorate === g && styles.filterChipActive]} onPress={() => { setGovernorate(g); setAmmanArea('All Areas'); }}>
                                                        <Text style={[styles.filterChipText, governorate === g && styles.filterChipTextActive]}>{g}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        </View>
                                        {/* Amman areas */}
                                        {governorate === 'Amman' && (
                                            <View style={{ marginBottom: 20 }}>
                                                <Text style={styles.filterLabel}>Amman Area</Text>
                                                <View style={styles.chipWrap}>
                                                    {AMMAN_AREAS.map(a => (
                                                        <TouchableOpacity key={a} style={[styles.filterChip, ammanArea === a && styles.filterChipActive]} onPress={() => setAmmanArea(a)}>
                                                            <Text style={[styles.filterChipText, ammanArea === a && styles.filterChipTextActive]}>{a}</Text>
                                                        </TouchableOpacity>
                                                    ))}
                                                </View>
                                            </View>
                                        )}
                                        {/* Rating */}
                                        <View style={{ marginBottom: 20 }}>
                                            <Text style={styles.filterLabel}>Minimum Rating</Text>
                                            <View style={styles.ratingRow}>
                                                {RATING_OPTIONS.map(r => (
                                                    <TouchableOpacity key={r.value} style={[styles.ratingBtn, minRating === r.value && styles.ratingBtnActive]} onPress={() => setMinRating(r.value)}>
                                                        <Text style={[styles.ratingBtnText, minRating === r.value && styles.ratingBtnTextActive]}>{r.label}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        </View>
                                        {/* Price range */}
                                        <View style={{ marginBottom: 20 }}>
                                            <Text style={styles.filterLabel}>Price Range (JD/hr)</Text>
                                            <View style={styles.priceRow}>
                                                <TextInput style={[styles.priceInput]} placeholder="Min" placeholderTextColor={Colors.textMuted} keyboardType="numeric" value={minPrice} onChangeText={setMinPrice} />
                                                <Text style={{ color: Colors.textMuted }}>–</Text>
                                                <TextInput style={[styles.priceInput]} placeholder="Max" placeholderTextColor={Colors.textMuted} keyboardType="numeric" value={maxPrice} onChangeText={setMaxPrice} />
                                            </View>
                                        </View>
                                    </View>
                                </TouchableWithoutFeedback>
                            </ScrollView>
                            <View style={styles.filterActions}>
                                <TouchableOpacity style={styles.resetBtn} onPress={resetFilters}><Text style={styles.resetBtnText}>Reset All</Text></TouchableOpacity>
                                <TouchableOpacity style={styles.applyBtn} onPress={() => { Keyboard.dismiss(); applyFilters(); }}><Text style={styles.applyBtnText}>Apply Filters</Text></TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>
        </View>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    listContent: { paddingBottom: 20 },
    header: { backgroundColor: Colors.background },
    adsContainer: { marginVertical: 10, position: 'relative', height: 230 },
    adItem: { width: SCREEN_WIDTH - 32, height: 210, borderRadius: BorderRadius.md, overflow: 'hidden', backgroundColor: Colors.surface },
    adImage: { width: '100%', height: '100%', resizeMode: 'cover' },
    adOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.4)', padding: 8 },
    adTitle: { color: '#fff', fontSize: FontSize.xs, fontWeight: '700' },
    adDots: { flexDirection: 'row', justifyContent: 'center', marginTop: 8, gap: 5 },
    adDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border },
    adDotActive: { backgroundColor: Colors.primary, width: 12 },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md, paddingTop: 50 },
    greeting: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    subGreeting: { fontSize: FontSize.xs, color: Colors.textMuted, marginTop: 2 },
    locBtn: { backgroundColor: 'rgba(34,211,238,0.1)', width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.primary },
    searchRow: { flexDirection: 'row', gap: 8, paddingHorizontal: Spacing.md, marginBottom: 12 },
    searchInput: { width: '100%', height: 50, backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, paddingHorizontal: 12, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border, fontSize: FontSize.md },
    searchBtn: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, width: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
    filterBtn: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, width: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border, position: 'relative' },
    sportsScroll: { marginBottom: 10 },
    sportChip: { backgroundColor: Colors.surface, paddingHorizontal: 14, paddingVertical: 8, borderRadius: BorderRadius.round, borderWidth: 1, borderColor: Colors.border },
    sportChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    sportChipText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
    sportChipTextActive: { color: '#0b0f1a' },
    govChip: { backgroundColor: Colors.surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: BorderRadius.round, borderWidth: 1, borderColor: Colors.border },
    govChipActive: { backgroundColor: 'rgba(34,211,238,0.15)', borderColor: Colors.primary },
    govChipText: { color: Colors.textSecondary, fontSize: FontSize.xs },
    govChipTextActive: { color: Colors.primary, fontWeight: '700' },
    areaChip: { backgroundColor: Colors.surface, paddingHorizontal: 10, paddingVertical: 5, borderRadius: BorderRadius.round, borderWidth: 1, borderColor: Colors.border },
    areaChipActive: { backgroundColor: 'rgba(245,158,11,0.15)', borderColor: Colors.accent },
    areaChipText: { color: Colors.textMuted, fontSize: FontSize.xs },
    areaChipTextActive: { color: Colors.accent, fontWeight: '600' },
    resultsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingBottom: 8 },
    resultsText: { color: Colors.textMuted, fontSize: FontSize.xs },
    facilityCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, marginHorizontal: Spacing.md, marginBottom: 12, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadows.card },
    cardTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
    facilityName: { fontSize: FontSize.md, fontWeight: '700', color: Colors.textPrimary },
    facilityArea: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
    ratingBadge: { backgroundColor: 'rgba(245,158,11,0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: BorderRadius.round },
    ratingText: { color: Colors.accent, fontSize: FontSize.xs, fontWeight: '700' },
    sportsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
    sportTag: { backgroundColor: 'rgba(34,211,238,0.1)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: BorderRadius.round },
    sportTagText: { color: Colors.primary, fontSize: FontSize.xs },
    cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    priceText: { color: Colors.textSecondary, fontSize: FontSize.sm },
    bookBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, paddingHorizontal: 14, paddingVertical: 7 },
    bookBtnText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.xs },
    loader: { position: 'absolute', top: '50%', alignSelf: 'center' },
    emptyView: { alignItems: 'center', paddingTop: 40 },
    emptyText: { color: Colors.textPrimary, fontSize: FontSize.md, fontWeight: '600', marginTop: 12 },
    emptySubText: { color: Colors.textMuted, fontSize: FontSize.sm, marginTop: 4 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    filterModal: { backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
    modalTitle: { fontSize: FontSize.lg, fontWeight: '800', color: Colors.textPrimary },
    filterLabel: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    filterChip: { backgroundColor: Colors.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: BorderRadius.round, borderWidth: 1, borderColor: Colors.border },
    filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    filterChipText: { color: Colors.textSecondary, fontSize: FontSize.sm },
    filterChipTextActive: { color: '#0b0f1a', fontWeight: '700' },
    ratingRow: { flexDirection: 'row', gap: 10 },
    ratingBtn: { flex: 1, backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
    ratingBtnActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
    ratingBtnText: { color: Colors.textSecondary, fontWeight: '600' },
    ratingBtnTextActive: { color: '#0b0f1a', fontWeight: '800' },
    priceRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
    priceInput: { flex: 1, backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 12, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border, textAlign: 'center' },
    filterActions: { flexDirection: 'row', gap: 10, padding: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border },
    resetBtn: { flex: 1, padding: 14, borderRadius: BorderRadius.sm, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' },
    resetBtnText: { color: Colors.textSecondary, fontWeight: '600' },
    applyBtn: { flex: 2, padding: 14, borderRadius: BorderRadius.sm, backgroundColor: Colors.primary, alignItems: 'center' },
    applyBtnText: { color: '#0b0f1a', fontWeight: '800', fontSize: FontSize.md },
    distanceBadge: { backgroundColor: 'rgba(34,211,238,0.1)', borderRadius: BorderRadius.round, paddingHorizontal: 8, paddingVertical: 3 },
    distanceBadgeText: { color: Colors.primary, fontSize: FontSize.xs, fontWeight: '600' },
    locDeniedBanner: { backgroundColor: 'rgba(245,158,11,0.1)', borderBottomWidth: 1, borderBottomColor: Colors.border, padding: 8, paddingHorizontal: Spacing.md },
    locDeniedText: { color: Colors.accent, fontSize: FontSize.xs, textAlign: 'center' },
    locGrantedBanner: { backgroundColor: 'rgba(16,185,129,0.1)', borderBottomWidth: 1, borderBottomColor: Colors.border, padding: 8, paddingHorizontal: Spacing.md },
    locGrantedText: { color: Colors.success, fontSize: FontSize.xs, textAlign: 'center', fontWeight: '600' },
    suggestionsList: {
        position: 'absolute',
        top: 52,
        left: 0,
        right: 0,
        backgroundColor: Colors.card,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
        borderColor: Colors.border,
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        zIndex: 1000,
    },
    suggestionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    suggestionText: {
        color: Colors.textPrimary,
        fontSize: FontSize.sm,
        fontWeight: '500',
    },
});