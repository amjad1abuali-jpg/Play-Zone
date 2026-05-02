import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Linking, ActivityIndicator, ScrollView } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getStores } from '../api';
import { Colors, Spacing, FontSize, BorderRadius, Shadows } from '../theme';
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
    cycling: { lib: 'MCI', name: 'bicycle' },
    boxing: { lib: 'MCI', name: 'boxing-glove' },
    rackets: { lib: 'MCI', name: 'racquetball' },
    balls: { lib: 'MCI', name: 'soccer' },
    accessories: { lib: 'Ionicons', name: 'briefcase' },
    clothes: { lib: 'Ionicons', name: 'shirt' },
    shoes: { lib: 'MCI', name: 'shoe-sneaker' },
    other: { lib: 'Ionicons', name: 'trophy' }
};
export default function ShopsScreen() {
    const [allShops, setAllShops] = useState([]);
    const [filteredShops, setFilteredShops] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedArea, setSelectedArea] = useState('All');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [areas, setAreas] = useState(['All']);
    const [categories, setCategories] = useState(['All']);
    useEffect(() => {
        getStores().then(data => {
            setAllShops(data);
            setFilteredShops(data);
            const uniqueAreas = ['All', ...new Set(data.map(s => s.area).filter(Boolean))];
            const uniqueCats = ['All', ...new Set(data.flatMap(s => s.categories || []).filter(Boolean))];
            setAreas(uniqueAreas);
            setCategories(uniqueCats);
        }).catch(() => { }).finally(() => setLoading(false));
    }, []);
    useEffect(() => {
        let filtered = allShops;
        if (selectedArea !== 'All') {
            filtered = filtered.filter(s => s.area === selectedArea);
        }
        if (selectedCategory !== 'All') {
            filtered = filtered.filter(s => (s.categories || []).includes(selectedCategory));
        }
        setFilteredShops(filtered);
    }, [selectedArea, selectedCategory, allShops]);
    const handleCall = (phone) => {
        Linking.openURL(`tel:${phone}`);
    };
    const handleOpenMap = (url) => {
        if (url) Linking.openURL(url);
    };
    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>;
    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Sports Shops</Text>
                <Text style={styles.subtitle}>Get your gear from local stores</Text>
            </View>
            <View style={styles.filterBar}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                    <Ionicons name="location" size={14} color={Colors.textMuted} style={{ marginRight: 4 }} />
                    <Text style={styles.filterLabel}>Location</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
                    {areas.map(a => (
                        <TouchableOpacity key={a} style={[styles.filterChip, selectedArea === a && styles.filterChipActive]} onPress={() => setSelectedArea(a)}>
                            <Text style={[styles.filterChipText, selectedArea === a && styles.filterChipTextActive]}>{a}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, marginBottom: 6 }}>
                    <Ionicons name="trophy" size={14} color={Colors.textMuted} style={{ marginRight: 4 }} />
                    <Text style={styles.filterLabel}>Category</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
                    {categories.map(c => (
                        <TouchableOpacity
                            key={c}
                            style={[styles.filterChip, selectedCategory === c && styles.filterChipActive, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}
                            onPress={() => setSelectedCategory(c)}
                        >
                            {c !== 'All' && (
                                (() => {
                                    const icon = SPORT_ICONS[c.toLowerCase()] || { lib: 'Ionicons', name: 'cube-outline' };
                                    const IconComp = icon.lib === 'MCI' ? MaterialCommunityIcons : Ionicons;
                                    return (
                                        <IconComp
                                            name={icon.name}
                                            size={14}
                                            color={selectedCategory === c ? '#0b0f1a' : Colors.textSecondary}
                                        />
                                    );
                                })()
                            )}
                            <Text style={[styles.filterChipText, selectedCategory === c && styles.filterChipTextActive]}>
                                {c}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>
            <FlatList
                data={filteredShops}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.list}
                ListEmptyComponent={
                    <View style={styles.emptyView}>
                        <Text style={styles.emptyText}>No shops found matching your filters</Text>
                    </View>
                }
                renderItem={({ item }) => (
                    <View style={styles.shopCard}>
                        <View style={styles.cardHeader}>
                            <Text style={styles.shopName}>{item.name}</Text>
                            <View style={styles.locationBadge}>
                                <Text style={styles.locationText}>{item.area}</Text>
                            </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                            <Ionicons name="location-outline" size={14} color={Colors.textSecondary} style={{ marginRight: 4 }} />
                            <Text style={styles.address}>{item.address} · {item.city}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                            <Ionicons name="time-outline" size={14} color={Colors.textMuted} style={{ marginRight: 4 }} />
                            <Text style={styles.hours}>{item.hours || '10:00 - 22:00'}</Text>
                        </View>
                        <View style={styles.categories}>
                            {(item.categories || []).map(c => (
                                <View key={c} style={styles.categoryTag}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        {(() => {
                                            const icon = SPORT_ICONS[c.toLowerCase()] || { lib: 'Ionicons', name: 'cube-outline' };
                                            const IconComp = icon.lib === 'MCI' ? MaterialCommunityIcons : Ionicons;
                                            return (
                                                <IconComp
                                                    name={icon.name}
                                                    size={12}
                                                    color={Colors.textSecondary}
                                                />
                                            );
                                        })()}
                                        <Text style={styles.categoryTagText}>{c}</Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                        <View style={styles.actionButtons}>
                            <TouchableOpacity style={[styles.btn, styles.callBtn]} onPress={() => handleCall(item.phone)}>
                                <Ionicons name="call" size={18} color="#000" style={{ marginRight: 6 }} />
                                <Text style={styles.btnText}>Call</Text>
                            </TouchableOpacity>
                            {item.locationUrl && (
                                <TouchableOpacity style={[styles.btn, styles.mapBtn]} onPress={() => handleOpenMap(item.locationUrl)}>
                                    <Ionicons name="navigate" size={18} color={Colors.textPrimary} style={{ marginRight: 6 }} />
                                    <Text style={[styles.btnText, { color: Colors.textPrimary }]}>Directions</Text>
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
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: { backgroundColor: Colors.surface, padding: Spacing.lg, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: Colors.border },
    title: { fontSize: FontSize.xl, fontWeight: '900', color: Colors.primary },
    subtitle: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 4 },
    list: { padding: Spacing.md },
    shopCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: 12, borderWidth: 1, borderColor: Colors.border, ...Shadows.card },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    shopName: { fontSize: FontSize.md, fontWeight: '800', color: Colors.textPrimary, flex: 1 },
    locationBadge: { backgroundColor: 'rgba(34,211,238,0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: BorderRadius.round },
    locationText: { color: Colors.primary, fontSize: FontSize.xs, fontWeight: '700' },
    address: { color: Colors.textSecondary, fontSize: FontSize.sm, marginBottom: 4 },
    hours: { color: Colors.textMuted, fontSize: FontSize.xs, marginBottom: 10 },
    categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 },
    categoryTag: { backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: Colors.border },
    categoryTagText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
    actionButtons: { flexDirection: 'row', gap: 10 },
    btn: { flex: 1, borderRadius: BorderRadius.sm, padding: 12, alignItems: 'center', justifyContent: 'center' },
    btnText: { color: '#000', fontWeight: '800', fontSize: FontSize.sm },
    callBtn: { backgroundColor: Colors.primary },
    mapBtn: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: Colors.border },
    filterBar: { padding: Spacing.md, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
    filterLabel: { color: Colors.textMuted, fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6, letterSpacing: 0.5 },
    filterScroll: { gap: 8, paddingBottom: 4 },
    filterChip: { backgroundColor: Colors.background, paddingHorizontal: 12, paddingVertical: 6, borderRadius: BorderRadius.round, borderWidth: 1, borderColor: Colors.border },
    filterChipActive: { backgroundColor: 'rgba(34,211,238,0.15)', borderColor: Colors.primary },
    filterChipText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
    filterChipTextActive: { color: Colors.primary, fontWeight: '700' },
    emptyView: { alignItems: 'center', marginTop: 40 },
    emptyText: { color: Colors.textMuted, fontSize: FontSize.sm },
});