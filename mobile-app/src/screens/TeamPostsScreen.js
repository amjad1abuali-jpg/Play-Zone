import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    ActivityIndicator, Alert, TextInput, Modal, ScrollView
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import {
    getTeamPosts, createTeamPost, joinTeamPost, deleteTeamPost,
    getTeamRequests, respondToRequest, updateTeamPost, getFacilities,
    getPaymentMethods, authorizePayment, capturePayment, getAppConfig
} from '../api';
import CalendarPicker from './CalendarPicker';
import { useAuth } from '../contexts/AuthContext';
import { Colors, Spacing, FontSize, BorderRadius, Shadows } from '../theme';
const SPORTS = ['football', 'padel', 'tennis', 'basketball', 'volleyball'];
const LEVELS = ['beginner', 'intermediate', 'advanced'];
const CITIES = ['Amman', 'Irbid', 'Zarqa', 'Aqaba'];
const TIME_SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'];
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
const emptyForm = {
    sportType: 'football', date: '', time: '18:00', neededPlayers: 5,
    skillLevel: 'intermediate', city: 'Amman', notes: '', teamName: '',
    contributionJOD: '', facilityId: null, facilityName: ''
};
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
export default function TeamPostsScreen({ navigation }) {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [joining, setJoining] = useState(null);
    const [requests, setRequests] = useState([]);
    const [selectedPostId, setSelectedPostId] = useState(null);
    const [editPostId, setEditPostId] = useState(null);
    const [showCalendar, setShowCalendar] = useState(false);
    const [facilities, setFacilities] = useState([]);
    const [facilitiesLoading, setFacilitiesLoading] = useState(true); // true = spinner shows immediately when picker opens
    const [facilitiesError, setFacilitiesError] = useState('');
    const [showFacilityPicker, setShowFacilityPicker] = useState(false);
    const [venueSearch, setVenueSearch] = useState('');
    const [savedCards, setSavedCards] = useState([]);
    const [adminFee, setAdminFee] = useState(0.2);
    const [notificationCount, setNotificationCount] = useState(0);
    const [pendingPerPost, setPendingPerPost] = useState({}); // { postId: pendingCount }
    const { user } = useAuth();
    const set = (k, v) => setForm(p => ({ ...p, [k]: v }));
    useEffect(() => {
        getFacilities()
            .then(d => {
                const list = Array.isArray(d) ? d : (d.data || d.facilities || []);
                setFacilities(list);
            })
            .catch(() => { })
            .finally(() => setFacilitiesLoading(false));
    }, []);
    useFocusEffect(useCallback(() => {
        setLoading(true);
        getTeamPosts().then(all => {
            setPosts(all);
            const myPosts = all.filter(p => p.creatorId === user?.id);
            if (myPosts.length > 0) {
                Promise.all(myPosts.map(p => getTeamRequests(p.id).catch(() => [])))
                    .then(results => {
                        const perPost = {};
                        let total = 0;
                        myPosts.forEach((p, i) => {
                            const count = (results[i] || []).filter(r => r.status === 'pending').length;
                            perPost[p.id] = count;
                            total += count;
                        });
                        setPendingPerPost(perPost);
                        setNotificationCount(total);
                    });
            }
        }).catch(() => { }).finally(() => setLoading(false));
        getPaymentMethods().then(setSavedCards).catch(() => { });
        getAppConfig().then(cfg => setAdminFee(cfg.adminFeeJOD ?? 0.2)).catch(() => { });
    }, [user?.id]));
    const loadFacilities = async () => {
        setFacilitiesLoading(true);
        setFacilitiesError('');
        try {
            const d = await getFacilities();
            const list = Array.isArray(d) ? d : (d.data || d.facilities || []);
            setFacilities(list);
            if (list.length === 0) setFacilitiesError('No venues found. Add venues from the web portal first.');
        } catch (e) {
            setFacilitiesError('Failed to load venues. Check backend connection.');
        }
        setFacilitiesLoading(false);
    };
    const handleCreate = async () => {
        if (!form.date) { Alert.alert('Error', 'Select a date'); return; }
        if (!form.contributionJOD || parseFloat(form.contributionJOD) <= 0) {
            Alert.alert('Required', 'Please enter a contribution amount (JOD) — this is mandatory for join payment.');
            return;
        }
        if (!form.facilityId) {
            Alert.alert('Required', 'Please select a venue — this is mandatory.');
            return;
        }
        const dateTime = `${form.date} ${form.time}`;
        setSaving(true);
        try {
            const payload = {
                ...form,
                dateTime,
                contributionJOD: parseFloat(form.contributionJOD),
            };
            if (editPostId) {
                const updated = await updateTeamPost(editPostId, payload);
                setPosts(prev => prev.map(p => p.id === editPostId ? updated : p));
            } else {
                const post = await createTeamPost(payload);
                setPosts(prev => [post, ...prev]);
            }
            setShowCreate(false);
            setEditPostId(null);
            setForm(emptyForm);
        } catch (e) { Alert.alert('Error', e.message); }
        setSaving(false);
    };
    const handleJoin = async (post) => {
        const contribJOD = post.contributionJOD || 0;
        if (contribJOD > 0) {
            const defaultCard = savedCards.find(c => c.isDefault) || savedCards[0];
            if (!defaultCard) {
                Alert.alert(
                    '💳 Payment Required',
                    `Joining costs ${contribJOD} JOD. Please add a card first.`,
                    [
                        { text: 'Add Card', onPress: () => navigation.navigate('PaymentMethods') },
                        { text: 'Cancel', style: 'cancel' }
                    ]
                );
                return;
            }
            if (defaultCard.balance != null && defaultCard.balance < contribJOD) {
                Alert.alert('❌ Insufficient Balance', `Card balance (${defaultCard.balance} JOD) is less than ${contribJOD} JOD contribution.`);
                return;
            }
            Alert.alert(
                '💳 Pay to Join',
                `Joining this match costs ${contribJOD} JOD. It will be charged to your card ending ••••${defaultCard.last4}.`,
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: `Pay ${contribJOD} JOD`, onPress: async () => {
                            setJoining(post.id);
                            try {
                                const auth = await authorizePayment({
                                    paymentMethodId: defaultCard.id,
                                    amountJOD: contribJOD,
                                });
                                await capturePayment(auth.paymentId);
                                await joinTeamPost(post.id, auth.paymentId);
                                Alert.alert('✅ Requested!', 'Payment successful. Your join request was sent.');
                            } catch (e) { Alert.alert('❌ Payment Failed', e.message); }
                            setJoining(null);
                        }
                    }
                ]
            );
        } else {
            setJoining(post.id);
            try {
                await joinTeamPost(post.id);
                Alert.alert('✅ Requested!', 'Your join request was sent. The creator will review it.');
            } catch (e) { Alert.alert('Error', e.message); }
            setJoining(null);
        }
    };
    const handleEdit = (p) => {
        setEditPostId(p.id);
        const [d, t] = (p.dateTime || ' ').split(' ');
        setForm({
            sportType: p.sportType || 'football',
            skillLevel: p.skillLevel || 'intermediate',
            neededPlayers: p.neededPlayers || 5,
            city: p.city || 'Amman',
            date: d || '',
            time: t || '18:00',
            notes: p.notes || '',
            teamName: p.teamName || '',
            contributionJOD: String(p.contributionJOD || ''),
            facilityId: p.facilityId || null,
            facilityName: p.facilityName || '',
        });
        setShowCreate(true);
    };
    const handleDelete = async (postId) => {
        Alert.alert('Delete Post', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                        await deleteTeamPost(postId);
                        setPosts(prev => prev.filter(p => p.id !== postId));
                    } catch (e) { Alert.alert('Error', e.message); }
                }
            }
        ]);
    };
    const loadRequests = async (postId) => {
        setSelectedPostId(postId);
        try { setRequests(await getTeamRequests(postId)); }
        catch (e) { Alert.alert('Error', e.message); }
    };
    const handleRespond = async (requestId, status) => {
        try {
            await respondToRequest(requestId, status);
            const resolved = requests.find(r => r.id === requestId);
            setRequests(prev => prev.filter(r => r.id !== requestId));
            if (resolved?.postId || selectedPostId) {
                const pid = resolved?.postId || selectedPostId;
                setPendingPerPost(prev => ({
                    ...prev,
                    [pid]: Math.max(0, (prev[pid] || 1) - 1)
                }));
                setNotificationCount(prev => Math.max(0, prev - 1));
            }
            setPosts(await getTeamPosts());
        } catch (e) { Alert.alert('Error', e.message); }
    };
    const levelColor = { beginner: Colors.success, intermediate: Colors.accent, advanced: Colors.danger };
    if (loading) return <View style={styles.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Team Matching</Text>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                    {/* Notification bell — shows pending join requests for my posts */}
                    {notificationCount > 0 && (
                        <View style={styles.notifBell}>
                            <Text style={styles.notifCount}>{notificationCount}</Text>
                        </View>
                    )}
                    <TouchableOpacity style={styles.createBtn} onPress={() => setShowCreate(true)}>
                        <Ionicons name="add" size={20} color="#0b0f1a" style={{ marginRight: 4 }} />
                        <Text style={styles.createBtnText}>Create</Text>
                    </TouchableOpacity>
                </View>
            </View>
            <FlatList
                data={posts}
                keyExtractor={p => p.id}
                contentContainerStyle={styles.list}
                ListEmptyComponent={<View style={styles.empty}><Ionicons name="people-outline" size={60} color={Colors.border} style={{ marginBottom: 16 }} /><Text style={styles.emptyText}>No team posts yet</Text></View>}
                renderItem={({ item: p }) => (
                    <View style={styles.postCard}>
                        <View style={styles.cardTop}>
                            <View style={styles.sportIconCircle}>
                                {(() => {
                                    const icon = SPORT_ICONS[p.sportType?.toLowerCase()] || { lib: 'MCI', name: 'run' };
                                    const IconComp = icon.lib === 'MCI' ? MaterialCommunityIcons : Ionicons;
                                    return (
                                        <IconComp
                                            name={icon.name}
                                            size={24}
                                            color={Colors.primary}
                                        />
                                    );
                                })()}
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.postSport}>{p.teamName || p.sportType} · {p.city}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                    <Ionicons name="calendar-outline" size={14} color={Colors.textSecondary} style={{ marginRight: 4 }} />
                                    <Text style={styles.postDatetime}>{p.dateTime}</Text>
                                </View>
                                <Text style={styles.postCreator}>Posted by: {p.creatorName}</Text>
                                {p.facilityName && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                        <Ionicons name="business-outline" size={14} color={Colors.primary} style={{ marginRight: 4 }} />
                                        <Text style={styles.venueTag}>{p.facilityName}</Text>
                                    </View>
                                )}
                            </View>
                        </View>
                        <View style={styles.postMeta}>
                            <View style={styles.metaBadge}>
                                <Ionicons name="people-outline" size={12} color={Colors.textSecondary} style={{ marginRight: 4 }} />
                                <Text style={styles.metaBadgeText}>Need: {p.neededPlayers}</Text>
                            </View>
                            <View style={[styles.metaBadge, { backgroundColor: (levelColor[p.skillLevel] || Colors.accent) + '20' }]}>
                                <Text style={[styles.metaBadgeText, { color: levelColor[p.skillLevel] || Colors.accent }]}>{p.skillLevel}</Text>
                            </View>
                            {p.contributionJOD > 0 && (
                                <View style={[styles.metaBadge, { backgroundColor: 'rgba(34,211,238,0.12)', borderWidth: 1, borderColor: 'rgba(34,211,238,0.3)', flexDirection: 'row', alignItems: 'center' }]}>
                                    <Ionicons name="card-outline" size={12} color={Colors.primary} style={{ marginRight: 4 }} />
                                    <Text style={[styles.metaBadgeText, { color: Colors.primary }]}>{p.contributionJOD} JOD</Text>
                                </View>
                            )}
                        </View>
                        {p.notes ? <Text style={styles.notes}>{p.notes}</Text> : null}
                        {p.creatorId === user?.id ? (
                            <View style={styles.creatorRow}>
                                <TouchableOpacity style={[styles.manageBtn, { backgroundColor: Colors.surface, position: 'relative' }]} onPress={() => loadRequests(p.id)}>
                                    <Text style={[styles.manageBtnText, { color: Colors.primary }]}>Requests</Text>
                                    {(pendingPerPost[p.id] || 0) > 0 && (
                                        <View style={{ position: 'absolute', top: -6, right: -6, backgroundColor: Colors.danger, borderRadius: 9, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: Colors.background }}>
                                            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{pendingPerPost[p.id]}</Text>
                                        </View>
                                    )}
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.manageBtn, { backgroundColor: Colors.surface }]} onPress={() => handleEdit(p)}>
                                    <Text style={[styles.manageBtnText, { color: Colors.accent }]}>Edit</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.manageBtn, { backgroundColor: 'rgba(239,68,68,0.1)' }]} onPress={() => handleDelete(p.id)}>
                                    <Text style={[styles.manageBtnText, { color: Colors.danger }]}>Delete</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <TouchableOpacity style={styles.joinBtn} onPress={() => handleJoin(p)} disabled={joining === p.id}>
                                {joining === p.id
                                    ? <ActivityIndicator color="#0b0f1a" size="small" />
                                    : <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        {p.contributionJOD > 0 && <Ionicons name="card-outline" size={18} color="#0b0f1a" style={{ marginRight: 8 }} />}
                                        <Text style={styles.joinBtnText}>
                                            {p.contributionJOD > 0 ? `Pay ${p.contributionJOD} JOD & Join` : 'Request to Join'}
                                        </Text>
                                    </View>}
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            />
            {/* ── Requests Modal ──────────────────────────────────────── */}
            <Modal visible={!!selectedPostId} animationType="fade" transparent>
                <View style={styles.overlay}>
                    <View style={styles.requestsModal}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Join Requests</Text>
                            <TouchableOpacity onPress={() => setSelectedPostId(null)}>
                                <Ionicons name="close" size={24} color={Colors.primary} />
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={requests}
                            keyExtractor={r => r.id}
                            ListHeaderComponent={
                                <View style={{ padding: 16 }}>
                                    <Text style={styles.sectionLabel}>Pending Requests</Text>
                                    {requests.filter(r => r.status === 'pending').length === 0 && <Text style={styles.emptyRequests}>No pending requests</Text>}
                                </View>
                            }
                            ListFooterComponent={
                                <View style={{ padding: 16 }}>
                                    <Text style={styles.sectionLabel}>Accepted Players</Text>
                                    {posts.find(p => p.id === selectedPostId)?.acceptedMembers?.map((m, idx) => (
                                        <View key={m.id + idx} style={styles.acceptedMemberItem}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                <Ionicons name="person-outline" size={16} color={Colors.textPrimary} style={{ marginRight: 8 }} />
                                                <Text style={styles.acceptedMemberName}>{m.name}</Text>
                                            </View>
                                            <Text style={styles.acceptedMemberStatus}>Joined</Text>
                                        </View>
                                    )) || <Text style={styles.emptyRequests}>None yet</Text>}
                                </View>
                            }
                            renderItem={({ item: r }) => r.status === 'pending' && (
                                <View style={styles.requestItem}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.requestName}>{r.userName}</Text>
                                        <Text style={styles.requestTime}>
                                            {r.paymentId ? '✅ Paid contribution' : 'No payment'}
                                        </Text>
                                    </View>
                                    <View style={styles.requestActions}>
                                        <TouchableOpacity style={[styles.reqBtn, { backgroundColor: Colors.primary }]} onPress={() => handleRespond(r.id, 'accepted')}>
                                            <Text style={styles.reqBtnText}>Accept</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={[styles.reqBtn, { backgroundColor: 'rgba(239,68,68,0.1)', borderColor: 'rgba(239,68,68,0.2)', borderWidth: 1 }]} onPress={() => handleRespond(r.id, 'rejected')}>
                                            <Text style={[styles.reqBtnText, { color: Colors.danger }]}>Reject</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        />
                    </View>
                </View>
            </Modal>
            {/* ── Create/Edit Post Modal ─────────────────────────────── */}
            <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet">
                <View style={styles.modal}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{editPostId ? 'Edit Post' : 'Create Team Post'}</Text>
                        <TouchableOpacity onPress={() => { setShowCreate(false); setEditPostId(null); setForm(emptyForm); }}>
                            <Ionicons name="close" size={24} color={Colors.primary} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
                        <Text style={styles.label}>Team Name</Text>
                        <TextInput style={styles.input} value={form.teamName} onChangeText={v => set('teamName', v)} placeholder="Enter team name" placeholderTextColor={Colors.textMuted} />
                        <Text style={styles.label}>Sport</Text>
                        <View style={styles.chipRow}>
                            {SPORTS.map(s => (
                                <TouchableOpacity key={s} style={[styles.chip, form.sportType === s && styles.chipActive]} onPress={() => set('sportType', s)}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        {(() => {
                                            const icon = SPORT_ICONS[s.toLowerCase()] || { lib: 'Ionicons', name: 'trophy' };
                                            const IconComp = icon.lib === 'MCI' ? MaterialCommunityIcons : Ionicons;
                                            return (
                                                <IconComp
                                                    name={icon.name}
                                                    size={16}
                                                    color={form.sportType === s ? '#0b0f1a' : Colors.textSecondary}
                                                />
                                            );
                                        })()}
                                        <Text style={[styles.chipText, form.sportType === s && styles.chipTextActive]}>{s}</Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                        {/* Venue (mandatory) - INLINE picker, no nested Modal */}
                        <Text style={styles.label}>Venue / Court <Text style={{ color: Colors.danger }}>*</Text></Text>
                        <TouchableOpacity
                            style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, !form.facilityId && { borderColor: Colors.danger, borderWidth: 1.5 }]}
                            onPress={() => setShowFacilityPicker(v => !v)}
                        >
                            <Text style={{ color: form.facilityId ? Colors.textPrimary : Colors.danger }}>
                                {form.facilityName || '⚠️ Select a venue (required)'}
                            </Text>
                            <Text style={{ color: Colors.primary }}>{showFacilityPicker ? '▲' : '▼'}</Text>
                        </TouchableOpacity>
                        {showFacilityPicker && (
                            <View style={{ backgroundColor: Colors.card, borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: Colors.border, marginBottom: 8, maxHeight: 260 }}>
                                {facilitiesLoading ? (
                                    <View style={{ padding: 20, alignItems: 'center' }}>
                                        <ActivityIndicator color={Colors.primary} />
                                        <Text style={{ color: Colors.textMuted, marginTop: 8 }}>Loading venues…</Text>
                                    </View>
                                ) : facilities.length === 0 ? (
                                    <View style={{ padding: 20, alignItems: 'center' }}>
                                        <Text style={{ color: Colors.textMuted, textAlign: 'center' }}>No venues found.{"\n"}Add venues from the web portal.</Text>
                                        <TouchableOpacity onPress={loadFacilities} style={{ marginTop: 10 }}>
                                            <Text style={{ color: Colors.primary, fontWeight: '700' }}>🔄 Retry</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <View style={{ maxHeight: 300 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.background, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingHorizontal: 10, paddingVertical: 6 }}>
                                            <Ionicons name="search" size={16} color={Colors.textMuted} style={{ marginRight: 6 }} />
                                            <TextInput
                                                style={{ flex: 1, color: Colors.textPrimary, fontSize: FontSize.sm, paddingVertical: 4 }}
                                                placeholder="Search venue name or area…"
                                                placeholderTextColor={Colors.textMuted}
                                                value={venueSearch}
                                                onChangeText={setVenueSearch}
                                                autoCorrect={false}
                                            />
                                            {venueSearch.length > 0 && (
                                                <TouchableOpacity onPress={() => setVenueSearch('')}>
                                                    <Ionicons name="close-circle" size={18} color={Colors.textMuted} style={{ paddingHorizontal: 6 }} />
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                        <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled={true} keyboardShouldPersistTaps="handled">
                                            {facilities
                                                .filter(f => {
                                                    if (!venueSearch) return true;
                                                    const s = venueSearch.toLowerCase();
                                                    const ns = normalizeArabic(s);
                                                    const target = `${f.name} ${f.area || ''} ${f.city}`.toLowerCase();
                                                    const nt = normalizeArabic(target);
                                                    return target.includes(s) || nt.includes(ns);
                                                })
                                                .map(f => (
                                                    <TouchableOpacity
                                                        key={f.id}
                                                        style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: Colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: form.facilityId === f.id ? 'rgba(34,211,238,0.1)' : 'transparent' }}
                                                        onPress={() => { set('facilityId', f.id); set('facilityName', f.name); setShowFacilityPicker(false); }}
                                                    >
                                                        <View>
                                                            <Text style={{ color: Colors.textPrimary, fontWeight: '600' }}>{f.name}</Text>
                                                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                                                <Ionicons name="location-outline" size={12} color={Colors.textMuted} style={{ marginRight: 4 }} />
                                                                <Text style={{ color: Colors.textMuted, fontSize: FontSize.xs }}>{f.area ? `${f.area}, ` : ''}{f.city}</Text>
                                                            </View>
                                                        </View>
                                                        {form.facilityId === f.id && <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />}
                                                    </TouchableOpacity>
                                                ))}
                                        </ScrollView>
                                        {facilities.filter(f => {
                                            if (!venueSearch) return true;
                                            const s = venueSearch.toLowerCase();
                                            const ns = normalizeArabic(s);
                                            const target = `${f.name} ${f.area || ''} ${f.city}`.toLowerCase();
                                            const nt = normalizeArabic(target);
                                            return target.includes(s) || nt.includes(ns);
                                        }).length === 0 && (
                                                <View style={{ padding: 16, alignItems: 'center' }}>
                                                    <Text style={{ color: Colors.textMuted }}>No venues match "{venueSearch}"</Text>
                                                </View>
                                            )}
                                    </View>
                                )}
                            </View>
                        )}
                        {/* Contribution (mandatory) */}
                        <Text style={styles.label}>💳 Contribution Amount (JOD) <Text style={{ color: Colors.danger }}>*</Text></Text>
                        <TextInput
                            style={[styles.input, !form.contributionJOD && { borderColor: Colors.danger }]}
                            value={form.contributionJOD}
                            onChangeText={v => set('contributionJOD', v)}
                            placeholder="e.g. 3.5 (required to join)"
                            placeholderTextColor={Colors.danger}
                            keyboardType="decimal-pad"
                        />
                        <Text style={{ color: Colors.textMuted, fontSize: FontSize.xs, marginBottom: 4 }}>
                            🔒 Joiners must pay this amount via card to enter the match.
                        </Text>
                        <Text style={styles.label}>Date</Text>
                        <TouchableOpacity style={styles.input} onPress={() => setShowCalendar(s => !s)}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Ionicons name="calendar" size={18} color={Colors.primary} style={{ marginRight: 8 }} />
                                <Text style={{ color: form.date ? Colors.textPrimary : Colors.textMuted }}>{form.date || 'Select Date'}</Text>
                            </View>
                        </TouchableOpacity>
                        {showCalendar && (
                            <CalendarPicker
                                selectedDate={form.date}
                                minDate={new Date().toISOString().split('T')[0]}
                                onSelect={(d) => { set('date', d); setShowCalendar(false); }}
                            />
                        )}
                        <Text style={styles.label}>Time</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                {TIME_SLOTS.map(t => (
                                    <TouchableOpacity key={t} style={[styles.chip, form.time === t && styles.chipActive]} onPress={() => set('time', t)}>
                                        <Text style={[styles.chipText, form.time === t && styles.chipTextActive]}>{t}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </ScrollView>
                        <Text style={styles.label}>Players Needed</Text>
                        <View style={styles.chipRow}>
                            {[2, 3, 4, 5, 6, 7, 10].map(n => (
                                <TouchableOpacity key={n} style={[styles.chip, form.neededPlayers === n && styles.chipActive]} onPress={() => set('neededPlayers', n)}>
                                    <Text style={[styles.chipText, form.neededPlayers === n && styles.chipTextActive]}>{n}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={styles.label}>Skill Level</Text>
                        <View style={styles.chipRow}>
                            {LEVELS.map(l => (
                                <TouchableOpacity key={l} style={[styles.chip, form.skillLevel === l && styles.chipActive]} onPress={() => set('skillLevel', l)}>
                                    <Text style={[styles.chipText, form.skillLevel === l && styles.chipTextActive]}>{l}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={styles.label}>City</Text>
                        <View style={styles.chipRow}>
                            {CITIES.map(c => (
                                <TouchableOpacity key={c} style={[styles.chip, form.city === c && styles.chipActive]} onPress={() => set('city', c)}>
                                    <Text style={[styles.chipText, form.city === c && styles.chipTextActive]}>{c}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={styles.label}>Notes (optional)</Text>
                        <TextInput style={[styles.input, { height: 80 }]} multiline value={form.notes} onChangeText={v => set('notes', v)} placeholder="Any extra details…" placeholderTextColor={Colors.textMuted} />
                        <TouchableOpacity style={styles.joinBtn} onPress={handleCreate} disabled={saving}>
                            {saving ? <ActivityIndicator color="#0b0f1a" /> : <Text style={styles.joinBtnText}>{editPostId ? 'Save Changes' : 'Post Match'}</Text>}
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
    header: { backgroundColor: Colors.surface, padding: Spacing.lg, paddingTop: 50, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: Colors.border },
    title: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    createBtn: { backgroundColor: Colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: BorderRadius.sm },
    createBtnText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.sm },
    notifBell: { backgroundColor: Colors.danger, borderRadius: 12, minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
    notifCount: { color: '#fff', fontWeight: '800', fontSize: 12 },
    list: { padding: Spacing.md, gap: 12 },
    empty: { alignItems: 'center', paddingTop: 60 },
    emptyIcon: { fontSize: 48, marginBottom: 12 },
    emptyText: { color: Colors.textMuted, fontSize: FontSize.md },
    postCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadows.card },
    cardTop: { flexDirection: 'row', gap: 12, marginBottom: 10 },
    sportIconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(34,211,238,0.1)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    postSport: { fontWeight: '700', color: Colors.textPrimary, fontSize: FontSize.md },
    postDatetime: { color: Colors.textSecondary, fontSize: FontSize.sm },
    postCreator: { color: Colors.textMuted, fontSize: FontSize.xs },
    venueTag: { color: Colors.primary, fontSize: FontSize.xs, fontWeight: '700', marginTop: 2 },
    postMeta: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
    metaBadge: { backgroundColor: 'rgba(255,255,255,0.06)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: BorderRadius.round },
    metaBadgeText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '500' },
    notes: { color: Colors.textMuted, fontSize: FontSize.sm, marginBottom: 10, fontStyle: 'italic' },
    joinBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, padding: 12, alignItems: 'center', marginTop: 4 },
    joinBtnText: { color: '#0b0f1a', fontWeight: '700' },
    modal: { flex: 1, backgroundColor: Colors.background },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: Colors.border },
    modalTitle: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary },
    modalBody: { padding: Spacing.md, gap: 4 },
    label: { fontSize: FontSize.xs, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 14, marginBottom: 6 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: BorderRadius.round, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border },
    chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    chipText: { color: Colors.textSecondary, fontWeight: '500', fontSize: FontSize.sm },
    chipTextActive: { color: '#0b0f1a', fontWeight: '700' },
    input: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 12, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border, fontSize: FontSize.md },
    creatorRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
    manageBtn: { flex: 1, padding: 10, borderRadius: BorderRadius.sm, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
    manageBtnText: { fontWeight: '700', fontSize: FontSize.sm },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
    requestsModal: { backgroundColor: Colors.background, borderRadius: BorderRadius.md, maxHeight: '80%' },
    requestItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.card, padding: 12, marginHorizontal: 16, marginBottom: 12, borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: Colors.border },
    requestName: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.md },
    requestTime: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
    requestActions: { flexDirection: 'row', gap: 8 },
    reqBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: BorderRadius.xs, minWidth: 70, alignItems: 'center' },
    reqBtnText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.sm },
    sectionLabel: { fontSize: FontSize.xs, fontWeight: '800', color: Colors.primary, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 16 },
    emptyRequests: { color: Colors.textMuted, fontSize: FontSize.sm, fontStyle: 'italic', textAlign: 'center', marginVertical: 10 },
    acceptedMemberItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(34,211,238,0.05)', padding: 12, borderRadius: BorderRadius.sm, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(34,211,238,0.1)' },
    acceptedMemberName: { color: Colors.textPrimary, fontWeight: '600', fontSize: FontSize.md },
    acceptedMemberStatus: { color: Colors.primary, fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
    facilityItem: { backgroundColor: Colors.card, borderRadius: BorderRadius.sm, padding: 14, borderWidth: 1, borderColor: Colors.border, flexDirection: 'row', alignItems: 'center' },
    facilityItemActive: { borderColor: Colors.primary, backgroundColor: 'rgba(34,211,238,0.08)' },
    facilityItemName: { color: Colors.textPrimary, fontWeight: '700', fontSize: FontSize.md },
    facilityItemCity: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
});