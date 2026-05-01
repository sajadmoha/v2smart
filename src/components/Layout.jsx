import React, { useRef, useEffect, useState } from 'react';
import { Sun, Moon, Bell, PieChart, Settings, FileText, User, Bot, PlusSquare, Volume2, VolumeX, PlayCircle, Wifi, WifiOff, Power, Users as UsersIcon, Maximize, Minimize, ChevronRight, BarChart3 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import BackgroundParticles from './BackgroundParticles';

const Layout = ({ children }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const {
        isDark, toggleTheme, themeMode, activeAlarmsCount,
        isMuted, setIsMuted, playTestSound,
        isConnected, language, setLanguage,
        isMissionControl, setIsMissionControl,
        broadcast, setBroadcast
    } = useApp();

    const t = (ar, en) => language === 'ar' ? ar : en;

    // Get user info from localStorage
    // Get user info from localStorage safely
    let user = { name: "مستخدم", role: "viewer" };
    try {
        const userStr = localStorage.getItem('sahara_user');
        if (userStr && userStr !== 'undefined') {
            user = JSON.parse(userStr);
        }
    } catch (e) {
        console.error("Error parsing user from localStorage", e);
    }

    const handleLogout = () => {
        localStorage.removeItem('sahara_token');
        localStorage.removeItem('sahara_user');
        navigate('/login');
    };

    const navItems = [
        { id: 'farms', label: t('المزارع', 'Farms'), icon: PieChart, path: '/farms' },
        ...(user.role !== 'viewer' ? [
            { id: 'manage-farms', label: t('إدارة المزارع', 'Manage Farms'), icon: PlusSquare, path: '/manage-farms' },
            { id: 'reports', label: t('التقارير', 'Reports'), icon: FileText, path: '/reports' },
            { id: 'analytics', label: t('كفاءة الإنتاج', 'FCR Analytics'), icon: BarChart3, path: '/analytics' }
        ] : []),
        { id: 'alarms', label: t('التنبيهات', 'Alarms'), icon: Bell, path: '/alarms', badge: activeAlarmsCount },
        ...(user.role === 'admin' ? [{ id: 'users', label: t('المستخدمين', 'Users'), icon: UsersIcon, path: '/users' }] : []),
        ...(user.role !== 'viewer' ? [{ id: 'assistant', label: t('المساعد الذكي', 'Assistant'), icon: Bot, path: '/assistant' }] : []),
        { id: 'settings', label: t('الإعدادات', 'Settings'), icon: Settings, path: '/settings' },
    ];

    // Track whether we've ever connected (to avoid false offline on first load)
    const everConnected = useRef(false);
    const [showOffline, setShowOffline] = useState(false);
    useEffect(() => {
        if (isConnected) {
            everConnected.current = true;
            setShowOffline(false);
        } else if (everConnected.current) {
            // Small delay so brief reconnects don't flash the screen
            const t = setTimeout(() => setShowOffline(true), 2500);
            return () => clearTimeout(t);
        }
    }, [isConnected]);

    return (
        <div className="min-h-screen w-full flex flex-col transition-colors duration-300 overflow-x-hidden" dir="rtl">

            {/* ── Offline Overlay ── */}
            {showOffline && (
                <div
                    dir="rtl"
                    className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
                    style={{
                        background: 'radial-gradient(ellipse at 50% 40%, rgba(15,23,42,0.97) 0%, rgba(2,6,23,1) 100%)',
                        backdropFilter: 'blur(24px)',
                    }}
                >
                    {/* Logo container with background rings inside */}
                    <div className="relative mb-4 mt-6 translate-y-4 flex flex-col items-center">
                        {/* Animated background rings centered on the logo */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none -z-10">
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full border border-red-500/10 animate-[ping_3s_ease-in-out_infinite]" />
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full border border-red-500/15 animate-[ping_3s_ease-in-out_infinite_0.5s]" />
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200px] h-[200px] rounded-full border border-red-500/20 animate-[ping_3s_ease-in-out_infinite_1s]" />
                        </div>

                        <div className="w-48 h-48 flex items-center justify-center relative z-10">
                            <img
                                src="/flogo.svg"
                                className="w-full h-full object-contain opacity-90 brightness-0 invert"
                                alt="Logo"
                                style={{ filter: 'brightness(0) invert(1) drop-shadow(0 0 30px rgba(239,68,68,0.4))' }}
                            />
                            {/* Pulsing red status dot at the connection-dot position */}
                            <div className="absolute top-[47%] left-[11%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center z-20">
                                <div className="absolute w-8 h-8 rounded-full bg-red-500 animate-ping opacity-30" />
                                <div className="absolute w-5 h-5 rounded-full bg-red-500 animate-ping opacity-20" style={{ animationDelay: '0.3s' }} />
                                <div className="relative w-3 h-3 rounded-full bg-red-500 border-2 border-red-300 shadow-[0_0_16px_rgba(239,68,68,0.9)]" />
                            </div>
                        </div>
                    </div>

                    {/* Message */}
                    <div className="flex flex-col items-center gap-3 text-center px-6">
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                            <span className="text-red-400 text-xs font-black uppercase tracking-[0.25em]">
                                {t('غير متصل', 'DISCONNECTED')}
                            </span>
                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        </div>
                        <h2 className="text-white text-2xl font-black leading-tight">
                            {t('تم فقدان الاتصال', 'Connection Lost')}
                        </h2>
                        <p className="text-slate-400 text-sm max-w-xs leading-relaxed">
                            {t(
                                'يحاول النظام إعادة الاتصال تلقائياً. يُرجى التحقق من اتصال الإنترنت أو الخادم.',
                                'The system is attempting to reconnect automatically. Please check your internet connection or server.'
                            )}
                        </p>

                        {/* Reconnecting indicator */}
                        <div className="mt-4 flex items-center gap-3 px-5 py-2.5 rounded-full bg-white/5 border border-white/10">
                            <div className="flex gap-1">
                                {[0, 1, 2].map(i => (
                                    <div
                                        key={i}
                                        className="w-1.5 h-1.5 rounded-full bg-blue-400"
                                        style={{ animation: `bounce 1s ease-in-out ${i * 0.2}s infinite` }}
                                    />
                                ))}
                            </div>
                            <span className="text-slate-300 text-xs font-bold">
                                {t('جارٍ إعادة الاتصال...', 'Reconnecting...')}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Dark Mode Glow Effects */}
            {isDark && themeMode !== 'black' && (
                <>
                    <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none mix-blend-screen" />
                    <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[150px] pointer-events-none mix-blend-screen" />
                </>
            )}
            
            {/* Black Mode Glow Effects (Subtle Gray/Silver) */}
            {themeMode === 'black' && (
                <>
                    <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-white/5 rounded-full blur-[100px] pointer-events-none mix-blend-screen" />
                </>
            )}

            <BackgroundParticles />
            {/* Top Navigation Bar */}
            <div className={`fixed top-0 left-0 right-0 z-50 bg-white/15 dark:bg-slate-900/20 backdrop-blur-2xl border-b border-white/20 dark:border-white/10 shadow-[0_2px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.2)] transition-all duration-500 ${isMissionControl ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'}`}>
                <div className="max-w-[1600px] mx-auto px-5 md:px-8">
                    <div className="flex items-center justify-between h-[72px] gap-4">

                        {/* ── LEFT : Logo ── */}
                        <div className="flex items-center gap-3 flex-shrink-0">
                            <div className="relative" style={{ animation: 'float-soft 6s ease-in-out infinite' }}>
                                <div className="w-[126px] h-[126px] flex items-center justify-center relative">
                                    <img
                                        src="/flogo.svg"
                                        className="w-full h-full object-contain transition-all duration-300 dark:brightness-0 dark:invert"
                                        alt="Logo"
                                    />
                                    {/* Connection dot */}
                                    <div className="absolute top-[47%] left-[10.8%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center z-20">
                                        <div className={`absolute w-5 h-5 rounded-full animate-ping opacity-25 ${isConnected ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                                        <div className={`relative w-1.5 h-1.5 rounded-full border border-white/60 ${isConnected ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* ── CENTER : Navigation ── */}
                        <nav className="flex items-center gap-1 flex-1 justify-center">
                            {navItems.map((item) => {
                                const isActive = location.pathname === item.path;
                                return (
                                    <Link
                                        key={item.id}
                                        to={item.path}
                                        className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold border transition-all duration-200 whitespace-nowrap
                                            ${isActive
                                                ? 'bg-white/50 dark:bg-white/10 border-white/70 dark:border-white/20 text-gray-900 dark:text-white shadow-sm backdrop-blur-md'
                                                : 'bg-transparent border-transparent text-gray-500 dark:text-gray-400 hover:bg-white/30 dark:hover:bg-white/[0.06] hover:border-white/40 dark:hover:border-white/10 hover:text-gray-800 dark:hover:text-gray-200'
                                            }`}
                                    >
                                        <div className="relative flex-shrink-0">
                                            <item.icon size={14} strokeWidth={isActive ? 2.5 : 2} />
                                            {item.badge > 0 && (
                                                <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-red-500 text-white text-[7px] flex items-center justify-center font-black animate-pulse shadow-md ring-1 ring-white/20">
                                                    {item.badge}
                                                </span>
                                            )}
                                        </div>
                                        <span className="hidden md:inline">{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>

                        {/* ── RIGHT : Utilities + Profile ── */}
                        <div className="flex items-center gap-2 flex-shrink-0">

                            {/* Compact Utility Pill */}
                            <div className="flex items-center gap-0.5 px-1 py-1 bg-gray-100/80 dark:bg-white/[0.04] border border-gray-200/80 dark:border-white/[0.07] rounded-2xl backdrop-blur-md">
                                <button
                                    onClick={playTestSound}
                                    className="w-8 h-8 rounded-xl flex items-center justify-center text-blue-500 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-all"
                                    title={t('اختبار جرس التنبيه', 'Test Alarm Bell')}
                                >
                                    <PlayCircle size={16} />
                                </button>

                                <button
                                    onClick={() => setIsMuted(!isMuted)}
                                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${isMuted
                                        ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                        : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/[0.06] hover:text-gray-800 dark:hover:text-white'}`}
                                    title={isMuted ? t('تفعيل الصوت', 'Unmute') : t('كتم الصوت', 'Mute')}
                                >
                                    {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                                </button>

                                <div className="w-px h-4 bg-gray-300 dark:bg-white/10 mx-0.5" />

                                <button
                                    onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
                                    className="px-2.5 h-8 rounded-xl flex items-center justify-center text-[9px] font-black text-blue-600 dark:text-blue-400 hover:bg-gray-200 dark:hover:bg-white/[0.06] transition-all"
                                >
                                    {language === 'ar' ? 'EN' : 'AR'}
                                </button>

                                <button
                                    onClick={() => setIsMissionControl(!isMissionControl)}
                                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${isMissionControl
                                        ? 'bg-blue-500 text-white'
                                        : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/[0.06] hover:text-gray-800 dark:hover:text-white'}`}
                                    title={t('وضع غرفة التحكم', 'Mission Control Mode')}
                                >
                                    <Maximize size={16} />
                                </button>

                                <button
                                    onClick={toggleTheme}
                                    className="w-8 h-8 rounded-xl flex items-center justify-center text-amber-500 dark:text-yellow-400 hover:bg-gray-200 dark:hover:bg-white/[0.06] transition-all"
                                    title={t('تغيير المظهر', 'Toggle Theme')}
                                >
                                    {themeMode === 'light' && <Sun size={16} />}
                                    {themeMode === 'dark' && <Moon size={16} />}
                                    {themeMode === 'black' && <Moon size={16} fill="currentColor" />}
                                </button>
                            </div>

                            {/* Profile Card */}
                            <div className="flex items-center gap-3 pr-2 pl-4 py-1.5 rounded-full border border-white/40 dark:border-white/10 bg-white/50 dark:bg-white/[0.04] backdrop-blur-xl shadow-sm hover:shadow-md hover:bg-white/80 dark:hover:bg-white/[0.08] hover:border-blue-300/60 dark:hover:border-blue-500/30 transition-all duration-300 group relative cursor-pointer">
                                <div className={`hidden lg:flex flex-col ${language === 'ar' ? 'items-end' : 'items-start'}`}>
                                    <span className="text-[11px] font-black text-gray-900 dark:text-white leading-tight">{user.name}</span>
                                    <span className="text-[8px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-widest">{user.role || 'Admin'}</span>
                                </div>
                                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform flex-shrink-0">
                                    <User size={15} />
                                </div>

                                {/* Dropdown */}
                                <div className={`absolute top-full mt-2 w-44 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-gray-200 dark:border-white/10 rounded-2xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 p-1.5 ${language === 'ar' ? 'right-0' : 'left-0'}`}>
                                    <div className="px-3 py-2 border-b border-gray-100 dark:border-white/5 mb-1">
                                        <p className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{t('إدارة الحساب', 'Account')}</p>
                                    </div>
                                    <button
                                        onClick={handleLogout}
                                        className={`w-full px-3 py-2.5 text-[11px] font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors flex items-center gap-2 flex-row-reverse`}
                                    >
                                        <Power size={13} />
                                        <span>{t('تسجيل الخروج', 'Logout')}</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            </div>

            {/* Mission Control Exit Button */}
            {isMissionControl && (
                <button
                    onClick={() => setIsMissionControl(false)}
                    className="fixed top-6 right-6 z-[60] w-12 h-12 rounded-full bg-blue-500/20 hover:bg-blue-500 text-blue-400 hover:text-white backdrop-blur-xl border border-blue-500/30 flex items-center justify-center transition-all duration-300 shadow-2xl animate-in zoom-in"
                    title={t('خروج من غرفة التحكم', 'Exit Mission Control')}
                >
                    <Minimize size={24} />
                </button>
            )}

            {/* Main Content Area */}
            <main className={`flex-1 ${isMissionControl ? 'pt-6' : 'pt-[84px]'} ${location.pathname === '/assistant' ? 'pb-0' : 'pb-8'} px-4 md:px-6 max-w-[1600px] mx-auto w-full z-0 relative transition-all duration-700`}>

                {/* Admin Broadcast Notification */}
                {broadcast && broadcast.active && (
                    <div className="mb-6 animate-in slide-in-from-top duration-500 sticky top-28 z-40">
                        <div className="bg-rose-50/90 dark:bg-rose-950/60 backdrop-blur-xl border border-rose-200 dark:border-rose-500/30 rounded-[20px] shadow-lg dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] overflow-hidden relative group">
                            {/* Animated Background Pulse */}
                            <div className="absolute inset-0 bg-rose-500/5 animate-pulse group-hover:bg-rose-500/10 transition-colors"></div>

                            <div className={`relative p-4 md:p-5 flex items-center justify-between gap-4 flex-row`}>
                                <div className={`flex items-center gap-4 flex-row`}>
                                    <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0 shadow-lg shadow-rose-500/20">
                                        <Bell className="animate-bounce" size={24} />
                                    </div>
                                    <div className={`flex flex-col ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                                        <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-[0.2em] mb-1">
                                            {t('إشعار إداري عاجل', 'URGENT ADMIN NOTICE')}
                                        </span>
                                        <p className="text-sm md:text-base font-bold text-gray-900 dark:text-white leading-relaxed">
                                            {broadcast.message}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    onClick={() => setBroadcast({ ...broadcast, active: false })}
                                    className="p-2 rounded-xl bg-rose-100 dark:bg-white/5 hover:bg-rose-200 dark:hover:bg-white/10 text-rose-700 dark:text-gray-400 hover:text-rose-900 dark:hover:text-white transition-all border border-rose-200 dark:border-white/5"
                                >
                                    <PlusSquare size={20} className="rotate-45" />
                                </button>
                            </div>

                            {/* Progress bar line at the bottom */}
                            <div className="absolute bottom-0 left-0 h-[2px] bg-rose-500 w-full opacity-50"></div>
                        </div>

                    </div>
                )}

                <div className="animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-700 ease-out">
                    {children}
                </div>

                {/* Developer Footer - Visible ONLY on Farms page */}
                {location.pathname === '/farms' && (
                    <footer className="mt-8 mb-4 mx-2 md:mx-auto max-w-4xl py-6 px-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200/50 dark:border-white/10 flex flex-col items-center gap-3 shadow-sm dark:shadow-none transition-all duration-500">
                        {/* Compact Company Branding in Footer */}
                        <div className="flex flex-col items-center gap-2 group">
                            <div className="flex items-center gap-4 opacity-70 dark:opacity-30 group-hover:opacity-100 transition-all duration-700 grayscale group-hover:grayscale-0 scale-90">
                                <img src="/logo.png" className="w-10 h-10 object-contain dark:brightness-0 dark:invert transition-transform duration-700 group-hover:scale-110" alt="Company Logo" />
                                <div className="h-6 w-[1px] bg-gray-400/50 dark:bg-white/20"></div>
                                <div className={`flex flex-col ${language === 'ar' ? 'items-end' : 'items-start'}`}>
                                    <span className="text-xl md:text-2xl font-black text-gray-800 dark:text-white leading-none tracking-widest uppercase">{t('مجموعة شركات الاتحاد', 'AL-ETIHAD GROUP')}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-center gap-3">
                            <div className="flex items-center gap-4 text-[11px] font-bold text-gray-500 dark:text-gray-500/60 uppercase tracking-widest text-center flex-wrap justify-center">
                                <span>{t('إصدار V 0.2.0', 'Version V 0.2.0')}</span>
                                <div className="w-1.5 h-1.5 rounded-full bg-gray-300 dark:bg-white/5"></div>
                                <span>{t('جميع الحقوق محفوظة © 2026', 'All rights reserved © 2026')}</span>
                                <div className="w-1.5 h-1.5 rounded-full bg-gray-300 dark:bg-white/5"></div>
                                <span className="text-blue-600 dark:text-blue-400">sajad alanizi</span>
                            </div>
                        </div>

                        {/* Subtle aesthetic bottom bar */}
                        {!isMissionControl && <div className="w-32 h-[1px] bg-gradient-to-r from-transparent via-gray-300 dark:via-white/10 to-transparent mt-2"></div>}
                    </footer>
                )}
            </main>
        </div>
    );
};

export default Layout;
