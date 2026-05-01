import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { Lock, ArrowRight, ShieldCheck, User, Wifi, WifiOff, Sun, Moon } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import BackgroundParticles from '../components/BackgroundParticles';

const Login = () => {
    const { language, isConnected, isDark, toggleTheme } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;
    const navigate = useNavigate();

    // 🔒 2026 Security Guard: Redirect if already logged in
    React.useEffect(() => {
        const token = localStorage.getItem('sahara_token');
        if (token) navigate('/farms', { replace: true });
    }, [navigate]);

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [show2FA, setShow2FA] = useState(false);
    const [twoFactorCode, setTwoFactorCode] = useState('');

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        console.log('📡 [Frontend] Sending login request for:', username);
        try {
            // Note: The rate limiter is typically a backend concern. This comment is a reminder for backend debugging.
            // app.use('/api/login', loginLimiter); // Temporarily disabled for debugging on the server.
            const res = await api.post('/api/login', { username, password });
            console.log('✅ [Frontend] Login response:', res.data);
            if (res.data.require2FA) {
                setShow2FA(true);
            } else if (res.data.success) {
                localStorage.setItem('sahara_token', res.data.token);
                localStorage.setItem('sahara_user', JSON.stringify(res.data.user));
                navigate(res.data.user.role === 'viewer' ? '/farms' : '/');
            }
        } catch (err) {
            console.error('❌ [Frontend] Login error:', err.response?.data || err.message);
            setError(err.response?.data?.error || t('اسم المستخدم أو كلمة المرور غير صحيحة', 'Invalid username or password'));
        } finally {
            setLoading(false);
        }
    };

    const handleVerify2FA = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const res = await api.post('/api/verify-2fa', { username, code: twoFactorCode });
            if (res.data.success) {
                localStorage.setItem('sahara_token', res.data.token);
                localStorage.setItem('sahara_user', JSON.stringify(res.data.user));
                navigate(res.data.user.role === 'viewer' ? '/farms' : '/');
            }
        } catch (err) {
            setError(err.response?.data?.error || t('كود التحقق غير صحيح', 'Invalid verification code'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#f8fafc] dark:bg-[#0a1128] relative overflow-hidden">
            {/* Rich Blue Gradient Background */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-100 via-[#f8fafc] to-indigo-100 dark:from-blue-900 dark:via-[#0a1128] dark:to-indigo-950"></div>

            {/* Decorative Nebula Effect */}
            <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-blue-600/20 blur-[120px] rounded-full animate-pulse"></div>
            <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-indigo-600/20 blur-[120px] rounded-full animate-pulse delay-1000"></div>

            <BackgroundParticles />

            {/* Theme Toggle Button */}
            <button
                onClick={toggleTheme}
                className="absolute top-6 right-6 lg:top-8 lg:right-8 z-50 w-12 h-12 bg-white/50 dark:bg-black/20 backdrop-blur-xl rounded-full flex items-center justify-center shadow-lg border border-black/10 dark:border-white/10 hover:scale-110 active:scale-95 transition-all text-amber-500 dark:text-yellow-400"
            >
                {isDark ? <Sun size={24} /> : <Moon size={24} />}
            </button>

            <div className="relative z-10 w-full max-w-5xl mx-4">
                <div className="bg-white/80 dark:bg-white/10 backdrop-blur-3xl border border-black/10 dark:border-white/20 rounded-[35px] shadow-[0_32px_64px_rgba(0,0,0,0.1)] dark:shadow-[0_32px_64px_rgba(0,0,0,0.5)] overflow-hidden animate-in fade-in zoom-in duration-700 flex flex-col md:flex-row min-h-[580px]">

                    {/* Left Side: Immersive Company Image */}
                    <div className={`relative w-full md:w-[45%] h-64 md:h-auto overflow-hidden border-b md:border-b-0 ${language === 'ar' ? 'md:order-last md:border-l' : 'md:border-r'} border-white/10`}>
                        <img
                            src="/saharaaaa.jpg"
                            className="absolute inset-0 w-full h-full object-cover opacity-60 hover:scale-110 transition-transform duration-[10s] ease-linear"
                            alt="Sahara Company Exterior"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-[#0a1128] via-transparent to-transparent opacity-60"></div>
                        <div className="absolute inset-0 bg-blue-900/20 mix-blend-overlay"></div>

                        {/* Overlay Content on Image */}
                        <div className="absolute bottom-6 left-6 right-6 z-20">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="text-blue-500 dark:text-blue-400" size={18} />
                                <span className="text-[10px] font-black text-white tracking-widest uppercase">{t('بيئة آمنة', 'Secure Environment')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Right Side: Login Form */}
                    <div className="flex-1 pt-12 pb-10 px-10 flex flex-col justify-start">
                        <div className="text-center mb-0">
                            <div className="relative mx-auto mb-2 w-64 h-64 flex items-center justify-center transition-all duration-500 hover:scale-105">
                                <div className="absolute inset-x-0 inset-y-0 m-auto w-52 h-52 bg-blue-500/10 blur-3xl rounded-full"></div>
                                <img
                                    src="/flogo.svg"
                                    className="w-full h-full object-contain relative z-10 dark:brightness-0 dark:invert transition-all duration-300"
                                    alt="Logo"
                                />
                                {/* Precisely centered status indicator */}
                                <div className="absolute top-[47%] left-[10.8%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center z-20">
                                    <div className={`absolute w-6 h-6 rounded-full animate-ping opacity-30 ${isConnected ? 'bg-emerald-400' : 'bg-rose-400'}`}></div>
                                    <div className={`relative w-2 h-2 rounded-full border border-white/40 shadow-2xl ${isConnected ? 'bg-emerald-400 shadow-emerald-400/50' : 'bg-rose-400 shadow-rose-400/50'}`}></div>
                                </div>
                            </div>
                        </div>

                        {!show2FA ? (
                            <form onSubmit={handleLogin} className="space-y-4 max-w-md mx-auto w-full">
                                <div className="space-y-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-blue-200/40 uppercase tracking-[0.2em] ml-1">{t('اسم المستخدم', 'Username')}</label>
                                        <div className="relative group">
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-blue-400 transition-colors">
                                                <User size={18} />
                                            </div>
                                            <input
                                                type="text"
                                                value={username}
                                                onChange={(e) => setUsername(e.target.value)}
                                                className="w-full py-4 pl-12 pr-4 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-black/10 dark:focus:bg-white/10 transition-all font-bold text-slate-800 dark:text-white text-lg placeholder:text-slate-500 dark:placeholder:text-white/20"
                                                placeholder={t('اسم المستخدم', 'Username')}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-blue-200/40 uppercase tracking-[0.2em] ml-1">{t('كود الدخول', 'Access Code')}</label>
                                        <div className="relative group">
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-blue-400 transition-colors">
                                                <Lock size={18} />
                                            </div>
                                            <input
                                                type="password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="w-full py-4 pl-12 pr-4 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-black/10 dark:focus:bg-white/10 transition-all font-bold text-slate-800 dark:text-white text-lg placeholder:text-slate-500 dark:placeholder:text-white/20"
                                                placeholder="••••••••"
                                                autoFocus
                                            />
                                        </div>
                                    </div>
                                </div>

                                {error && (
                                    <div className="py-3 px-4 bg-rose-500/20 border border-rose-500/30 rounded-xl text-rose-300 text-[11px] text-center font-bold animate-shake">
                                        {error}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-14 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-black text-lg shadow-[0_20px_40px_rgba(37,99,235,0.3)] active:scale-[0.98] transition-all flex items-center justify-center gap-3 overflow-hidden group"
                                >
                                    {loading ? (
                                        <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <>
                                            <span>{t('تسجيل الدخول', 'Login')}</span>
                                            <ArrowRight size={20} className={`${language === 'ar' ? 'rotate-180' : ''} group-hover:translate-x-1 transition-transform`} />
                                        </>
                                    )}
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={handleVerify2FA} className="space-y-4 max-w-md mx-auto w-full animate-in slide-in-from-right-8 duration-500">
                                <div className="text-center space-y-2 mb-4">
                                    <h3 className="text-xl font-black text-white">{t('المصادقة الثنائية', 'Two-Factor Check')}</h3>
                                    <p className="text-xs text-white/40 font-bold">{t('اكتب رمز التاكيد الذي ارسلناه لك', 'Enter the confirmation code sent to you')}</p>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-blue-200/40 uppercase tracking-[0.2em] ml-1">{t('كود التحقق (6 أرقام)', 'Verification Code (6 digits)')}</label>
                                    <div className="relative group">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-blue-400 transition-colors">
                                            <ShieldCheck size={18} />
                                        </div>
                                        <input
                                            type="text"
                                            maxLength={6}
                                            value={twoFactorCode}
                                            onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                                            className="w-full py-4 pl-12 pr-4 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-black/10 dark:focus:bg-white/10 transition-all font-black text-slate-800 dark:text-white text-3xl tracking-[0.3em] text-center"
                                            placeholder="******"
                                            autoFocus
                                            required
                                        />
                                    </div>
                                </div>

                                {error && (
                                    <div className="py-3 px-4 bg-rose-500/20 border border-rose-500/30 rounded-xl text-rose-300 text-[11px] text-center font-bold animate-shake">
                                        {error}
                                    </div>
                                )}

                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setShow2FA(false)}
                                        className="flex-1 h-14 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-slate-800 dark:text-white rounded-xl font-bold transition-all border border-black/10 dark:border-white/10"
                                    >
                                        {t('رجوع', 'Back')}
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="flex-[2] h-14 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white rounded-xl font-black text-lg shadow-[0_20px_40px_rgba(16,185,129,0.3)] active:scale-[0.98] transition-all flex items-center justify-center gap-3 overflow-hidden"
                                    >
                                        {loading ? (
                                            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            <span>{t('تأكيد', 'Verify')}</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}

                        <div className="mt-auto pt-6 border-t border-white/10 flex flex-col items-center gap-2">
                            {/* Company Branding in Login Page */}
                            <div className="flex items-center gap-3 opacity-60 grayscale dark:brightness-0 dark:invert transition-all duration-300 scale-[0.85]">
                                <img src="/logo.png" className="w-8 h-8 object-contain" alt="Company Logo" />
                                <div className="h-4 w-[1px] bg-slate-800/40 dark:bg-white/40"></div>
                                <span className="text-[11px] font-black tracking-widest uppercase text-slate-800 dark:text-white">{t('مجموعة شركات الاتحاد', 'AL-ETIHAD GROUP')}</span>
                            </div>

                            <p className="text-[10px] text-slate-500 dark:text-white/40 font-bold uppercase tracking-widest text-center leading-relaxed">
                                {t('إصدار V 0.2.0', 'Version V 0.2.0')} <span className="mx-1 text-slate-300 dark:text-white/10">|</span>
                                {t('جميع الحقوق محفوظة © 2026', 'All rights reserved © 2026')}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
