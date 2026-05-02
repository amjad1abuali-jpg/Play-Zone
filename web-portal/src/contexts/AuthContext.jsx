import { createContext, useContext, useState, useEffect } from 'react';
import { login as apiLogin, register as apiRegister, getProfile } from '../api';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        const stored = localStorage.getItem('user');
        const token = localStorage.getItem('token');
        if (stored && token) {
            try {
                const u = JSON.parse(stored);
                setUser(u);
                // Refresh profile from server to check approval status
                getProfile().then(fresh => {
                    localStorage.setItem('user', JSON.stringify(fresh));
                    setUser(fresh);
                }).catch(() => {
                    // If token expired or server error, logout
                    logout();
                });
            } catch { }
        }
        setLoading(false);
    }, []);
    const login = async (email, password) => {
        const { token, user: u } = await apiLogin(email, password);
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(u));
        setUser(u);
        return u;
    };
    const register = async (data) => {
        const { token, user: u } = await apiRegister(data);
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(u));
        setUser(u);
        return u;
    };
    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
    };

    const refreshProfile = async () => {
        try {
            const fresh = await getProfile();
            localStorage.setItem('user', JSON.stringify(fresh));
            setUser(fresh);
            return fresh;
        } catch (err) {
            console.error('Failed to refresh profile', err);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout, refreshProfile }}>
            {children}
        </AuthContext.Provider>
    );
}
export function useAuth() {
    return useContext(AuthContext);
}