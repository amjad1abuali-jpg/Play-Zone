import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, Image, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../contexts/AuthContext';
import { getPaymentMethods } from '../api';
import { Colors, Spacing, FontSize, BorderRadius } from '../theme';
const photoKey = (uid) => `@zone_play_photo_${uid}`;
export default function ProfileScreen({ navigation }) {
    const [refreshing, setRefreshing] = useState(false);
    const [photoUri, setPhotoUri] = useState(null);
    const [savedCards, setSavedCards] = useState([]);
    const [loadingCards, setLoadingCards] = useState(false);
    const { user, logout, refreshUser } = useAuth();
    useFocusEffect(
        useCallback(() => {
            refreshUser();
        }, [])
    );
    const onRefresh = async () => {
        setRefreshing(true);
        await refreshUser();
        setRefreshing(false);
    };
    React.useEffect(() => {
        if (user?.id) {
            AsyncStorage.getItem(photoKey(user.id)).then(uri => { if (uri) setPhotoUri(uri); });
            setLoadingCards(true);
            getPaymentMethods().then(setSavedCards).catch(() => { }).finally(() => setLoadingCards(false));
        } else {
            setPhotoUri(null);
            setSavedCards([]);
        }
    }, [user?.id]);
    const handleChoosePhoto = () => {
        Alert.alert('Profile Photo', 'Choose an option', [
            { text: 'Camera', onPress: openCamera },
            { text: 'Photo Library', onPress: openGallery },
            { text: 'Cancel', style: 'cancel' },
        ]);
    };
    const openCamera = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permission required', 'Camera access is needed to take a photo.'); return; }
        const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.7 });
        if (!result.canceled && result.assets?.[0]?.uri) {
            const uri = result.assets[0].uri;
            setPhotoUri(uri);
            if (user?.id) await AsyncStorage.setItem(photoKey(user.id), uri);
        }
    };
    const openGallery = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permission required', 'Photo library access is needed.'); return; }
        const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.7 });
        if (!result.canceled && result.assets?.[0]?.uri) {
            const uri = result.assets[0].uri;
            setPhotoUri(uri);
            if (user?.id) await AsyncStorage.setItem(photoKey(user.id), uri);
        }
    };
    const handleLogout = () => {
        Alert.alert('Sign Out', 'Are you sure?', [
            { text: 'Cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: logout },
        ]);
    };
    const menuItems = [
        { icon: '📅', label: 'My Bookings', screen: 'MyBookings' },
        { icon: '⚽', label: 'Team Posts', screen: 'Teams' },
        { icon: '💬', label: 'My Chats', screen: 'ChatsList' },
        { icon: '💳', label: 'Payment Cards', screen: 'PaymentMethods' },
    ];
    return (
        <ScrollView
            style={styles.container}
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        >
            <View style={styles.profileHeader}>
                {/* Wallet Balance Card */}
                <View style={styles.walletCard}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.walletLabel}>Virtual Wallet</Text>
                        <Text style={styles.walletBalance}>{user?.walletBalance || 0} <Text style={{ fontSize: 16 }}>JOD</Text></Text>
                    </View>
                    <View style={styles.walletIconBg}>
                        <Text style={{ fontSize: 24 }}>💰</Text>
                    </View>
                </View>
                <TouchableOpacity style={styles.avatarWrapper} onPress={handleChoosePhoto}>
                    {photoUri ? (
                        <Image source={{ uri: photoUri }} style={styles.avatarImage} />
                    ) : (
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() || '?'}</Text>
                        </View>
                    )}
                    <View style={styles.editBadge}>
                        <Text style={{ fontSize: 14 }}>📷</Text>
                    </View>
                </TouchableOpacity>
                <Text style={styles.name}>{user?.name}</Text>
                <Text style={styles.email}>{user?.email}</Text>
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>🏃 Player</Text>
                </View>
                {user?.city && <Text style={styles.city}>📍 {user.city}</Text>}
            </View>
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Navigation</Text>
                {menuItems.map(item => (
                    <TouchableOpacity key={item.label} style={styles.menuItem} onPress={() => navigation.navigate(item.screen)}>
                        <Text style={styles.menuIcon}>{item.icon}</Text>
                        <Text style={styles.menuLabel}>{item.label}</Text>
                        <Text style={styles.menuArrow}>›</Text>
                    </TouchableOpacity>
                ))}
            </View>
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Account</Text>
                <View style={styles.infoCard}>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Name</Text>
                        <Text style={styles.infoValue}>{user?.name}</Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Email</Text>
                        <Text style={styles.infoValue}>{user?.email}</Text>
                    </View>
                    {user?.phone && (
                        <View style={styles.infoRow}>
                            <Text style={styles.infoLabel}>Phone</Text>
                            <Text style={styles.infoValue}>{user.phone}</Text>
                        </View>
                    )}
                    <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                        <Text style={styles.infoLabel}>Member since</Text>
                        <Text style={styles.infoValue}>{user?.createdAt?.slice(0, 10) || '—'}</Text>
                    </View>
                </View>
            </View>
            {/* Payment Cards section */}
            <View style={styles.section}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <Text style={styles.sectionTitle}>Payment Cards</Text>
                    <TouchableOpacity onPress={() => navigation.navigate('PaymentMethods')}>
                        <Text style={{ color: Colors.primary, fontSize: FontSize.xs, fontWeight: '700' }}>Manage →</Text>
                    </TouchableOpacity>
                </View>
                {savedCards.length === 0 ? (
                    <TouchableOpacity style={styles.addCardPrompt} onPress={() => navigation.navigate('PaymentMethods')}>
                        <Text style={{ fontSize: 24 }}>💳</Text>
                        <Text style={styles.addCardPromptText}>Add a card to pay for bookings and team matches</Text>
                    </TouchableOpacity>
                ) : (
                    savedCards.map(c => (
                        <View key={c.id} style={[styles.cardRow, c.isDefault && styles.cardRowDefault]}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.cardNum}>💳 ••••{c.last4}  {c.brand}  {c.isDefault ? '⭐ Default' : ''}</Text>
                                <Text style={styles.cardExpiry}>Exp {String(c.expMonth).padStart(2, '0')}/{c.expYear}</Text>
                            </View>
                            {c.balance != null && (
                                <View style={styles.balanceBadge}>
                                    <Text style={styles.balanceText}>{c.balance} JOD</Text>
                                </View>
                            )}
                        </View>
                    ))
                )}
            </View>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <Text style={styles.logoutText}>🚪 Sign Out</Text>
            </TouchableOpacity>
        </ScrollView>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    content: { paddingBottom: 40 },
    profileHeader: { backgroundColor: Colors.surface, alignItems: 'center', padding: Spacing.xl, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: Colors.border },
    avatarWrapper: { position: 'relative', marginBottom: 12 },
    avatarImage: { width: 90, height: 90, borderRadius: 45, borderWidth: 2, borderColor: Colors.primary },
    avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(34,211,238,0.15)', borderWidth: 2, borderColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontSize: 36, fontWeight: '800', color: Colors.primary },
    editBadge: { position: 'absolute', bottom: 0, right: -4, backgroundColor: Colors.surface, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
    name: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    email: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: 4 },
    badge: { backgroundColor: 'rgba(34,211,238,0.12)', paddingHorizontal: 16, paddingVertical: 6, borderRadius: BorderRadius.round, marginTop: 10, borderWidth: 1, borderColor: 'rgba(34,211,238,0.2)' },
    badgeText: { color: Colors.primary, fontWeight: '600', fontSize: FontSize.sm },
    city: { color: Colors.textMuted, fontSize: FontSize.sm, marginTop: 6 },
    section: { padding: Spacing.md },
    sectionTitle: { fontSize: FontSize.xs, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 },
    menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 14, marginBottom: 6, borderWidth: 1, borderColor: Colors.border },
    menuIcon: { fontSize: 20, marginRight: 12 },
    menuLabel: { flex: 1, color: Colors.textPrimary, fontWeight: '500', fontSize: FontSize.md },
    menuArrow: { color: Colors.textMuted, fontSize: FontSize.xl },
    infoCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border },
    infoRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
    infoLabel: { color: Colors.textSecondary, fontSize: FontSize.sm },
    infoValue: { color: Colors.textPrimary, fontWeight: '500', fontSize: FontSize.sm },
    logoutBtn: { margin: Spacing.md, backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: BorderRadius.sm, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)' },
    logoutText: { color: Colors.danger, fontWeight: '700', fontSize: FontSize.md },
    addCardPrompt: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: Spacing.md, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: Colors.border, borderStyle: 'dashed' },
    addCardPromptText: { color: Colors.textSecondary, fontSize: FontSize.xs, textAlign: 'center' },
    cardRow: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
    cardRowDefault: { borderColor: Colors.primary, backgroundColor: 'rgba(34,211,238,0.06)' },
    cardNum: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.sm },
    cardExpiry: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
    balanceBadge: { backgroundColor: 'rgba(16,185,129,0.15)', borderRadius: BorderRadius.round, paddingHorizontal: 10, paddingVertical: 4 },
    balanceText: { color: Colors.success, fontWeight: '800', fontSize: FontSize.sm },
    walletCard: {
        backgroundColor: Colors.card,
        width: '100%',
        borderRadius: BorderRadius.md,
        padding: 16,
        marginBottom: 24,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.border,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    walletLabel: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
    walletBalance: { color: Colors.primary, fontSize: 32, fontWeight: '800' },
    walletIconBg: { backgroundColor: 'rgba(34,211,238,0.1)', width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});