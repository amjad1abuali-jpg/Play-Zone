import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    TextInput, ActivityIndicator, Alert, Modal, Image,
    KeyboardAvoidingView, Platform, Keyboard
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
    getChatList, getConversation, sendMessage, createGroupChat,
    searchUsers, deleteGroup, getGroupMembers
} from '../api';
import { useAuth } from '../contexts/AuthContext';
import { Colors, Spacing, FontSize, BorderRadius, Shadows } from '../theme';
function ChatHeader({ title, subtitle, onBack, onAction, actionIcon }) {
    return (
        <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {onBack && (
                    <TouchableOpacity onPress={onBack} style={{ marginRight: 12 }}>
                        <Ionicons name="arrow-back" size={24} color={Colors.primary} />
                    </TouchableOpacity>
                )}
                <View>
                    <Text style={styles.headerTitle}>{title}</Text>
                    {subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
                </View>
            </View>
            {onAction && actionIcon && (
                <TouchableOpacity onPress={onAction}>
                    <Ionicons name={actionIcon} size={24} color={Colors.primary} />
                </TouchableOpacity>
            )}
        </View>
    );
}
export function ChatListScreen({ navigation }) {
    const [chats, setChats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showNewGroup, setShowNewGroup] = useState(false);
    const [groupName, setGroupName] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedUsers, setSelectedUsers] = useState([]);
    const { user } = useAuth();
    const loadChats = useCallback(async () => {
        try {
            const list = await getChatList();
            setChats(list);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        loadChats();
        const interval = setInterval(loadChats, 10000); // Poll every 10s
        return () => clearInterval(interval);
    }, [loadChats]);
    const handleSearch = async (txt) => {
        setSearchQuery(txt);
        if (txt.length > 2) {
            const results = await searchUsers(txt);
            setSearchResults(results.filter(u => u.id !== user.id));
        } else {
            setSearchResults([]);
        }
    };
    const toggleUser = (u) => {
        if (selectedUsers.find(su => su.id === u.id)) {
            setSelectedUsers(selectedUsers.filter(su => su.id !== u.id));
        } else {
            setSelectedUsers([...selectedUsers, u]);
        }
    };
    const handleCreateGroup = async () => {
        if (!groupName || selectedUsers.length === 0) return;
        try {
            const group = await createGroupChat(groupName, selectedUsers.map(u => u.id));
            setShowNewGroup(false);
            setGroupName('');
            setSelectedUsers([]);
            navigation.navigate('ChatConversation', { chat: group });
        } catch (e) {
            Alert.alert('Error', e.message);
        }
    };
    if (loading) return <View style={styles.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
    return (
        <View style={styles.container}>
            <ChatHeader
                title="Messages"
                subtitle="Chat with friends and teams"
                onAction={() => setShowNewGroup(true)}
                actionIcon="add-circle-outline"
            />
            <FlatList
                data={chats}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.list}
                ListEmptyComponent={
                    <View style={styles.emptyView}>
                        <Ionicons name="chatbubbles-outline" size={60} color={Colors.border} />
                        <Text style={styles.emptyText}>No messages yet</Text>
                    </View>
                }
                renderItem={({ item }) => (
                    <TouchableOpacity
                        style={styles.chatItem}
                        onPress={() => navigation.navigate('ChatConversation', { chat: item })}
                    >
                        <View style={styles.avatar}>
                            <Ionicons
                                name={item.isGroup ? "people" : "person"}
                                size={24}
                                color={Colors.primary}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                <Text style={styles.chatName}>{item.name}</Text>
                                <Text style={styles.chatTime}>{item.lastMessageTime}</Text>
                            </View>
                            <Text style={styles.lastMsg} numberOfLines={1}>
                                {item.lastMessage || 'Start a conversation...'}
                            </Text>
                        </View>
                    </TouchableOpacity>
                )}
            />
            {/* New Group Modal */}
            <Modal visible={showNewGroup} animationType="slide">
                <View style={styles.modalContainer}>
                    <ChatHeader title="New Group Chat" onBack={() => setShowNewGroup(false)} />
                    <View style={styles.modalBody}>
                        <TextInput
                            style={styles.input}
                            placeholder="Group Name"
                            placeholderTextColor={Colors.textMuted}
                            value={groupName}
                            onChangeText={setGroupName}
                        />
                        <Text style={styles.label}>Selected: {selectedUsers.length}</Text>
                        <View style={styles.chipRow}>
                            {selectedUsers.map(u => (
                                <TouchableOpacity key={u.id} style={styles.chip} onPress={() => toggleUser(u)}>
                                    <Text style={styles.chipText}>{u.name} ✕</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <TextInput
                            style={styles.input}
                            placeholder="Search users..."
                            placeholderTextColor={Colors.textMuted}
                            value={searchQuery}
                            onChangeText={handleSearch}
                        />
                        <FlatList
                            data={searchResults}
                            keyExtractor={item => item.id}
                            renderItem={({ item }) => (
                                <TouchableOpacity style={styles.userResult} onPress={() => toggleUser(item)}>
                                    <Ionicons
                                        name={selectedUsers.find(su => su.id === item.id) ? "checkmark-circle" : "ellipse-outline"}
                                        size={20}
                                        color={Colors.primary}
                                        style={{ marginRight: 10 }}
                                    />
                                    <Text style={styles.userName}>{item.name}</Text>
                                </TouchableOpacity>
                            )}
                        />
                        <TouchableOpacity
                            style={[styles.btn, (!groupName || selectedUsers.length === 0) && { opacity: 0.5 }]}
                            onPress={handleCreateGroup}
                            disabled={!groupName || selectedUsers.length === 0}
                        >
                            <Text style={styles.btnText}>Create Group</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}
export function ChatConversationScreen({ route, navigation }) {
    const { chat } = route.params;
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [showDetails, setShowDetails] = useState(false);
    const [members, setMembers] = useState([]);
    const { user } = useAuth();
    const flatListRef = useRef();
    const loadMessages = useCallback(async () => {
        try {
            const data = await getConversation(chat.id);
            setMessages(data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [chat.id]);
    useEffect(() => {
        loadMessages();
        const interval = setInterval(loadMessages, 5000); // Poll every 5s
        return () => clearInterval(interval);
    }, [loadMessages]);
    const handleSend = async () => {
        if (!text.trim() || sending) return;
        const optimisticMsg = {
            id: `temp-${Date.now()}`,
            senderId: user.id,
            senderName: user.name,
            text: text.trim(),
            createdAt: new Date().toISOString(),
            isOptimistic: true // Special flag for optimistic UI
        };
        const originalMessages = [...messages];
        setMessages(prev => [...prev, optimisticMsg]);
        setText('');
        setSending(true);
        try {
            await sendMessage(chat.id, optimisticMsg.text);
            loadMessages();
        } catch (e) {
            Alert.alert('Send Failed', 'Could not send message. Please try again.');
            setMessages(originalMessages); // Revert on failure
            setText(optimisticMsg.content); // Restore text
        } finally {
            setSending(false);
        }
    };
    const handleShowDetails = async () => {
        if (chat.isGroup) {
            try {
                const list = await getGroupMembers(chat.id);
                setMembers(list);
            } catch (e) { }
        }
        setShowDetails(true);
    };
    const handleDeleteGroup = async () => {
        Alert.alert('Delete Group', 'Are you sure you want to delete this group?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                        await deleteGroup(chat.id);
                        navigation.goBack();
                    } catch (e) { Alert.alert('Error', e.message); }
                }
            }
        ]);
    };
    if (loading) return <View style={styles.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
            <ChatHeader
                title={chat.name}
                subtitle={chat.isGroup ? 'Group Chat' : 'Direct Message'}
                onBack={() => navigation.goBack()}
                onAction={handleShowDetails}
                actionIcon="information-circle-outline"
            />
            <FlatList
                ref={flatListRef}
                data={messages}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.messageList}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
                renderItem={({ item }) => {
                    const isMe = item.senderId === user.id;
                    return (
                        <View style={[styles.messageBubble, isMe ? styles.myMessage : styles.theirMessage, item.isOptimistic && { opacity: 0.7 }]}>
                            {!isMe && <Text style={styles.senderName}>{item.senderName}</Text>}
                            <Text style={[styles.messageText, isMe && { color: '#0b0f1a' }]}>{item.text}</Text>
                            <Text style={styles.messageTime}>
                                {item.isOptimistic ? 'Sending...' : new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </Text>
                        </View>
                    );
                }}
            />
            <View style={styles.inputBar}>
                <TextInput
                    style={styles.chatInput}
                    placeholder="Type a message..."
                    placeholderTextColor={Colors.textMuted}
                    value={text}
                    onChangeText={setText}
                    multiline
                />
                <TouchableOpacity
                    style={[styles.sendBtn, !text.trim() && { opacity: 0.5 }]}
                    onPress={handleSend}
                    disabled={!text.trim() || sending}
                >
                    {sending
                        ? <ActivityIndicator color="#0b0f1a" size="small" />
                        : <Ionicons name="send" size={20} color="#0b0f1a" />
                    }
                </TouchableOpacity>
            </View>
            {/* Chat Details Modal */}
            <Modal visible={showDetails} transparent animationType="fade">
                <View style={styles.overlay}>
                    <View style={styles.detailsModal}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Chat Details</Text>
                            <TouchableOpacity onPress={() => setShowDetails(false)}>
                                <Ionicons name="close" size={24} color={Colors.primary} />
                            </TouchableOpacity>
                        </View>
                        <View style={{ padding: Spacing.md }}>
                            <View style={styles.detailsAvatar}>
                                <Ionicons name={chat.isGroup ? "people" : "person"} size={48} color={Colors.primary} />
                            </View>
                            <Text style={styles.detailsName}>{chat.name}</Text>
                            <Text style={styles.detailsType}>{chat.isGroup ? 'Group' : 'Individual'}</Text>
                            {chat.isGroup && (
                                <View style={{ marginTop: 20 }}>
                                    <Text style={styles.label}>Members</Text>
                                    <FlatList
                                        data={members}
                                        keyExtractor={m => m.id}
                                        renderItem={({ item }) => (
                                            <View style={styles.memberRow}>
                                                <Ionicons name="person-circle-outline" size={24} color={Colors.primary} style={{ marginRight: 10 }} />
                                                <Text style={styles.memberName}>{item.name}</Text>
                                            </View>
                                        )}
                                    />
                                    <TouchableOpacity style={styles.deleteGroupBtn} onPress={handleDeleteGroup}>
                                        <Text style={{ color: Colors.danger, fontWeight: '700' }}>Delete Group</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: {
        backgroundColor: Colors.surface,
        padding: Spacing.lg,
        paddingTop: 50,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    headerTitle: { fontSize: FontSize.lg, fontWeight: '800', color: Colors.textPrimary },
    headerSubtitle: { fontSize: FontSize.xs, color: Colors.textMuted },
    list: { padding: Spacing.md },
    chatItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        backgroundColor: Colors.card,
        borderRadius: BorderRadius.md,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: Colors.border
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(34,211,238,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12
    },
    chatName: { fontSize: FontSize.md, fontWeight: '700', color: Colors.textPrimary },
    chatTime: { fontSize: FontSize.xs, color: Colors.textMuted },
    lastMsg: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 4 },
    emptyView: { alignItems: 'center', marginTop: 100 },
    emptyText: { color: Colors.textMuted, fontSize: FontSize.md, marginTop: 16 },
    modalContainer: { flex: 1, backgroundColor: Colors.background },
    modalBody: { padding: Spacing.md },
    input: {
        backgroundColor: Colors.card,
        borderRadius: BorderRadius.sm,
        padding: 12,
        color: Colors.textPrimary,
        borderWidth: 1,
        borderColor: Colors.border,
        marginBottom: 16
    },
    label: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 },
    chip: { backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: BorderRadius.round },
    chipText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.xs },
    userResult: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
    userName: { color: Colors.textPrimary, fontSize: FontSize.md },
    btn: { backgroundColor: Colors.primary, padding: 16, borderRadius: BorderRadius.sm, alignItems: 'center', marginTop: 20 },
    btnText: { color: '#0b0f1a', fontWeight: '800' },
    messageList: { padding: Spacing.md, gap: 12 },
    messageBubble: { maxWidth: '80%', padding: 12, borderRadius: BorderRadius.md, marginBottom: 4 },
    myMessage: { alignSelf: 'flex-end', backgroundColor: Colors.primary, borderBottomRightRadius: 2 },
    theirMessage: { alignSelf: 'flex-start', backgroundColor: Colors.surface, borderBottomLeftRadius: 2, borderWidth: 1, borderColor: Colors.border },
    senderName: { fontSize: 10, fontWeight: '800', color: Colors.primary, marginBottom: 4, textTransform: 'uppercase' },
    messageText: { fontSize: FontSize.md, color: Colors.textPrimary },
    messageTime: { fontSize: 8, color: 'rgba(0,0,0,0.4)', alignSelf: 'flex-end', marginTop: 4 },
    inputBar: {
        flexDirection: 'row',
        padding: Spacing.md,
        paddingBottom: Platform.OS === 'ios' ? 30 : Spacing.md,
        backgroundColor: Colors.surface,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        alignItems: 'center',
        gap: 10
    },
    chatInput: {
        flex: 1,
        backgroundColor: Colors.background,
        borderRadius: BorderRadius.round,
        paddingHorizontal: 16,
        paddingVertical: 10,
        maxHeight: 100,
        color: Colors.textPrimary,
        borderWidth: 1,
        borderColor: Colors.border
    },
    sendBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: Colors.primary,
        alignItems: 'center',
        justifyContent: 'center'
    },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
    detailsModal: { backgroundColor: Colors.background, borderRadius: BorderRadius.md, ...Shadows.card },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    modalTitle: { fontSize: FontSize.lg, fontWeight: '800', color: Colors.textPrimary },
    detailsAvatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: 'rgba(34,211,238,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
        marginVertical: 20
    },
    detailsName: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center' },
    detailsType: { fontSize: FontSize.sm, color: Colors.textMuted, textAlign: 'center', marginTop: 4 },
    memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
    memberName: { color: Colors.textPrimary, fontSize: FontSize.md },
    deleteGroupBtn: { marginTop: 20, padding: 12, alignItems: 'center', borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)' }
});