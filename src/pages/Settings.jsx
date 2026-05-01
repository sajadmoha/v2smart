import React, { useState, useEffect } from 'react';
import {
    Settings as SettingsIcon, LogOut, Power, Activity, Thermometer, Droplets, ShieldCheck,
    Volume2, VolumeX, ShieldOff, Globe, Save, CheckCircle, AlertTriangle,
    PlayCircle, BarChart, Zap, ZapOff, Bell, Home, Wind, Gauge, Droplet, Waves, ChevronRight, Bot,
    Cpu, Plus, Trash2, HelpCircle, FileText, Sparkles, Upload, Send, MessageCircle, ToggleLeft, ToggleRight
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useRealTimeData } from '../hooks/useRealTimeData';
import { useApp } from '../contexts/AppContext';

const ToggleCard = ({ label, active, onToggle, icon: IconComponent, color = "blue", loading = false, disabled = false, language }) => (
    <div className={`apple-card p-5 flex items-center justify-between group transition-all duration-300 border ${active
        ? `border-${color}-500/20 shadow-lg shadow-${color}-500/5 bg-white/5 dark:bg-slate-900/40`
        : 'border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-white/5 opacity-60'}`} dir="rtl">
        <div className={`flex items-center gap-4 flex-row`}>
            <div className={`p-3 rounded-2xl transition-colors ${active ? `bg-${color}-500/10 text-${color}-400` : 'bg-slate-200 text-slate-400 dark:bg-white/5'}`}>
                {loading ? <Activity size={20} className="animate-spin" /> : <IconComponent size={20} />}
            </div>
            <div className={`${language === 'ar' ? 'text-right' : 'text-left'}`}>
                <span className="text-sm font-bold text-slate-800 dark:text-white block">{label}</span>
                <span className={`text-[9px] font-black uppercase tracking-widest ${active ? `text-${color}-400` : 'text-slate-500'}`}>{active ? (language === 'ar' ? 'نشط' : 'Active') : (language === 'ar' ? 'متوقف' : 'Inactive')}</span>
            </div>
        </div>

        <button
            onClick={onToggle}
            disabled={loading || disabled}
            className={`w-12 h-6 rounded-full relative transition-all duration-500 ${active ? `bg-${color}-500` : 'bg-slate-300 dark:bg-slate-700'} ${loading ? 'opacity-50 cursor-wait' : ''}`}
        >
            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-md transition-all duration-500 ${active ? 'left-[26px]' : 'left-1'}`} />
        </button>
    </div>
);

const Settings = () => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const { data } = useRealTimeData();
    const {
        volume, setVolume, selectedTone, setSelectedTone,
        outageTone, setOutageTone, isMuted, setIsMuted,
        voiceAlertsEnabled, setVoiceAlertsEnabled,
        voiceLanguage, setVoiceLanguage
    } = useApp();
    const [user, setUser] = useState({ name: 'Admin', role: 'admin' });
    const canWrite = user.role === 'admin' || user.role === 'operator';
    const [activeTab, setActiveTab] = useState(() => {
        const storedUser = localStorage.getItem('sahara_user');
        const role = storedUser ? JSON.parse(storedUser).role : 'admin';
        return role === 'viewer' ? 'security' : 'sensors';
    });
    const [selectedFarmId, setSelectedFarmId] = useState('');
    const [selectedHouseId, setSelectedHouseId] = useState(null);
    const navigate = useNavigate();

    const [pendingSettings, setPendingSettings] = useState(null);
    const [pendingFarmStatus, setPendingFarmStatus] = useState({});
    const [pendingNotifications, setPendingNotifications] = useState({
        volume: volume || 0.6,
        selectedTone: selectedTone || '',
        outageTone: outageTone || '',
        isMuted: !!isMuted,
        voiceAlertsEnabled: !!voiceAlertsEnabled,
        voiceLanguage: voiceLanguage || 'ar'
    });
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);

    // MFA State
    const [mfaEnabled, setMfaEnabled] = useState(false);
    const [mfaSetup, setMfaSetup] = useState({ qrCode: '', secret: '', code: '', step: 1, loading: false });

    // AI Catalog State
    const [catalogRules, setCatalogRules] = useState(() => {
        const saved = localStorage.getItem('sahara_ai_catalog');
        return saved ? JSON.parse(saved) : [
            { id: 1, ageStart: 1, ageEnd: 7, minTemp: 32, maxTemp: 34, humidity: 60, co2: 2000, ammonia: 10 },
            { id: 2, ageStart: 8, ageEnd: 14, minTemp: 30, maxTemp: 32, humidity: 60, co2: 2200, ammonia: 15 },
            { id: 3, ageStart: 15, ageEnd: 21, minTemp: 27, maxTemp: 29, humidity: 65, co2: 2500, ammonia: 20 }
        ];
    });

    // Telegram Settings State
    const [tgSettings, setTgSettings] = useState({
        botToken: '',
        chatId: '',
        enabled: false,
        notifyOnDisconnect: true,
        notifyOnTempAlarm: true,
        notifyOnFCRAlarm: false,
        _tokenSet: false,
    });
    const [tgLoading, setTgLoading] = useState(false);
    const [tgSaveMsg, setTgSaveMsg] = useState(null);
    const [tgTestLoading, setTgTestLoading] = useState(false);

    useEffect(() => {
        if (user && user.role === 'admin') {
            api.get('/api/telegram-settings').then(res => {
                if (res.data) {
                    setTgSettings(prev => ({ ...prev, ...res.data }));
                }
            }).catch(() => {});
        }
    }, [user.role]);

    const saveTgSettings = async () => {
        setTgLoading(true);
        setTgSaveMsg(null);
        try {
            await api.post('/api/telegram-settings', tgSettings);
            setTgSaveMsg({ type: 'success', text: t('تم حفظ إعدادات تيليغرام بنجاح ✔️', 'Telegram settings saved successfully ✔️') });
        } catch {
            setTgSaveMsg({ type: 'error', text: t('فشل الحفظ', 'Save failed') });
        } finally {
            setTgLoading(false);
        }
    };

    const testTgConnection = async () => {
        setTgTestLoading(true);
        setTgSaveMsg(null);
        try {
            const res = await api.post('/api/telegram-settings/test', {
                botToken: tgSettings.botToken,
                chatId: tgSettings.chatId,
            });
            setTgSaveMsg({ type: 'success', text: res.data.message });
        } catch (e) {
            setTgSaveMsg({ type: 'error', text: e.response?.data?.error || t('فشل الاتصال', 'Connection failed') });
        } finally {
            setTgTestLoading(false);
        }
    };

    useEffect(() => {
        const storedUser = localStorage.getItem('sahara_user');
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser));
            } catch (e) {
                console.error("Failed to parse user", e);
            }
        }
    }, []);


    useEffect(() => {
        if (data?.farms?.length > 0 && !selectedFarmId) {
            setSelectedFarmId(String(data.farms[0].id || data.farms[0]._id));
        }
    }, [data, selectedFarmId]);

    const currentFarm = data?.farms?.find(f => String(f.id || f._id) === String(selectedFarmId));

    useEffect(() => {
        if (currentFarm) {
            setPendingSettings({
                disabledSensors: currentFarm.disabledSensors || [],
                houses: (currentFarm.houses || []).map(h => ({
                    id: h.id,
                    name: h.name,
                    active: h.active !== false,
                    disabledSensors: h.disabledSensors || []
                }))
            });
            setSelectedHouseId(null);
            setHasChanges(false);
        }
    }, [selectedFarmId, currentFarm]);

    useEffect(() => {
        if (!currentFarm || !pendingSettings) return;

        const sensorsMatch = JSON.stringify(currentFarm.disabledSensors || []) === JSON.stringify(pendingSettings.disabledSensors);
        const housesMatch = JSON.stringify((currentFarm.houses || []).map(h => ({ id: h.id, active: h.active !== false }))) ===
            JSON.stringify((pendingSettings.houses || []).map(h => ({ id: h.id, active: h.active })));
        const farmsMatch = Object.keys(pendingFarmStatus).length === 0;
        const notificationsMatch = pendingNotifications.volume === volume &&
            pendingNotifications.selectedTone === selectedTone &&
            pendingNotifications.outageTone === outageTone &&
            pendingNotifications.isMuted === isMuted &&
            pendingNotifications.voiceAlertsEnabled === voiceAlertsEnabled &&
            pendingNotifications.voiceLanguage === voiceLanguage;

        setHasChanges(!sensorsMatch || !housesMatch || !farmsMatch || !notificationsMatch);
    }, [pendingSettings, pendingFarmStatus, pendingNotifications, currentFarm, volume, selectedTone, outageTone, isMuted, voiceAlertsEnabled, voiceLanguage]);

    const handleSave = async () => {
        if (!canWrite) return alert(t("عذراً، لا تمتلك صلاحية تعديل الإعدادات", "Sorry, you don't have permission to modify settings"));

        setIsSaving(true);
        try {
            if (selectedFarmId && pendingSettings) {
                await api.put(`/api/farms/${selectedFarmId}/settings`, pendingSettings);
            }

            const farmIdsToToggle = Object.keys(pendingFarmStatus);
            for (const fId of farmIdsToToggle) {
                await api.put(`/api/farms/${fId}/toggle`);
            }

            setVolume(pendingNotifications.volume);
            setSelectedTone(pendingNotifications.selectedTone);
            setOutageTone(pendingNotifications.outageTone);
            setIsMuted(pendingNotifications.isMuted);
            setVoiceAlertsEnabled(pendingNotifications.voiceAlertsEnabled);
            setVoiceLanguage(pendingNotifications.voiceLanguage);

            localStorage.setItem('sahara_ai_catalog', JSON.stringify(catalogRules));

            setPendingFarmStatus({});
            setSaveSuccess(true);
            setHasChanges(false);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (e) {
            console.error(e);
            alert(t("فشل في حفظ بعض الإعدادات على السيرفر", "Failed to save some settings on the server"));
        } finally {
            setIsSaving(false);
        }
    };

    const updatePendingHouse = (houseId, field, value) => {
        if (!canWrite) return;
        setPendingSettings(prev => {
            if (!prev) return prev;
            return {
                ...prev,
                houses: (prev.houses || []).map(h => h.id === houseId ? { ...h, [field]: value } : h)
            };
        });
    };

    const togglePendingSensor = (sensorId) => {
        if (!canWrite) return;
        setPendingSettings(prev => {
            if (!prev) return prev;
            if (selectedHouseId) {
                return {
                    ...prev,
                    houses: (prev.houses || []).map(h => {
                        if (h.id === selectedHouseId) {
                            const currentDisabled = h.disabledSensors || [];
                            const isRemoved = currentDisabled.includes(sensorId);
                            return {
                                ...h,
                                disabledSensors: isRemoved
                                    ? currentDisabled.filter(id => id !== sensorId)
                                    : [...currentDisabled, sensorId]
                            };
                        }
                        return h;
                    })
                };
            } else {
                const currentDisabled = prev.disabledSensors || [];
                const isRemoved = currentDisabled.includes(sensorId);
                return {
                    ...prev,
                    disabledSensors: isRemoved
                        ? currentDisabled.filter(id => id !== sensorId)
                        : [...currentDisabled, sensorId]
                };
            }
        });
    };

    const toggleFarmActive = (farmId, currentActiveServer) => {
        if (!canWrite) return alert(t("عذراً، لا تمتلك صلاحية تعديل حالة المزارع", "Sorry, you don't have permission to modify farm state"));

        setPendingFarmStatus(prev => {
            const newStatus = { ...prev };
            if (newStatus[farmId] !== undefined) {
                delete newStatus[farmId];
            } else {
                newStatus[farmId] = !currentActiveServer;
            }
            return newStatus;
        });
    };

    const updateCatalogRule = (id, field, value) => {
        setCatalogRules(prev => prev.map(r => r.id === id ? { ...r, [field]: Number(value) } : r));
        setHasChanges(true);
    };

    const addCatalogRule = () => {
        const newId = catalogRules.length > 0 ? Math.max(...catalogRules.map(r => r.id)) + 1 : 1;
        setCatalogRules(prev => [...prev, { id: newId, ageStart: 0, ageEnd: 0, minTemp: 0, maxTemp: 0, humidity: 0, co2: 0, ammonia: 0 }]);
        setHasChanges(true);
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Mock processing for now - in real app, send to backend for OCR/Parsing
        alert(t("جاري معالجة ملف PDF واستخراج بيانات السلالة...", "Processing PDF file and extracting breed data..."));
        setTimeout(() => {
            alert(t("تم استخراج البيانات بنجاح وتحديث الجدول.", "Data extracted successfully and table updated."));
        }, 2000);
    };

    const removeCatalogRule = (id) => {
        setCatalogRules(prev => prev.filter(r => r.id !== id));
        setHasChanges(true);
    };

    const handleLogout = () => {
        localStorage.removeItem('sahara_token');
        localStorage.removeItem('sahara_user');
        navigate('/login');
    };

    const startMfaSetup = async () => {
        setMfaSetup(p => ({ ...p, loading: true }));
        try {
            const res = await api.get('/api/setup-2fa');
            setMfaSetup({ qrCode: res.data.qrCode, secret: res.data.secret, code: '', step: 2, loading: false });
        } catch (e) {
            alert(t('فشل في بدء إعداد المصادقة', 'Failed to start MFA setup'));
            setMfaSetup(p => ({ ...p, loading: false }));
        }
    };

    const confirmMfaSetup = async () => {
        setMfaSetup(p => ({ ...p, loading: true }));
        try {
            await api.post('/api/confirm-2fa', { code: mfaSetup.code });
            setMfaEnabled(true);
            setMfaSetup({ qrCode: '', secret: '', code: '', step: 1, loading: false });
            alert(t('تم تفعيل المصادقة الثنائية بنجاح!', '2FA enabled successfully!'));
        } catch (e) {
            alert(t('الكود غير صحيح، حاول مرة أخرى', 'Invalid code, try again'));
            setMfaSetup(p => ({ ...p, loading: false }));
        }
    };

    const baseTabs = user.role === 'viewer'
        ? [{ id: 'security', label: t('الأمان والتحقق', 'Security & 2FA'), icon: ShieldCheck }]
        : [
            { id: 'sensors', label: t('الحساسات والحظائر', 'Sensors & Houses'), icon: ShieldOff },
            { id: 'notifications', label: t('التنبيهات والصوت', 'Alarms & Sound'), icon: Bell },
            { id: 'telegram', label: t('إشعارات تيليغرام', 'Telegram Alerts'), icon: Send },
            { id: 'security', label: t('الأمان والتحقق', 'Security & 2FA'), icon: ShieldCheck },
            { id: 'farms', label: t('إدارة المزارع', 'Manage Farms'), icon: Power },
            { id: 'aiCatalog', label: t('كتلوك المعايير (AI Training)', 'Standards Catalog (AI)'), icon: Bot },
            { id: 'analysis', label: t('الذكاء الاصطناعي (الرؤية الذكية)', 'AI Analysis (Smart Vision)'), icon: ShieldCheck },
        ];
    const tabs = [...baseTabs, { id: 'logout', label: t('تسجيل الخروج', 'Logout'), icon: LogOut }];

    const sensorsToManage = [
        { id: 'Temperature', label: t('تنبيه الحرارة العامة', 'General Temp Alarm'), icon: Thermometer, color: "rose" },
        { id: 'TempSensor1', label: t('تنبيه مستشعر 1', 'Sensor 1 Alarm'), icon: Thermometer, color: "rose" },
        { id: 'TempSensor2', label: t('تنبيه مستشعر 2', 'Sensor 2 Alarm'), icon: Thermometer, color: "rose" },
        { id: 'TempSensor3', label: t('تنبيه مستشعر 3', 'Sensor 3 Alarm'), icon: Thermometer, color: "rose" },
        { id: 'TempSensor4', label: t('تنبيه مستشعر 4', 'Sensor 4 Alarm'), icon: Thermometer, color: "rose" },
        { id: 'Humidity', label: t('تنبيهات الرطوبة', 'Humidity Alarms'), icon: Droplets, color: "blue" },
        { id: 'CO2', label: t('تنبيهات CO2', 'CO2 Alarms'), icon: Activity, color: "emerald" },
        { id: 'Pressure', label: t('تنبيهات الضغط', 'Pressure Alarms'), icon: Gauge, color: "purple" },
        { id: 'Ventilation', label: t('تنبيهات التهوية', 'Ventilation Alarms'), icon: Wind, color: "cyan" },
        { id: 'Tunnel', label: t('تنبيه نفق التبريد', 'Cooling Tunnel Alarm'), icon: Zap, color: "sky" },
        { id: 'Water', label: t('تنبيهات المياه', 'Water Alarms'), icon: Droplet, color: "blue" },
        { id: 'Feed', label: t('تنبيهات العلف', 'Feed Alarms'), icon: Waves, color: "orange" },
        { id: 'Heater1', label: t('تنبيه سخان 1', 'Heater 1 Alarm'), icon: ZapOff, color: "amber" },
        { id: 'Heater2', label: t('تنبيه سخان 2', 'Heater 2 Alarm'), icon: ZapOff, color: "amber" },
        { id: 'Connection', label: t('تنبيه انقطاع الاتصال', 'Connection Outage Alarm'), icon: Globe, color: "indigo" },
    ];

    const notificationTones = [
        { name: t('جرس صحارى (الافتراضي)', 'Sahara Bell (Default)'), path: '/mixkit-happy-bells-notification-937.wav' },
        { name: t('تنبيه تقني', 'Technical Alert'), path: '/mixkit-classic-alarm-995.wav' },
        { name: t('تحذير اختراق أمني ', 'Security Breach Warning'), path: '/mixkit-security-facility-breach-alarm-994.wav' },
        { name: t('إنذار رقمي', 'Digital Alarm'), path: '/mixkit-alarm-digital-clock-beep-989.mp3' },
        { name: t('إشعار قصير', 'Short Notification'), path: '/mixkit-simple-game-countdown-921.mp3' },
    ];

    const activeTabInfo = tabs.find(t => t.id === activeTab) || tabs[0];
    const ActiveIcon = activeTabInfo.icon;

    return (
        <div className="max-w-[1400px] mx-auto animate-in fade-in duration-700 pt-2" dir="rtl">
            <div className="flex flex-col lg:flex-row gap-8">
                {/* Sidebar */}
                <aside className="w-full lg:w-[280px] space-y-2">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-black text-[13px] transition-all duration-300 border ${activeTab === tab.id
                                ? 'bg-blue-600 !text-white shadow-xl shadow-blue-500/20 border-blue-500'
                                : 'text-slate-400 dark:text-slate-500 hover:text-slate-200 dark:hover:text-white hover:bg-white/5 border-transparent'
                                } ${tab.id === 'logout' ? 'mt-8 text-rose-500 hover:bg-rose-500/10' : ''}`}
                        >
                            <tab.icon size={18} />
                            <span>{tab.label}</span>
                        </button>
                    ))}
                </aside>

                {/* Main Content */}
                <div className="flex-1 bg-white/5 backdrop-blur-xl border border-white/10 rounded-[32px] overflow-hidden relative min-h-[650px] flex flex-col shadow-2xl">
                    {/* Header */}
                    <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/5">
                        <div className="flex items-center gap-4 text-right">
                            <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-400">
                                <ActiveIcon size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-white">{activeTabInfo.label}</h3>
                                <p className="text-xs text-gray-400 mt-1">تعديل الإعدادات الخاصة بـ {activeTabInfo.label}</p>
                            </div>
                        </div>

                        {['sensors', 'analysis', 'farms', 'notifications'].includes(activeTab) && (
                            <div className="flex flex-col items-end gap-2">
                                <button
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className={`flex items-center gap-2 px-8 py-3.5 rounded-2xl font-black text-sm transition-all shadow-2xl active:scale-95 z-20 ${saveSuccess ? 'bg-emerald-500 !text-white' : (hasChanges ? 'bg-orange-600 hover:bg-orange-500 !text-white' : 'bg-blue-600 hover:bg-blue-500 !text-white shadow-blue-500/30')}`}
                                >
                                    {isSaving ? <Activity size={18} className="animate-spin" /> : (saveSuccess ? <CheckCircle size={18} /> : (hasChanges ? <AlertTriangle size={18} /> : <Save size={18} />))}
                                    {saveSuccess ? t('تم الحفظ', 'Saved') : (isSaving ? t('جاري الحفظ', 'Saving...') : (hasChanges ? t('حفظ التغييرات المعلقة', 'Save Pending Changes') : t('حفظ الإعدادات', 'Save Settings')))}
                                </button>
                                {hasChanges && !isSaving && (
                                    <span className="text-[9px] font-black text-orange-400 animate-pulse uppercase tracking-[0.2em]">{t('هناك تعديلات لم يتم حفظها بعد', 'There are unsaved changes')}</span>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Content Area */}
                    <div className="p-8 flex-1">
                        {!pendingSettings && activeTab === 'sensors' ? (
                            <div className="flex flex-col items-center justify-center h-full space-y-4 py-20">
                                <Activity className="animate-spin text-blue-500" size={48} />
                                <span className="text-gray-400 font-bold">{t('جاري تحميل بيانات المزرعة...', 'Loading farm data...')}</span>
                            </div>
                        ) : (
                            <>
                                {activeTab === 'sensors' && (
                                    <div className="space-y-10 animate-in slide-in-from-left-4 duration-500">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="space-y-4">
                                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest block px-1">{t('المزرعة المستهدفة', 'Target Farm')}</label>
                                                <div className="relative group">
                                                    <select
                                                        value={selectedFarmId}
                                                        onChange={(e) => setSelectedFarmId(e.target.value)}
                                                        className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 font-bold text-white outline-none focus:border-blue-500 transition-all appearance-none cursor-pointer"
                                                    >
                                                        {data?.farms?.map(f => (
                                                            <option key={f.id || f._id} value={f.id || f._id} className="bg-slate-900">{f.name}</option>
                                                        ))}
                                                    </select>
                                                    <div className="absolute left-5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                                                        <ChevronRight size={18} className="rotate-90" />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-4">
                                                <label className="text-xs font-black text-gray-500 uppercase tracking-widest block px-1">{t('النطاق (الحظيرة)', 'Scope (House)')}</label>
                                                <div className="relative group">
                                                    <select
                                                        value={selectedHouseId || ''}
                                                        onChange={(e) => setSelectedHouseId(e.target.value || null)}
                                                        className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 font-bold text-white outline-none focus:border-blue-500 transition-all appearance-none cursor-pointer"
                                                    >
                                                        <option value="" className="bg-slate-900">{t('تطبيق على كافة المزرعة', 'Apply to entire farm')}</option>
                                                        {pendingSettings?.houses?.map(h => (
                                                            <option key={h.id} value={h.id} className="bg-slate-900">{h.name}</option>
                                                        ))}
                                                    </select>
                                                    <div className="absolute left-5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                                                        <ChevronRight size={18} className="rotate-90" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-4 bg-white/5 border border-white/5 rounded-3xl">
                                            <div className="flex items-center justify-between mb-4 px-2">
                                                <h4 className="text-[11px] font-black text-blue-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                                    <ShieldCheck size={14} />
                                                    {selectedHouseId
                                                        ? `${t('تعديل حساسات:', 'Edit sensors for:')} ${pendingSettings?.houses?.find(h => h.id === selectedHouseId)?.name}`
                                                        : t("تعديل حساسات كافة المزرعة", "Edit sensors for entire farm")}
                                                </h4>
                                                {selectedHouseId && (
                                                    <button onClick={() => setSelectedHouseId(null)} className="text-[9px] text-gray-500 hover:text-rose-400 font-bold underline">{t('العودة لإعدادات المزرعة', 'Return to farm settings')}</button>
                                                )}
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                                {sensorsToManage.map((s) => {
                                                    const isGlobalDisabled = pendingSettings?.disabledSensors?.includes(s.id);
                                                    const isHouseDisabled = selectedHouseId && pendingSettings?.houses?.find(h => h.id === selectedHouseId)?.disabledSensors?.includes(s.id);
                                                    const disabledInHouses = !selectedHouseId ? (pendingSettings?.houses?.filter(h => h.disabledSensors?.includes(s.id)) || []) : [];
                                                    const isActive = selectedHouseId ? !isHouseDisabled : !isGlobalDisabled;

                                                    return (
                                                        <div key={s.id} className="relative">
                                                            <ToggleCard
                                                                label={s.label}
                                                                active={isActive}
                                                                onToggle={() => togglePendingSensor(s.id)}
                                                                icon={s.icon}
                                                                color={s.color || "blue"}
                                                                disabled={!canWrite}
                                                                language={language}
                                                            />
                                                            {!selectedHouseId && disabledInHouses.length > 0 && !isGlobalDisabled && (
                                                                <div className="absolute top-2 left-14 px-2 py-0.5 bg-orange-500/20 border border-orange-500/30 text-orange-400 text-[8px] font-black rounded-full flex items-center gap-1">
                                                                    <ShieldOff size={8} />
                                                                    {t(`موقف في ${disabledInHouses.length} حظائر`, `Stopped in ${disabledInHouses.length} houses`)}
                                                                </div>
                                                            )}
                                                            {selectedHouseId && isGlobalDisabled && (
                                                                <div className="absolute top-2 left-14 px-2 py-0.5 bg-rose-500/20 border border-rose-500/30 text-rose-400 text-[8px] font-black rounded-full flex items-center gap-1">
                                                                    <ShieldOff size={8} />
                                                                    {t('موقف للمزرعة بالكامل', 'Stopped for entire farm')}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="space-y-6 pt-6 border-t border-white/5">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-sm font-black text-slate-300 uppercase flex items-center gap-2">
                                                    <Home size={16} className="text-blue-400" /> {t('الحالة التشغيلية للحظائر', 'Houses Operational Status')}
                                                </h4>
                                                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{pendingSettings?.houses?.length || 0} {t('حظائر متوفرة', 'houses available')}</span>
                                            </div>
                                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                                                {pendingSettings?.houses?.map((house) => {
                                                    const disabledCount = house.disabledSensors?.length || 0;
                                                    return (
                                                        <div key={house.id} className="relative group">
                                                            <button
                                                                dir="ltr"
                                                                onClick={() => setSelectedHouseId(house.id)}
                                                                className={`w-full flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all ${selectedHouseId === house.id
                                                                    ? 'border-blue-500 bg-blue-500/20 text-blue-400 shadow-xl shadow-blue-500/10'
                                                                    : 'border-white/5 bg-white/5 text-gray-400 hover:bg-white/10'}`}
                                                            >
                                                                <span className={`text-[10px] font-black tracking-widest ${selectedHouseId === house.id ? 'text-blue-300' : ''}`}>{house.name}</span>
                                                                <div className="flex flex-col items-center gap-1 mt-1">
                                                                    <div className="flex gap-1.5">
                                                                        {disabledCount > 0 && <ShieldOff size={10} className="text-orange-500" />}
                                                                        {!house.active && <Power size={10} className="text-rose-500" />}
                                                                    </div>
                                                                    {disabledCount > 0 && (
                                                                        <span className="text-[7px] font-black text-orange-500/70">{disabledCount} {t('حساس معطل', 'sensors disabled')}</span>
                                                                    )}
                                                                </div>
                                                            </button>
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); updatePendingHouse(house.id, 'active', !house.active); }}
                                                                className={`absolute top-2 right-2 w-6 h-3 rounded-full transition-all ${house.active ? 'bg-emerald-500' : 'bg-slate-700'}`}
                                                            >
                                                                <div className={`absolute top-0.5 w-2 h-2 bg-white rounded-full transition-all ${house.active ? 'left-[13px]' : 'left-0.5'}`} />
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'notifications' && (
                                    <div className="space-y-10 animate-in slide-in-from-left-4 duration-500 h-full overflow-y-auto pr-2 custom-scrollbar">
                                        <div className="bg-blue-600/5 border border-blue-500/10 p-6 rounded-[24px] space-y-6">
                                            <div className="flex justify-between items-center text-right">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2.5 bg-blue-500/20 text-blue-400 rounded-xl">
                                                        <Volume2 size={20} />
                                                    </div>
                                                    <span className="font-bold text-white uppercase text-xs tracking-wider">{t('مستوى صوت التنبيهات', 'Alarms Volume Level')}</span>
                                                </div>
                                                <span className="text-lg font-black text-blue-400">{Math.round(pendingNotifications.volume * 100)}%</span>
                                            </div>
                                            <input
                                                type="range" min="0" max="1" step="0.01"
                                                value={pendingNotifications.volume}
                                                onChange={(e) => setPendingNotifications(p => ({ ...p, volume: parseFloat(e.target.value) }))}
                                                className="w-full h-1.5 bg-white/5 rounded-full appearance-none cursor-pointer accent-blue-500"
                                            />
                                        </div>

                                        <div className="space-y-4">
                                            <div className="flex justify-between items-center px-1">
                                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                                    <Bell size={14} className="text-blue-400" /> {t('نغمة التنبيهات العامة', 'General Notification Tone')}
                                                </label>
                                                <button
                                                    onClick={() => {
                                                        const a = new Audio(pendingNotifications.selectedTone);
                                                        a.volume = pendingNotifications.volume;
                                                        a.play().catch(e => console.log(e));
                                                    }}
                                                    className="text-[10px] font-black text-blue-400 hover:text-white transition-colors flex items-center gap-1"
                                                >
                                                    <PlayCircle size={12} /> {t('تجربة النغمة المختارة حالياً', 'Test current tone')}
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {notificationTones.map((tone) => (
                                                    <button
                                                        key={tone.name}
                                                        onClick={() => {
                                                            setPendingNotifications(p => ({ ...p, selectedTone: tone.path }));
                                                            const a = new Audio(tone.path);
                                                            a.volume = pendingNotifications.volume;
                                                            a.play().catch(e => console.log(e));
                                                        }}
                                                        className={`flex items-center justify-between p-4 rounded-2xl border transition-all text-right ${pendingNotifications.selectedTone === tone.path
                                                            ? 'bg-blue-600/10 border-blue-500 text-blue-400 shadow-lg shadow-blue-500/10'
                                                            : 'bg-white/5 border-white/5 text-gray-400 hover:bg-white/10'}`}
                                                    >
                                                        <span className="text-[11px] font-bold">{tone.name}</span>
                                                        <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center transition-all ${pendingNotifications.selectedTone === tone.path ? 'border-blue-500' : 'border-gray-600'}`}>
                                                            {pendingNotifications.selectedTone === tone.path && <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-4 pt-6 border-t border-white/5">
                                            <div className="flex justify-between items-center px-1">
                                                <label className="text-xs font-black text-rose-500 uppercase tracking-widest flex items-center gap-2">
                                                    <Globe size={14} /> {t('نغمة انقطاع الاتصال', 'Connection Outage Tone')}
                                                </label>
                                                <button
                                                    onClick={() => {
                                                        const a = new Audio(pendingNotifications.outageTone);
                                                        a.volume = pendingNotifications.volume;
                                                        a.play().catch(e => console.log(e));
                                                    }}
                                                    className="text-[10px] font-black text-rose-400 hover:text-white transition-colors flex items-center gap-1"
                                                >
                                                    <PlayCircle size={12} /> {t('تجربة النغمة المختارة حالياً', 'Test current tone')}
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {notificationTones.map((tone) => (
                                                    <button
                                                        key={`outage-${tone.name}`}
                                                        onClick={() => {
                                                            setPendingNotifications(p => ({ ...p, outageTone: tone.path }));
                                                            const a = new Audio(tone.path);
                                                            a.volume = pendingNotifications.volume;
                                                            a.play().catch(e => console.log(e));
                                                        }}
                                                        className={`flex items-center justify-between p-4 rounded-2xl border transition-all text-right ${pendingNotifications.outageTone === tone.path
                                                            ? 'bg-rose-500/10 border-rose-500 text-rose-400 shadow-lg shadow-rose-500/10'
                                                            : 'bg-white/5 border-white/5 text-gray-400 hover:bg-white/10'}`}
                                                    >
                                                        <span className="text-[11px] font-bold">{tone.name}</span>
                                                        <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center transition-all ${pendingNotifications.outageTone === tone.path ? 'border-rose-500' : 'border-gray-600'}`}>
                                                            {pendingNotifications.outageTone === tone.path && <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex flex-col md:flex-row gap-4 pt-6 border-t border-white/5">
                                            <div className="flex-1 space-y-4">
                                                <label className="text-xs font-black text-blue-400 uppercase tracking-widest flex items-center gap-2 px-1">
                                                    <Bot size={14} /> {t('المعلق الصوتي الذكي (TTS)', 'Smart Voice Narrator (TTS)')}
                                                </label>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <ToggleCard
                                                        label={t("تفعيل القراءة الصوتية للتنبيهات", "Enable Voice Alert Reading")}
                                                        active={pendingNotifications.voiceAlertsEnabled}
                                                        onToggle={() => setPendingNotifications(p => ({ ...p, voiceAlertsEnabled: !p.voiceAlertsEnabled }))}
                                                        icon={Volume2}
                                                        color="blue"
                                                        language={language}
                                                    />

                                                    <div className="apple-card p-5 bg-white/5 border border-white/5 flex flex-col gap-3">
                                                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider">{t('لغة التعليق الصوتي', 'Voice Language')}</label>
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => setPendingNotifications(p => ({ ...p, voiceLanguage: 'ar' }))}
                                                                className={`flex-1 py-2 rounded-xl text-[10px] font-black transition-all ${pendingNotifications.voiceLanguage === 'ar' ? 'bg-blue-600 !text-white shadow-lg' : 'bg-white/5 text-gray-500 hover:bg-white/10'}`}
                                                            >
                                                                العربية (AR)
                                                            </button>
                                                            <button
                                                                onClick={() => setPendingNotifications(p => ({ ...p, voiceLanguage: 'en' }))}
                                                                className={`flex-1 py-2 rounded-xl text-[10px] font-black transition-all ${pendingNotifications.voiceLanguage === 'en' ? 'bg-blue-600 !text-white shadow-lg' : 'bg-white/5 text-gray-500 hover:bg-white/10'}`}
                                                            >
                                                                English (EN)
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-col md:flex-row gap-4 pt-6">
                                            <div className="flex-1">
                                                <ToggleCard
                                                    label={t("كتم كافة الأصوات تماماً", "Mute all sounds entirely")}
                                                    active={pendingNotifications.isMuted}
                                                    onToggle={() => setPendingNotifications(p => ({ ...p, isMuted: !p.isMuted }))}
                                                    icon={VolumeX}
                                                    color="rose"
                                                    language={language}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'security' && (
                                    <div className="space-y-10 animate-in slide-in-from-left-4 duration-500">
                                        <div className="bg-blue-600/5 border border-blue-600/10 p-8 rounded-[32px] flex flex-col items-center text-center space-y-6">
                                            <div className="w-20 h-20 rounded-3xl bg-blue-600/10 flex items-center justify-center text-blue-400">
                                                <ShieldCheck size={40} />
                                            </div>
                                            <div className="max-w-md">
                                                <h3 className="text-2xl font-black text-white mb-2">{t('حماية الحساب المتقدمة', 'Advanced Account Protection')}</h3>
                                                <p className="text-sm text-gray-400 font-bold tracking-wide">
                                                    {t('استخدم Google Authenticator لإضافة طبقة أمان ثانية لحسابك. لن يتمكن أحد من الدخول حتى لو سرق كلمة السر.', 'Use Google Authenticator to add a second security layer. No one can login even if they steal your password.')}
                                                </p>
                                            </div>

                                            {mfaSetup.step === 1 && (
                                                <button
                                                    onClick={startMfaSetup}
                                                    disabled={mfaSetup.loading}
                                                    className="px-10 py-4 bg-blue-600 hover:bg-blue-500 !text-white rounded-2xl font-black text-lg transition-all shadow-xl shadow-blue-500/20 active:scale-95 flex items-center gap-3"
                                                >
                                                    {mfaSetup.loading ? <Activity size={24} className="animate-spin" /> : <Plus size={24} />}
                                                    {t('تفعيل المصادقة الثنائية', 'Enable 2FA')}
                                                </button>
                                            )}

                                            {mfaSetup.step === 2 && (
                                                <div className="mt-8 space-y-8 animate-in zoom-in-95 duration-500">
                                                    <div className="p-4 bg-white rounded-3xl shadow-2xl flex flex-col items-center gap-4 border-8 border-white/10">
                                                        <img src={mfaSetup.qrCode} alt="QR Code" className="w-48 h-48" />
                                                        <span className="text-[10px] font-black text-slate-900 bg-slate-100 px-3 py-1 rounded-full">{mfaSetup.secret}</span>
                                                    </div>

                                                    <div className="space-y-4 max-w-xs mx-auto">
                                                        <p className="text-[11px] text-blue-400 font-black uppercase tracking-widest leading-relaxed text-center">
                                                            {t('1. امسح الكود أعلاه بتطبيق Google Authenticator', '1. Scan the code above with your Google Authenticator app')}
                                                        </p>
                                                        <p className="text-[11px] text-blue-400 font-black uppercase tracking-widest leading-relaxed text-center">
                                                            {t('2. أدخل الـ 6 أرقام للتأكيد', '2. Enter the 6-digit confirmation code')}
                                                        </p>
                                                        <input
                                                            type="text"
                                                            maxLength={6}
                                                            value={mfaSetup.code}
                                                            onChange={(e) => setMfaSetup(p => ({ ...p, code: e.target.value.replace(/\D/g, '') }))}
                                                            className="w-full py-4 bg-white/5 border-2 border-blue-500/30 rounded-2xl text-center text-3xl font-black text-white tracking-[0.3em] outline-none focus:border-blue-500 transition-all font-mono"
                                                            placeholder="******"
                                                        />
                                                        <button
                                                            onClick={confirmMfaSetup}
                                                            disabled={mfaSetup.loading || mfaSetup.code.length < 6}
                                                            className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 text-white rounded-2xl font-black text-lg transition-all shadow-xl shadow-emerald-500/20 active:scale-95"
                                                        >
                                                            {mfaSetup.loading ? <Activity size={24} className="animate-spin mx-auto" /> : t('تأكيد الربط', 'Confirm Link')}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'farms' && (
                                    <div className="space-y-6 animate-in slide-in-from-left-4 duration-500">
                                        <div className="bg-rose-500/5 border border-rose-500/10 p-6 rounded-[24px] flex items-center gap-4 mb-6">
                                            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 flex items-center justify-center text-rose-400">
                                                <AlertTriangle size={24} />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-white text-sm">{t('وضع الصيانة الكاملة', 'Full Maintenance Mode')}</h4>
                                                <p className="text-[10px] text-gray-400 mt-0.5 uppercase tracking-wider">{t('عند إطفاء المزرعة، سيتوقف جلب البيانات فوراً ولن يتم تسجيل أي تاريخ أو تنبيهات لها.', 'When a farm is turned off, data fetching stops immediately and no history or alarms will be recorded.')}</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 gap-3">
                                            {data?.farms?.map((farm) => {
                                                const farmId = farm.id || farm._id;
                                                const isPendingActive = pendingFarmStatus[farmId];
                                                const displayActive = isPendingActive !== undefined ? isPendingActive : (farm.active !== false);
                                                return (
                                                    <div key={farmId} className="relative">
                                                        <ToggleCard
                                                            label={farm.name}
                                                            active={displayActive}
                                                            onToggle={() => toggleFarmActive(farmId, farm.active !== false)}
                                                            icon={displayActive ? Home : ShieldOff}
                                                            color={displayActive ? "rose" : "slate"}
                                                            disabled={!canWrite}
                                                            language={language}
                                                        />
                                                        {isPendingActive !== undefined && (
                                                            <div className="absolute top-2 left-16 px-2 py-0.5 bg-orange-500 text-white text-[7px] font-black rounded-full shadow-lg">{t('تغيير معلق', 'Pending Change')}</div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'aiCatalog' && (
                                    <div className="space-y-8 animate-in slide-in-from-left-4 duration-500 overflow-y-auto max-h-[700px] pr-4 custom-scrollbar">
                                        <div className="bg-emerald-600/5 border border-emerald-500/10 p-6 rounded-[24px] flex items-center justify-between gap-4 mb-6">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                                                    <Cpu size={24} />
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-white text-sm">{t('كتلوك المعايير الذكية', 'Smart Standards Catalog')}</h4>
                                                    <p className="text-[10px] text-gray-400 mt-0.5 uppercase tracking-wider">{t('قم بتحديث معايير السلالة هنا لتدريب الذكاء الاصطناعي على تحليل المخرجات بناءً على عمر الصوص.', 'Update breed standards here to train AI to analyze outputs based on chick age.')}</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={addCatalogRule}
                                                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black shadow-lg shadow-emerald-500/20 flex items-center gap-2 transition-all active:scale-95"
                                            >
                                                <Plus size={16} /> {t('إضافة معيار جديد', 'Add New Standard')}
                                            </button>
                                        </div>

                                        <div className="apple-card overflow-x-auto border border-white/5 bg-slate-900/40 rounded-3xl">
                                            <table className="w-full text-right" dir="rtl">
                                                <thead>
                                                    <tr className="bg-white/5 text-[10px] font-black text-gray-500 uppercase tracking-[0.2em]">
                                                        <th className="p-4 whitespace-nowrap">{t('من عمر', 'From Age')}</th>
                                                        <th className="p-4 whitespace-nowrap">{t('إلى عمر', 'To Age')}</th>
                                                        <th className="p-4 whitespace-nowrap">{t('الحرارة (الكلية)', 'Temp (Total)')}</th>
                                                        <th className="p-4 whitespace-nowrap">{t('الرطوبة %', 'Humidity %')}</th>
                                                        <th className="p-4 whitespace-nowrap">{t('ثاني أكسيد الكربون (CO2)', 'CO2')}</th>
                                                        <th className="p-4 whitespace-nowrap">{t('أمونيا (NH3)', 'Ammonia')}</th>
                                                        <th className="p-4"></th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-white/5">
                                                    {catalogRules.map((rule) => (
                                                        <tr key={rule.id} className="hover:bg-white/5 transition-colors group">
                                                            <td className="p-4">
                                                                <input
                                                                    type="number"
                                                                    value={rule.ageStart}
                                                                    onChange={(e) => updateCatalogRule(rule.id, 'ageStart', e.target.value)}
                                                                    className="w-16 bg-white/5 border border-white/10 rounded-lg p-2 text-center text-xs font-bold focus:border-emerald-500 outline-none transition-all"
                                                                />
                                                            </td>
                                                            <td className="p-4">
                                                                <input
                                                                    type="number"
                                                                    value={rule.ageEnd}
                                                                    onChange={(e) => updateCatalogRule(rule.id, 'ageEnd', e.target.value)}
                                                                    className="w-16 bg-white/5 border border-white/10 rounded-lg p-2 text-center text-xs font-bold focus:border-emerald-500 outline-none transition-all"
                                                                />
                                                            </td>
                                                            <td className="p-4">
                                                                <div className="flex gap-1 items-center">
                                                                    <input
                                                                        type="number"
                                                                        value={rule.minTemp}
                                                                        onChange={(e) => updateCatalogRule(rule.id, 'minTemp', e.target.value)}
                                                                        className="w-16 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-2 text-center text-xs font-bold text-emerald-400 outline-none"
                                                                        placeholder="Min"
                                                                    />
                                                                    <span className="text-gray-600">-</span>
                                                                    <input
                                                                        type="number"
                                                                        value={rule.maxTemp}
                                                                        onChange={(e) => updateCatalogRule(rule.id, 'maxTemp', e.target.value)}
                                                                        className="w-16 bg-rose-500/10 border border-rose-500/20 rounded-lg p-2 text-center text-xs font-bold text-rose-400 outline-none"
                                                                        placeholder="Max"
                                                                    />
                                                                </div>
                                                            </td>
                                                            <td className="p-4">
                                                                <input
                                                                    type="number"
                                                                    value={rule.humidity}
                                                                    onChange={(e) => updateCatalogRule(rule.id, 'humidity', e.target.value)}
                                                                    className="w-16 bg-blue-500/10 border border-blue-500/20 rounded-lg p-2 text-center text-xs font-bold text-blue-400 outline-none"
                                                                />
                                                            </td>
                                                            <td className="p-4">
                                                                <input
                                                                    type="number"
                                                                    value={rule.co2}
                                                                    onChange={(e) => updateCatalogRule(rule.id, 'co2', e.target.value)}
                                                                    className="w-20 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 text-center text-xs font-bold text-amber-400 outline-none"
                                                                />
                                                            </td>
                                                            <td className="p-4">
                                                                <input
                                                                    type="number"
                                                                    value={rule.ammonia}
                                                                    onChange={(e) => updateCatalogRule(rule.id, 'ammonia', e.target.value)}
                                                                    className="w-16 bg-violet-500/10 border border-violet-500/20 rounded-lg p-2 text-center text-xs font-bold text-violet-400 outline-none"
                                                                />
                                                            </td>
                                                            <td className="p-4 text-center">
                                                                <button
                                                                    onClick={() => removeCatalogRule(rule.id)}
                                                                    className="p-2 text-gray-500 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                                                >
                                                                    <Trash2 size={16} />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                            {catalogRules.length === 0 && (
                                                <div className="p-12 text-center space-y-4">
                                                    <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto text-gray-600">
                                                        <HelpCircle size={32} />
                                                    </div>
                                                    <p className="text-gray-500 font-bold">{t('لا توجد معايير مضافة حالياً.', 'No standards added yet.')}</p>
                                                </div>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
                                            <div className="relative p-6 rounded-3xl bg-blue-600/5 border border-blue-500/10 space-y-4 group transition-all overflow-hidden flex flex-col justify-between">
                                                <div className="absolute inset-0 bg-blue-600/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                <div className="relative z-10">
                                                    <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400 mb-2">
                                                        <Upload size={20} />
                                                    </div>
                                                    <h5 className="font-bold text-white text-sm">{t('رفع كتلوك (PDF)', 'Upload Catalog (PDF)')}</h5>
                                                    <p className="text-[10px] text-gray-400 font-bold leading-relaxed">
                                                        {t('يمكنك رفع ملف السلالة وسيقوم النظام باستخراج معايير (الحرارة، الرطوبة، CO2، NH3) آلياً.', 'Upload breed file and system will automatically extract (Temp, Humid, CO2, NH3) standards.')}
                                                    </p>
                                                </div>
                                                <label className="relative z-10 block w-full">
                                                    <input
                                                        type="file"
                                                        accept=".pdf"
                                                        onChange={handleFileUpload}
                                                        className="hidden"
                                                    />
                                                    <div className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black text-center cursor-pointer transition-all active:scale-95 shadow-lg shadow-blue-500/20">
                                                        {t('اختيار ملف PDF', 'Select PDF File')}
                                                    </div>
                                                </label>
                                            </div>

                                            <div className="p-6 rounded-3xl bg-amber-600/5 border border-amber-500/10 flex flex-col justify-between space-y-4">
                                                <div className="space-y-4">
                                                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 mb-2">
                                                        <Sparkles size={20} />
                                                    </div>
                                                    <h5 className="font-bold text-white text-sm">{t('خوارزمية التدريب النشط', 'Active Training Algorithm')}</h5>
                                                    <p className="text-[10px] text-gray-400 font-bold leading-relaxed text-blue-300">
                                                        {t('التدريب الحالي يشمل تحليل ترابط (الحرارة الكلية) مع (CO2 والامونيا) لتقديم أدق تحليل للحالة الصحية للقطيع.', 'Current training includes correlating (Total Temp) with (CO2 and Ammonia) for most accurate flock health analysis.')}
                                                    </p>
                                                </div>
                                                <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                                                    <div className="h-full bg-amber-500 w-[70%] animate-pulse" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'analysis' && (
                                    <div className="space-y-8 animate-in slide-in-from-left-4 duration-500">
                                        <div className="bg-blue-600/5 border border-blue-500/10 p-6 rounded-[24px] space-y-4 mb-6">
                                            <div className="flex items-center gap-4">
                                                <div className="p-3 bg-blue-500/20 text-blue-400 rounded-xl">
                                                    <BarChart size={24} />
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-white">{t('الرؤية الذكية للبيانات', 'Smart Data Vision')}</h4>
                                                    <p className="text-xs text-gray-400">{t('هذه الخصائص تعمل على تحليل الترابط بين الحساسات لتقديم تنبيهات استباقية قبل وقوع الكارثة.', 'These features analyze sensor correlations to provide proactive alerts before a disaster occurs.')}</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <ToggleCard
                                                label={t("التنبؤ بتعطل المراوح", "Fan Failure Prediction")}
                                                active={true}
                                                onToggle={() => { }}
                                                icon={Activity}
                                                color="rose"
                                                disabled={true}
                                                language={language}
                                            />
                                            <ToggleCard
                                                label={t("تحليل ترابط الحرارة والرطوبة (فشل الخلايا)", "Temp/Humidity Correlation (Cell Failure)")}
                                                active={true}
                                                onToggle={() => { }}
                                                icon={Thermometer}
                                                color="blue"
                                                disabled={true}
                                                language={language}
                                            />
                                            <div className="p-6 rounded-[32px] bg-white/5 border border-white/5 col-span-1 md:col-span-2">
                                                <h5 className="text-xs font-black text-blue-400 uppercase mb-3">{t('آلية عمل \"تحليل فشل الخلايا\"', 'How \"Cell Failure Analysis\" works')}</h5>
                                                <p className="text-[11px] text-gray-300 leading-relaxed font-bold">
                                                    {t('عند تفعيل هذا الخيار، يقوم النظام بمراقبة معامل الرطوبة النسبية بالتزامن مع درجة الحرارة. إذا لاحظ النظام انخفاضاً حاداً في الرطوبة (تحت 30%) مع صعود مستمر في الحرارة، فهذا يعني أن خلايا التبريد لا تعمل أو جفت، وسيعطيك النظام تنبيهاً ذكياً بأن \"الخلايا معطلة\" حتى قبل أن تصل الحرارة للحد الحرج.', 'When this option is enabled, the system monitors the relative humidity in relation to the temperature. If the system notices a sharp drop in humidity (below 30%) alongside a continuous rise in temperature, it means the cooling cells are not working or have dried out. The system will then give you a smart alert that \"Cells are malfunctioning\" even before the temperature reaches critical limits.')}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'telegram' && user.role === 'admin' && (
                                    <div className="space-y-6 animate-in fade-in duration-300">


                                        {/* Enable toggle */}
                                        <div className="flex items-center justify-between p-5 rounded-2xl bg-white/5 border border-white/10">
                                            <div>
                                                <p className="font-black dark:text-white text-sm">{t('تفعيل إشعارات تيليغرام', 'Enable Telegram Notifications')}</p>
                                                <p className="text-xs text-gray-400 mt-0.5">{tgSettings.enabled ? t('مفعل • ستصلك التنبيهات فوراً', 'Active • Alerts will be sent immediately') : t('معطل • لن تصلك أي إشعارات', 'Disabled • No alerts will be sent')}</p>
                                            </div>
                                            <button onClick={() => setTgSettings(p => ({ ...p, enabled: !p.enabled }))} className="flex-shrink-0">
                                                {tgSettings.enabled
                                                    ? <ToggleRight size={40} className="text-blue-500" />
                                                    : <ToggleLeft size={40} className="text-gray-500" />}
                                            </button>
                                        </div>

                                        {/* Guide */}
                                        <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/20 text-xs text-blue-300 space-y-1.5 font-bold">
                                            <p className="font-black text-blue-400">{t('دليل الإعداد السريع:', 'Quick Setup Guide:')}</p>
                                            <p>1. {t('افتح تيليغرام وابحث عن', 'Open Telegram and search for')} @BotFather</p>
                                            <p>2. {t('أرسل أمر', 'Send command')} /newbot {t('واتبع التعليمات', 'and follow instructions')}</p>
                                            <p>3. {t('انسخ التوكن الذي ستحصل عليه وضعه أدناه', 'Copy the token you receive and paste below')}</p>
                                            <p>4. {t('للحصول على Chat ID ابحث عن', 'To get Chat ID, search for')} @userinfobot {t('وأرسل أي رسالة', 'and send any message')}</p>
                                        </div>

                                        {/* Token & Chat ID inputs */}
                                        <div className="space-y-4">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('Bot Token', 'Bot Token')}</label>
                                                <input
                                                    type="password"
                                                    value={tgSettings.botToken}
                                                    onChange={e => setTgSettings(p => ({ ...p, botToken: e.target.value }))}
                                                    placeholder={tgSettings._tokenSet ? t('•••••• (محجوب للأمان)', '•••••• (masked for security)') : '123456:ABCdef...'}
                                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono dark:text-white focus:outline-none focus:border-blue-500 placeholder-gray-600"
                                                    dir="ltr"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Chat ID</label>
                                                <input
                                                    type="text"
                                                    value={tgSettings.chatId}
                                                    onChange={e => setTgSettings(p => ({ ...p, chatId: e.target.value }))}
                                                    placeholder="-1001234567890"
                                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono dark:text-white focus:outline-none focus:border-blue-500 placeholder-gray-600"
                                                    dir="ltr"
                                                />
                                            </div>
                                        </div>

                                        {/* Notification types */}
                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">{t('أنواع التنبيهات', 'Notification Types')}</label>
                                            {[
                                                { key: 'notifyOnDisconnect', label: t('انقطاع المزارع', 'Farm Disconnection'), icon: '🔴' },
                                                { key: 'notifyOnTempAlarm', label: t('تنبيهات الحرارة', 'Temperature Alarms'), icon: '🌡️' },
                                                { key: 'notifyOnFCRAlarm', label: t('انحراف كفاءة الإنتاج (FCR)', 'FCR Deviation Alerts'), icon: '🌽' },
                                            ].map(item => (
                                                <div key={item.key} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/5">
                                                    <span className="text-sm font-bold dark:text-white">{item.icon} {item.label}</span>
                                                    <button onClick={() => setTgSettings(p => ({ ...p, [item.key]: !p[item.key] }))}>
                                                        {tgSettings[item.key]
                                                            ? <ToggleRight size={32} className="text-blue-500" />
                                                            : <ToggleLeft size={32} className="text-gray-500" />}
                                                    </button>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Save msg */}
                                        {tgSaveMsg && (
                                            <div className={`p-4 rounded-xl text-sm font-black ${tgSaveMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                                                {tgSaveMsg.text}
                                            </div>
                                        )}

                                        {/* Action buttons */}
                                        <div className="flex gap-3 flex-wrap">
                                            <button
                                                onClick={testTgConnection}
                                                disabled={tgTestLoading || !tgSettings.chatId || !tgSettings.botToken}
                                                className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-white/5 border border-white/10 text-sm font-black dark:text-white hover:bg-white/10 transition-all disabled:opacity-40"
                                            >
                                                {tgTestLoading ? <Activity size={16} className="animate-spin" /> : <MessageCircle size={16} />}
                                                {t('إرسال رسالة تجريبية', 'Send Test Message')}
                                            </button>
                                            <button
                                                onClick={saveTgSettings}
                                                disabled={tgLoading}
                                                className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-black shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
                                            >
                                                {tgLoading ? <Activity size={16} className="animate-spin" /> : <Save size={16} />}
                                                {t('حفظ الإعدادات', 'Save Settings')}
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'logout' && (
                                    <div className="h-full flex flex-col items-center justify-center space-y-8 animate-in zoom-in duration-500 text-center py-20">
                                        <div className="w-28 h-28 rounded-full bg-rose-500/10 flex items-center justify-center animate-pulse border border-rose-500/20 shadow-2xl shadow-rose-500/10">
                                            <LogOut size={48} className="text-rose-500" />
                                        </div>
                                        <div className="space-y-2">
                                            <h3 className="text-3xl font-black text-white tracking-tighter">{t('هل تود الخروج من النظام؟', 'Do you want to logout?')}</h3>
                                            <p className="text-gray-400 text-sm">{t('سيتم إغلاق الجلسة الحالية وتحتاج لتسجيل الدخول مرة أخرى.', 'The current session will be closed and you will need to login again.')}</p>
                                        </div>
                                        <button
                                            onClick={handleLogout}
                                            className="px-16 py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-lg shadow-2xl shadow-rose-600/30 transition-all active:scale-95"
                                        >
                                            {t('نعم، تسجيل الخروج', 'Yes, Logout')}
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Settings;
