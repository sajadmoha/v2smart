import React from 'react';
import { Sun, Moon, Bell, PieChart, Settings, FileText, User, Bot, PlusSquare, Volume2, VolumeX, PlayCircle, Wifi, WifiOff, Power, Users as UsersIcon, Maximize, Minimize, ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import BackgroundParticles from './BackgroundParticles';

const Layout = ({ children }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const {
        isDark, toggleTheme, activeAlarmsCount,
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
            { id: 'reports', label: t('التقارير', 'Reports'), icon: FileText, path: '/reports' }
        ] : []),
        { id: 'alarms', label: t('التنبيهات', 'Alarms'), icon: Bell, path: '/alarms', badge: activeAlarmsCount },
        ...(user.role === 'admin' ? [{ id: 'users', label: t('المستخدمين', 'Users'), icon: UsersIcon, path: '/users' }] : []),
        ...(user.role !== 'viewer' ? [{ id: 'assistant', label: t('المساعد الذكي', 'Assistant'), icon: Bot, path: '/assistant' }] : []),
        { id: 'settings', label: t('الإعدادات', 'Settings'), icon: Settings, path: '/settings' },
    ];

    return (
        <div className="min-h-screen w-full flex flex-col transition-colors duration-300 overflow-x-hidden" dir={language === 'ar' ? 'rtl' : 'ltr'}>
            <BackgroundParticles />
            {/* Top Navigation Bar */}
            <div className={`fixed top-0 left-0 right-0 z-50 !bg-white dark:!bg-slate-900 border-b border-gray-200 dark:border-white/10 shadow-sm dark:shadow-lg transition-all duration-700 ${isMissionControl ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'}`}>
                <div className="max-w-[1600px] mx-auto px-4 md:px-6">
                    <div className="flex items-center justify-between h-24">
                        {/* Logo Section */}
                        <div className="flex items-center gap-4">
                            <div className="relative group cursor-pointer -mt-1">
                                <div className="w-[180px] h-[180px] flex items-center justify-center transition-all duration-500 hover:scale-105 group-active:scale-95 relative">
                                    <img
                                        src="/flogo.svg"
                                        className="w-full h-full object-contain relative z-10 brightness-0 dark:invert transition-all duration-300"
                                        alt="Logo"
                                    />
                                    {/* Pulsing Status Lamp - Precisely centered in the icon's beacon circle */}
                                    <div className="absolute top-[47%] left-[10.8%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center z-20">
                                        <div className={`absolute w-7 h-7 rounded-full animate-ping opacity-30 ${isConnected ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                                        <div className={`relative w-2 h-2 rounded-full border border-white/60 shadow-lg ${isConnected ? 'bg-emerald-500 shadow-emerald-500/50' : 'bg-rose-500 shadow-rose-500/50'}`}></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Navigation Items */}
                        <nav className="flex items-center gap-0">
                            {navItems.map((item) => {
                                const isActive = location.pathname === item.path;
                                return (
                                    <Link
                                        key={item.id}
                                        to={item.path}
                                        className={`relative flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all duration-300 ${isActive
                                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 font-bold'
                                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5'
                                            }`}
                                    >
                                        <div className="relative">
                                            <item.icon size={19} strokeWidth={isActive ? 2.5 : 2} />
                                            {item.badge > 0 && (
                                                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white text-[8px] flex items-center justify-center font-black animate-pulse shadow-lg ring-1 ring-slate-900 border border-white/20">
                                                    {item.badge}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[13px] font-bold hidden md:inline">{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>

                        {/* Actions & Utilities */}
                        <div className="flex items-center gap-4">
                            {/* System Utilities Bar */}
                            <div className="flex items-center gap-1 p-1 bg-gray-50 dark:bg-white/[0.03] border border-gray-200 dark:border-white/5 rounded-2xl backdrop-blur-md">
                                {/* Test Sound Button */}
                                <button
                                    onClick={playTestSound}
                                    className="w-9 h-9 rounded-xl flex items-center justify-center transition-all text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-500 dark:text-blue-400 hover:text-blue-700 dark:hover:text-white"
                                    title={t('اختبار جرس التنبيه', 'Test Alarm Bell')}
                                >
                                    <PlayCircle size={18} />
                                </button>

                                {/* Mute Toggle */}
                                <button
                                    onClick={() => setIsMuted(!isMuted)}
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${isMuted
                                        ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-500'
                                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/5'}`}
                                    title={isMuted ? t("تفعيل الصوت", "Unmute") : t("كتم الصوت", "Mute")}
                                >
                                    {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                                </button>

                                <div className="w-[1px] h-4 bg-gray-300 dark:bg-white/10 mx-1"></div>

                                {/* Language Toggle */}
                                <button
                                    onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
                                    className="px-3 h-9 rounded-xl flex items-center justify-center transition-all text-blue-500 dark:text-blue-400 hover:bg-gray-200 dark:hover:bg-white/5 text-[10px] font-black"
                                    title={language === 'ar' ? "English" : "عربي"}
                                >
                                    {language === 'ar' ? 'EN' : 'AR'}
                                </button>

                                {/* Mission Control Toggle */}
                                <button
                                    onClick={() => setIsMissionControl(!isMissionControl)}
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${isMissionControl
                                        ? 'bg-blue-500 text-white'
                                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/5'}`}
                                    title={t('وضع غرفة التحكم', 'Mission Control Mode')}
                                >
                                    <Maximize size={18} />
                                </button>

                                {/* Theme Toggle */}
                                <button
                                    onClick={toggleTheme}
                                    className="w-9 h-9 rounded-xl flex items-center justify-center transition-all text-amber-500 dark:text-yellow-500 hover:bg-gray-200 dark:hover:bg-white/5"
                                >
                                    {isDark ? <Sun size={18} /> : <Moon size={18} />}
                                </button>
                            </div>

                            {/* Enhanced Profile Card */}
                            <div className="flex items-center gap-3 pr-1.5 pl-4 py-1.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.03] hover:bg-gray-100 dark:hover:bg-white/[0.08] hover:border-blue-300 dark:hover:border-blue-500/30 transition-all group relative cursor-pointer">
                                <div className={`hidden lg:flex flex-col ${language === 'ar' ? 'items-end' : 'items-start'}`}>
                                    <span className="text-[11px] font-black text-gray-900 dark:text-white leading-tight">{user.name}</span>
                                    <span className="text-[8px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-tighter">{user.role || 'Admin'}</span>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg group-hover:scale-105 transition-transform">
                                    <User size={18} />
                                </div>
                                <ChevronRight size={14} className={`text-gray-400 dark:text-gray-500 group-hover:text-gray-900 dark:group-hover:text-white transition-all transform ${language === 'ar' ? 'rotate-180' : ''} group-hover:translate-x-0.5`} />

                                {/* Logout Tooltip/Menu */}
                                <div className="absolute top-full right-0 mt-3 w-40 bg-white dark:bg-slate-900/95 backdrop-blur-2xl border border-gray-200 dark:border-white/10 rounded-2xl shadow-xl dark:shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 z-50 p-1.5 overflow-hidden">
                                    <div className="px-3 py-2 border-b border-gray-100 dark:border-white/5 mb-1">
                                        <p className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{t('إدارة الحساب', 'Account Management')}</p>
                                    </div>
                                    <button
                                        onClick={handleLogout}
                                        className={`w-full ${language === 'ar' ? 'flex-row-reverse' : 'flex-row'} px-3 py-2.5 text-[11px] font-bold text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors flex items-center gap-2`}
                                    >
                                        <Power size={14} />
                                        <span>{t('تسجيل الخروج الآمن', 'Secure Logout')}</span>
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
            <main className={`flex-1 ${isMissionControl ? 'pt-6' : 'pt-32'} ${location.pathname === '/assistant' ? 'pb-0' : 'pb-8'} px-4 md:px-6 max-w-[1600px] mx-auto w-full z-0 relative transition-all duration-700`}>

                {/* Admin Broadcast Notification */}
                {broadcast && broadcast.active && (
                    <div className="mb-6 animate-in slide-in-from-top duration-500 sticky top-28 z-40">
                        <div className="glass-panel overflow-hidden relative group">
                            {/* Animated Background Pulse */}
                            <div className="absolute inset-0 bg-blue-500/5 animate-pulse group-hover:bg-blue-500/10 transition-colors"></div>

                            <div className={`relative p-4 md:p-5 flex items-center justify-between gap-4 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                                <div className={`flex items-center gap-4 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                                    <div className="w-12 h-12 rounded-2xl bg-blue-500/20 flex items-center justify-center text-blue-400 shrink-0 shadow-lg shadow-blue-500/20">
                                        <Bell className="animate-bounce" size={24} />
                                    </div>
                                    <div className={`flex flex-col ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                                        <span className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] mb-1">
                                            {t('إشعار إداري عاجل', 'URGENT ADMIN NOTICE')}
                                        </span>
                                        <p className="text-sm md:text-base font-bold text-white leading-relaxed">
                                            {broadcast.message}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    onClick={() => setBroadcast({ ...broadcast, active: false })}
                                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all border border-white/5"
                                >
                                    <PlusSquare size={20} className="rotate-45" />
                                </button>
                            </div>

                            {/* Progress bar line at the bottom */}
                            <div className="absolute bottom-0 left-0 h-[2px] bg-blue-500 w-full opacity-50"></div>
                        </div>

                        <style jsx>{`
                            .glass-panel {
                                background: rgba(15, 23, 42, 0.6);
                                backdrop-filter: blur(20px) saturate(180%);
                                -webkit-backdrop-filter: blur(20px) saturate(180%);
                                border: 1px solid rgba(59, 130, 246, 0.3);
                                border-radius: 20px;
                                box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
                            }
                        `}</style>
                    </div>
                )}

                <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                    {children}
                </div>

                {/* Developer Footer - Visible ONLY on Farms page */}
                {location.pathname === '/farms' && (
                    <footer className="mt-0 pb-6 pt-2 border-t border-white/5 flex flex-col items-center gap-3">
                        {/* Compact Company Branding in Footer */}
                        <div className="flex flex-col items-center gap-2 group">
                            <div className="flex items-center gap-4 opacity-30 group-hover:opacity-100 transition-all duration-700 grayscale group-hover:grayscale-0 scale-90">
                                <img src="/logo.png" className="w-10 h-10 object-contain brightness-0 invert transition-transform duration-700 group-hover:scale-110" alt="Company Logo" />
                                <div className="h-6 w-[1px] bg-white/20"></div>
                                <div className={`flex flex-col ${language === 'ar' ? 'items-end' : 'items-start'}`}>
                                    <span className="text-xl md:text-2xl font-black text-white leading-none tracking-widest uppercase">{t('مجموعة شركات الاتحاد', 'AL-ETIHAD GROUP')}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-center gap-3">
                            <div className="flex items-center gap-4 text-[11px] font-bold text-gray-500/60 uppercase tracking-widest text-center">
                                <span>{t('إصدار V 0.1.0', 'Version V 0.1.0')}</span>
                                <div className="w-1.5 h-1.5 rounded-full bg-white/5"></div>
                                <span>{t('جميع الحقوق محفوظة © 2026', 'All rights reserved © 2026')}</span>
                                <div className="w-1.5 h-1.5 rounded-full bg-white/5"></div>
                                <span className="text-blue-400">{t('م. سجاد مهند العنزي', 'Eng. Sajad Mohanned Alanizi')}</span>
                            </div>
                        </div>

                        {/* Subtle aesthetic bottom bar */}
                        {!isMissionControl && <div className="w-32 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>}
                    </footer>
                )}
            </main>
        </div>
    );
};

export default Layout;
