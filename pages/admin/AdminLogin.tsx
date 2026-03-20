
import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Icon } from '../../components/Icon';
import { APP_NAME } from '../../services/brand';

const AdminLogin: React.FC = () => {
    const [email, setEmail] = useState('admin@archivane.app');
    const [password, setPassword] = useState('password');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { login, user } = useAuth();

    const from = location.state?.from?.pathname || "/admin/dashboard";

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            await login(email, password);
            // After login, we need to verify the user has admin role.
            // Since the state update might be slightly delayed, we rely on the fact
            // that the protected route will also check the role.
            // However, checking here gives immediate feedback.
            // NOTE: We can't check `user.role` immediately here because `user` state hasn't updated yet.
            // We'll rely on the navigation guard or wait for update.
            navigate(from, { replace: true });
        } catch (err) {
            setError('Invalid credentials.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_left,rgba(184,117,60,0.18),transparent_28%),radial-gradient(circle_at_top_right,rgba(63,130,120,0.16),transparent_24%),var(--bg-app)] px-4 text-[var(--text-main)]">
            <div className="w-full max-w-md space-y-8 rounded-[28px] border border-[var(--border-color)] bg-[var(--bg-panel)]/95 p-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
                <div>
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--atelier-copper)]/30 bg-[var(--atelier-copper)]/10 text-[var(--atelier-copper)]">
                        <Icon name="archivane-mark" className="h-8 w-8" />
                    </div>
                    <h2 className="mt-6 text-center font-[var(--font-display)] text-5xl tracking-tight text-white">{APP_NAME} Admin</h2>
                </div>
                <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
                    <div className="space-y-4 rounded-md shadow-sm">
                        <div>
                            <label htmlFor="email">Email</label>
                            <input
                                id="email"
                                name="email"
                                type="email"
                                required
                                className="mt-1 relative block w-full appearance-none rounded-xl border border-[var(--border-color)] bg-black/20 px-3 py-3 text-white placeholder:text-[var(--text-muted)] focus:z-10 focus:border-[var(--atelier-copper)] focus:outline-none focus:ring-1 focus:ring-[var(--atelier-copper)] sm:text-sm"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                            />
                        </div>
                        <div>
                           <label htmlFor="password">Password</label>
                            <input
                                id="password"
                                name="password"
                                type="password"
                                required
                                className="mt-1 relative block w-full appearance-none rounded-xl border border-[var(--border-color)] bg-black/20 px-3 py-3 text-white placeholder:text-[var(--text-muted)] focus:z-10 focus:border-[var(--atelier-copper)] focus:outline-none focus:ring-1 focus:ring-[var(--atelier-copper)] sm:text-sm"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                            />
                        </div>
                    </div>

                    {error && <p className="text-sm text-[var(--atelier-ember)]">{error}</p>}
                    <p className="text-xs text-[var(--text-muted)] text-center">Demo: use `admin@archivane.app` and `password`.</p>

                    <div>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="group relative flex w-full justify-center rounded-xl border border-transparent bg-[var(--atelier-copper)] py-3 px-4 text-sm font-medium text-white hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[var(--atelier-copper)] focus:ring-offset-2 focus:ring-offset-[var(--bg-panel)] disabled:opacity-40"
                        >
                            {isLoading && <Loader2 className="animate-spin h-5 w-5 mr-3" />}
                            Sign in
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AdminLogin;
