import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import logo from '../assets/logo.png';

const validatePassword = (pw) => /^(?=.*[a-zA-Z])(?=.*[0-9]).{8,}$/.test(pw);

export default function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!email.toLowerCase().includes('@admin') && !email.toLowerCase().includes('@owner')) {
            setError('Please check your role. Email must contain @admin or @owner.');
            return;
        }

        if (!validatePassword(password)) {
            setError('Password must have letters + numbers, min 8 chars');
            return;
        }

        setLoading(true);
        try {
            const user = await login(email, password);
            if (!['owner', 'admin'].includes(user.role)) {
                setError('Check your role. Access restricted to owners and admins.');
                return;
            }
            navigate(user.role === 'admin' ? '/admin' : '/owner');
        } catch (err) {
            setError(err.message || 'Login failed. Check credentials.');
        } finally {
            setLoading(false);
        }
    };
    return (
        <div className="login-page">
            <div className="login-card">
                <div className="login-logo">
                    <img src={logo} alt="Play Zone Logo" style={{ width: '90px', height: '90px', objectFit: 'contain', borderRadius: '50%', marginBottom: '10px' }} />
                    <h1>Play Zone</h1>
                    <p>Owner & Admin Portal</p>
                </div>
                {error && <div className="login-error">{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input
                            id="email-input"
                            className="form-input"
                            type="email"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="Example: name@role.com"
                            required
                            autoComplete="off"
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            id="password-input"
                            className="form-input"
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            required
                            autoComplete="current-password"
                        />
                    </div>
                    <button id="login-btn" className="btn btn-primary w-full btn-lg" type="submit" disabled={loading}>
                        {loading ? <><span className="spinner"></span> Signing in…</> : 'Sign In'}
                    </button>
                </form>

                <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '14px', color: '#94a3b8' }}>
                    Don't have an account? <Link to="/register" style={{ color: '#22d3ee', fontWeight: '600', textDecoration: 'none' }}>Register here</Link>
                </div>

            </div>
        </div>
    );
}