import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Image,
    Keyboard, TouchableWithoutFeedback
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { Colors, Spacing, FontSize, BorderRadius } from '../theme';
const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.com$/.test(email.trim().toLowerCase());
const validatePassword = (pw) => /^(?=.*[a-zA-Z])(?=.*[0-9]).{8,}$/.test(pw);
export default function LoginScreen({ navigation }) {
    const { login, register } = useAuth();
    const [mode, setMode] = useState('login');
    const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', phone: '', city: 'Amman' });
    const [loading, setLoading] = useState(false);
    const [touched, setTouched] = useState({});
    const set = (key, val) => setForm(p => ({ ...p, [key]: val }));
    const touch = (key) => setTouched(p => ({ ...p, [key]: true }));
    const emailError = touched.email && !validateEmail(form.email) ? 'Please check email validity (must end in .com)' : null;
    const passwordError = touched.password && mode === 'register' && !validatePassword(form.password)
        ? 'Password must have letters + numbers, min 8 chars' : null;
    const confirmPasswordError = touched.confirmPassword && mode === 'register' && form.confirmPassword !== form.password
        ? 'Passwords do not match' : null;
    const nameError = touched.name && mode === 'register' && !form.name.trim() ? 'Name is required' : null;
    const phoneError = touched.phone && mode === 'register' && !form.phone.trim() ? 'Phone is required' : null;

    const isRegisterValid = validateEmail(form.email) &&
        validatePassword(form.password) &&
        !!form.name.trim() &&
        !!form.phone.trim() &&
        form.password === form.confirmPassword;

    const isSubmitDisabled = loading || (mode === 'register' && !isRegisterValid);
    const handleSubmit = async () => {
        if (mode === 'register') setTouched({ email: true, password: true, name: true, phone: true, confirmPassword: true });
        else setTouched({ email: true, password: true });
        if (!form.email || !form.password) { Alert.alert('Error', 'Email and password required'); return; }
        setLoading(true);
        try {
            if (mode === 'login') {
                await login(form.email, form.password);
            } else {
                if (!form.name || !form.phone) { Alert.alert('Error', 'Name and Phone are required'); setLoading(false); return; }
                if (form.password !== form.confirmPassword) { Alert.alert('Error', 'Passwords do not match'); setLoading(false); return; }
                await register({ name: form.name, email: form.email, password: form.password, phone: form.phone, city: form.city, role: 'player' });
            }
        } catch (err) {
            Alert.alert('Error', err.message);
        } finally {
            setLoading(false);
        }
    };
    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View>
                        <View style={styles.logoArea}>
                            <Image source={require('../../assets/logo.png')} style={{ width: 110, height: 110, resizeMode: 'contain', borderRadius: 55, marginBottom: 10 }} />
                            <Text style={styles.logoTitle}>Play Zone</Text>
                            <Text style={styles.logoSub}>Book sports courts across Jordan</Text>
                        </View>
                        <View style={styles.card}>
                            <View style={styles.tabRow}>
                                <TouchableOpacity style={[styles.tab, mode === 'login' && styles.tabActive]} onPress={() => setMode('login')}>
                                    <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>Sign In</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.tab, mode === 'register' && styles.tabActive]} onPress={() => setMode('register')}>
                                    <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>Register</Text>
                                </TouchableOpacity>
                            </View>
                            {mode === 'register' && (
                                <>
                                    <TextInput
                                        style={[styles.input, nameError && styles.inputError]}
                                        placeholder="Name *"
                                        placeholderTextColor={Colors.textMuted}
                                        value={form.name}
                                        onChangeText={v => set('name', v)}
                                        onBlur={() => touch('name')}
                                    />
                                    {nameError && <Text style={styles.errText}>⚠ {nameError}</Text>}
                                </>
                            )}
                            <TextInput
                                style={[styles.input, emailError && styles.inputError]}
                                placeholder={mode === 'register' ? "Email *" : "Email"}
                                placeholderTextColor={Colors.textMuted}
                                value={form.email}
                                onChangeText={v => set('email', v)}
                                onBlur={() => touch('email')}
                                keyboardType="email-address"
                                autoCapitalize="none"
                            />
                            {emailError && <Text style={styles.errText}>⚠ {emailError}</Text>}
                            <TextInput
                                style={[styles.input, passwordError && styles.inputError]}
                                placeholder={mode === 'register' ? 'Password * (letters + numbers, min 8)' : 'Password'}
                                placeholderTextColor={Colors.textMuted}
                                value={form.password}
                                onChangeText={v => set('password', v)}
                                onBlur={() => touch('password')}
                                secureTextEntry
                            />
                            {passwordError && <Text style={styles.errText}>⚠ {passwordError}</Text>}

                            {mode === 'register' && (
                                <>
                                    <TextInput
                                        style={[styles.input, confirmPasswordError && styles.inputError]}
                                        placeholder="Confirm Password *"
                                        placeholderTextColor={Colors.textMuted}
                                        value={form.confirmPassword}
                                        onChangeText={v => set('confirmPassword', v)}
                                        onBlur={() => touch('confirmPassword')}
                                        secureTextEntry
                                    />
                                    {confirmPasswordError && <Text style={styles.errText}>⚠ {confirmPasswordError}</Text>}
                                </>
                            )}

                            {mode === 'register' && (
                                <>
                                    <TextInput
                                        style={[styles.input, phoneError && styles.inputError]}
                                        placeholder="Phone *"
                                        placeholderTextColor={Colors.textMuted}
                                        value={form.phone}
                                        onChangeText={v => set('phone', v)}
                                        onBlur={() => touch('phone')}
                                        keyboardType="phone-pad"
                                    />
                                    {phoneError && <Text style={styles.errText}>⚠ {phoneError}</Text>}
                                </>
                            )}
                            <TouchableOpacity
                                style={[styles.btn, isSubmitDisabled && styles.btnDisabled]}
                                onPress={handleSubmit}
                                disabled={isSubmitDisabled}
                            >
                                {loading
                                    ? <ActivityIndicator color="#0b0f1a" />
                                    : <Text style={styles.btnText}>{mode === 'login' ? 'Sign In' : 'Create Account'}</Text>}
                            </TouchableOpacity>

                        </View>
                    </View>
                </TouchableWithoutFeedback>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
    logoArea: { alignItems: 'center', marginBottom: Spacing.xl },
    logoTitle: { fontSize: FontSize.xxl, fontWeight: '800', color: Colors.primary, marginBottom: 4 },
    logoSub: { fontSize: FontSize.sm, color: Colors.textSecondary },
    card: { backgroundColor: Colors.card, borderRadius: BorderRadius.lg, padding: Spacing.lg, borderWidth: 1, borderColor: Colors.border },
    tabRow: { flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: 4, marginBottom: Spacing.md },
    tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 6 },
    tabActive: { backgroundColor: Colors.card },
    tabText: { color: Colors.textSecondary, fontWeight: '500' },
    tabTextActive: { color: Colors.primary },
    input: { backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: 14, color: Colors.textPrimary, marginBottom: 4, borderWidth: 1, borderColor: Colors.border, fontSize: FontSize.md },
    inputError: { borderColor: Colors.danger, marginBottom: 2 },
    errText: { color: Colors.danger, fontSize: FontSize.xs, marginBottom: 8, marginLeft: 4 },
    btn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.sm, padding: 15, alignItems: 'center', marginTop: 8 },
    btnDisabled: { opacity: 0.5 },
    btnText: { color: '#0b0f1a', fontWeight: '700', fontSize: FontSize.md },

});