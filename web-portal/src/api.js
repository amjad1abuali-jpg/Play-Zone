const BASE_URL = '/api';
function getToken() {
    return localStorage.getItem('token');
}
export async function request(path, options = {}) {
    const token = getToken();
    const res = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {}),
        },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
}
export const login = (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const register = (data) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(data) });
export const getProfile = () => request('/auth/me');
export const getOwnerFacilities = () => request('/facilities/owner/mine');
export const getAllFacilities = (q = '') => request(`/facilities${q ? '?' + q : ''}`);
export const getFacility = (id) => request(`/facilities/${id}`);
export const createFacility = (data) =>
    request('/facilities', { method: 'POST', body: JSON.stringify(data) });
export const updateFacility = (id, data) =>
    request(`/facilities/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteFacility = (id) =>
    request(`/facilities/${id}`, { method: 'DELETE' });
export const getCourts = (facilityId) => request(`/facilities/${facilityId}/courts`);
export const createCourt = (facilityId, data) =>
    request(`/facilities/${facilityId}/courts`, { method: 'POST', body: JSON.stringify(data) });
export const updateCourt = (facilityId, courtId, data) =>
    request(`/facilities/${facilityId}/courts/${courtId}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteCourt = (facilityId, courtId) =>
    request(`/facilities/${facilityId}/courts/${courtId}`, { method: 'DELETE' });
export const getFacilityBookings = (facilityId) => request(`/bookings/facility/${facilityId}`);
export const updateBookingStatus = (id, status) =>
    request(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
export const getAnalytics = (facilityId) => request(`/owner/analytics/${facilityId}`);
export const adminGetOwners = () => request('/admin/owners');
export const adminUpdateOwner = (id, data) =>
    request(`/admin/owners/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminGetRevenue = () => request('/admin/revenue');
export const ownerPayFees = () => request('/owner/pay-fees', { method: 'POST' });
export const ownerPayFeature = (facilityId, amount) => request('/owner/pay-feature', { method: 'POST', body: JSON.stringify({ facilityId, amount }) });
export const ownerSaveCard = (cardData) => request('/owner/card', { method: 'POST', body: JSON.stringify(cardData) });
export const ownerGetFinancialStatements = () => request('/owner/financial-statements');
export const adminGetFacilities = () => request('/admin/facilities');
export const adminUpdateFacility = (id, data) =>
    request(`/admin/facilities/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminGetUsers = () => request('/admin/users');
export const adminUpdateUser = (id, data) =>
    request(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const getSystemSettings = () => request('/admin/system-settings');
export const saveSystemSettings = (data) =>
    request('/admin/system-settings', { method: 'PUT', body: JSON.stringify(data) });
export const getPublicConfig = () => request('/admin/config');
export const adminGetFinancialStatements = () => request('/admin/financial-statements');
export const adminGetAds = () => request('/admin/ads');
export const adminCreateAd = (data) => request('/admin/ads', { method: 'POST', body: JSON.stringify(data) });
export const adminUpdateAd = (id, data) => request(`/admin/ads/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const adminDeleteAd = (id) => request(`/admin/ads/${id}`, { method: 'DELETE' });
export const getSports = () => request('/sports');
export const getStores = () => request('/stores');
export const createStore = (data) =>
    request('/stores', { method: 'POST', body: JSON.stringify(data) });