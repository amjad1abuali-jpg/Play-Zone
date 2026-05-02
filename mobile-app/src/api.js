import AsyncStorage from '@react-native-async-storage/async-storage';
export const BASE_URL = 'http://172.20.10.3:5000/api';

async function request(path, options = {}) {
    const token = await AsyncStorage.getItem('token');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    try {
        const res = await fetch(`${BASE_URL}${path}`, {
            ...options,
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(options.headers || {}),
            },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        return data;
    } finally {
        clearTimeout(timeout);
    }
}
export const register = (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) });
export const login = (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const getProfile = () => request('/auth/me');
export const getSports = () => request('/sports');
export const getFacilities = (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/facilities${q ? '?' + q : ''}`);
};
export const getSearchSuggestions = (query) => request(`/facilities/suggestions?q=${query}`);
export const getFacility = (id) => request(`/facilities/${id}`);
export const getFacilityAvailability = (id, date) => request(`/facilities/${id}/availability?date=${date}`);
export const getCourts = (facilityId) => request(`/facilities/${facilityId}/courts`);
export const getReviews = (facilityId) => request(`/facilities/${facilityId}/reviews`);
export const submitReview = (facilityId, data) =>
    request(`/facilities/${facilityId}/reviews`, { method: 'POST', body: JSON.stringify(data) });
export const createBooking = (data) => request('/bookings', { method: 'POST', body: JSON.stringify(data) });
export const getMyBookings = () => request('/bookings/my');
export const cancelBooking = (id) => request(`/bookings/${id}/cancel`, { method: 'PATCH' });
export const getStores = (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/stores${q ? '?' + q : ''}`);
};
export const getStore = (id) => request(`/stores/${id}`);
export const getTeamPosts = (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/team-posts${q ? '?' + q : ''}`);
};
export const getTeamPost = (id) => request(`/team-posts/${id}`);
export const createTeamPost = (data) => request('/team-posts', { method: 'POST', body: JSON.stringify(data) });
export const updateTeamPost = (id, data) => request(`/team-posts/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const joinTeamPost = (id, paymentId = null) => request(`/team-posts/${id}/join-request`, { method: 'POST', body: JSON.stringify({ paymentId }) });
export const deleteTeamPost = (id) => request(`/team-posts/${id}`, { method: 'DELETE' });
export const getTeamRequests = (id) => request(`/team-posts/${id}/requests`);
export const respondToRequest = (requestId, status) =>
    request(`/team-posts/requests/${requestId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
export const getChatList = () => request('/chats');
export const getConversation = (chatId) => request(`/chats/${chatId}/messages`);
export const getGroupMembers = (chatId) => request(`/chats/${chatId}/members`);
export const createGroupChat = (name, userIds) => request('/chats', { method: 'POST', body: JSON.stringify({ name, userIds, isGroup: true }) });
export const searchUsers = (query) => request(`/auth/search?q=${query}`);
export const sendMessage = (id, text) => request(`/chats/${id}/messages`, { method: 'POST', body: JSON.stringify({ text }) });
export const updateChat = (id, data) => request(`/chats/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteGroup = (id) => request(`/chats/${id}`, { method: 'DELETE' });
export const updateMessage = (chatId, msgId, text) => request(`/chats/${chatId}/messages/${msgId}`, { method: 'PATCH', body: JSON.stringify({ text }) });
export const deleteMessage = (chatId, msgId) => request(`/chats/${chatId}/messages/${msgId}`, { method: 'DELETE' });
export const removeChatMember = (chatId, userId) => request(`/chats/${chatId}/remove-member`, { method: 'PATCH', body: JSON.stringify({ userId }) });
export const blockUser = (targetUserId) => request('/chats/block', { method: 'POST', body: JSON.stringify({ targetUserId }) });
export const getAppConfig = () => request('/admin/config');
export const getAds = () => request('/facilities/ads');
export const getPaymentMethods = () => request('/payments/methods');
export const addPaymentMethod = (data) => request('/payments/methods', { method: 'POST', body: JSON.stringify(data) });
export const deletePaymentMethod = (id) => request(`/payments/methods/${id}`, { method: 'DELETE' });
export const setDefaultPaymentMethod = (id) => request(`/payments/methods/${id}/default`, { method: 'PATCH' });
export const authorizePayment = (data) => request('/payments/authorize', { method: 'POST', body: JSON.stringify(data) });
export const capturePayment = (paymentId) => request('/payments/capture', { method: 'POST', body: JSON.stringify({ paymentId }) });
export const refundPayment = (paymentId, amountJOD) => request('/payments/refund', { method: 'POST', body: JSON.stringify({ paymentId, amountJOD }) });
export const getTeamNotifications = () => request('/team-posts/notifications');
export const markNotificationRead = (id) => request(`/team-posts/notifications/${id}/read`, { method: 'PATCH' });
export const getUserCards = () => request('/payments/methods');
export const addUserCard = (data) => request('/payments/methods', { method: 'POST', body: JSON.stringify(data) });
export const deleteUserCard = (id) => request(`/payments/methods/${id}`, { method: 'DELETE' });
export const setDefaultCard = (id) => request(`/payments/methods/${id}/default`, { method: 'PATCH' });