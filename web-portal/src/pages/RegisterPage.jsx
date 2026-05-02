import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import logo from '../assets/logo.png';

const validatePassword = (pw) => /^(?=.*[a-zA-Z])(?=.*[0-9]).{8,}$/.test(pw);

export default function RegisterPage() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: 'owner',
        phone: ''
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!form.email.endsWith('.com')) {
            setError('Please check email validity (must end in .com)');
            return;
        }

        if (form.role === 'owner' && !form.email.toLowerCase().includes('@owner')) {
            setError('Owners must use an @owner email address.');
            return;
        }
        if (form.role === 'admin' && !form.email.toLowerCase().includes('@admin')) {
            setError('Admins must use an @admin email address.');
            return;
        }

        if (!validatePassword(form.password)) {
            setError('Password must have letters + numbers, min 8 chars');
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (!form.phone.trim()) {
            setError('Phone number is required');
            return;
        }

        setLoading(true);
        try {
            const user = await register({
                name: form.name,
                email: form.email,
                password: form.password,
                role: form.role,
                phone: form.phone
            });
            navigate(user.role === 'admin' ? '/admin' : '/owner');
        } catch (err) {
            setError(err.message || 'Registration failed.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card" style={{ maxWidth: '450px' }}>
                <div className="login-logo">
                    <img src={logo} alt="Play Zone Logo" style={{ width: '80px', height: '80px', objectFit: 'contain', borderRadius: '50%', marginBottom: '10px' }} />
                    <h1>Create Account</h1>
                    <p>Join the Play Zone Network</p>
                </div>

                {error && <div className="login-error">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">I am a:</label>
                        <select 
                            name="role" 
                            className="form-input" 
                            value={form.role} 
                            onChange={handleChange}
                        >
                            <option value="owner">Court Owner</option>
                            <option value="admin">System Admin</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Full Name *</label>
                        <input
                            name="name"
                            className="form-input"
                            type="text"
                            value={form.name}
                            onChange={handleChange}
                            placeholder="Your Name"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Email *</label>
                        <input
                            name="reg_email"
                            className="form-input"
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))}
                            placeholder={form.role === 'owner' ? "Example: name@owner.com" : "Example: name@admin.com"}
                            required
                            autoComplete="off"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Phone Number *</label>
                        <input
                            name="reg_phone"
                            className="form-input"
                            type="tel"
                            value={form.phone}
                            onChange={(e) => setForm(prev => ({ ...prev, phone: e.target.value }))}
                            placeholder="+962..."
                            required
                            autoComplete="off"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password *</label>
                        <input
                            name="reg_password"
                            className="form-input"
                            type="password"
                            value={form.password}
                            onChange={(e) => setForm(prev => ({ ...prev, password: e.target.value }))}
                            placeholder="Password"
                            required
                            autoComplete="new-password"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Confirm Password *</label>
                        <input
                            name="reg_confirm_password"
                            className="form-input"
                            type="password"
                            value={form.confirmPassword}
                            onChange={(e) => setForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                            placeholder="Confirm Password"
                            required
                            autoComplete="new-password"
                        />
                    </div>

                    <button className="btn btn-primary w-full btn-lg" type="submit" disabled={loading}>
                        {loading ? 'Creating Account...' : 'Register Now'}
                    </button>
                </form>

                <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '14px', color: '#94a3b8' }}>
                    Already have an account? <Link to="/login" style={{ color: '#22d3ee', fontWeight: '600', textDecoration: 'none' }}>Sign In</Link>
                </div>
            </div>
        </div>
    );
}
