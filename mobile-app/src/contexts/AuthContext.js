import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { login as apiLogin, register as apiRegister, getProfile } from '../api';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        AsyncStorage.getItem('user').then(u => {
            if (u) try { setUser(JSON.parse(u)); } catch { }
            setLoading(false);
        });
    }, []);
    const login = async (email, password) => {
        const { token, user: u } = await apiLogin(email, password);
        await AsyncStorage.setItem('token', token);
        await AsyncStorage.setItem('user', JSON.stringify(u));
        setUser(u);
        return u;
    };
    const register = async (data) => {
        const { token, user: u } = await apiRegister(data);
        await AsyncStorage.setItem('token', token);
        await AsyncStorage.setItem('user', JSON.stringify(u));
        setUser(u);
        return u;
    };
    const logout = async () => {
        await AsyncStorage.multiRemove(['token', 'user']);
        setUser(null);
    };
    const refreshUser = async () => {
        try {
            const u = await getProfile();
            await AsyncStorage.setItem('user', JSON.stringify(u));
            setUser(u);
            return u;
        } catch (err) {
            console.error('Refresh user error:', err.message || err);
            // Continue with cached user if refresh fails
            return user;
        }
    };
    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
}
export const useAuth = () => useContext(AuthContext);