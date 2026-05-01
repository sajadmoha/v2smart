// src/pages/ManageFarms.jsx
import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { io } from 'socket.io-client';
import { Settings, Trash2, Power, Plus, Search, Filter, Clock, MapPin, Home, Edit3, MonitorPlay } from 'lucide-react';
import AlarmSettingsModal from '../components/AlarmSettingsModal';
import { useApp } from '../contexts/AppContext';

const SOCKET_URL = window.location.origin;

const ManageFarms = () => {
    const userRole = JSON.parse(localStorage.getItem('sahara_user') || '{}').role || 'viewer';
    const isAdmin = userRole === 'admin';
    const isOperator = userRole === 'operator';
    const canWrite = isAdmin || isOperator;

    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const [farms, setFarms] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('all'); // all, online, offline
    const [form, setForm] = useState({
        name: '',
        ip: '',
        username: '',
        password: '',
        type: 'standard',
        customHouseCount: 10
    });
    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);
    const [showAddForm, setShowAddForm] = useState(false);
    const [editingFarmId, setEditingFarmId] = useState(null);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedFarm, setSelectedFarm] = useState(null);

    const fetchFarms = async () => {
        try {
            const res = await api.get('/api/farms');
            setFarms(res.data);
        } catch (err) {
            console.error('Failed to fetch farms', err);
        }
    };

    useEffect(() => {
        const token = localStorage.getItem('sahara_token');
        const socket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'],
            auth: { token },
            reconnection: true,
            reconnectionAttempts: 10,
            reconnectionDelay: 1000,
            timeout: 20000
        });

        fetchFarms();
        socket.on('farmUpdate', data => {
            if (data && data.farms) {
                setFarms(data.farms);
            }
        });
        return () => socket.off('farmUpdate');
    }, []);

    const handleChange = e => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        setIsError(false);
        try {
            if (editingFarmId) {
                await api.put(`/api/farms/${editingFarmId}`, {
                    name: form.name,
                    ip: form.ip,
                    username: form.username,
                    password: form.password,
                    type: form.type,
                    apiBasePath: form.apiBasePath
                });
                setMessage(t('✅ تم تعديل المزرعة بنجاح', '✅ Farm updated successfully'));
            } else {
                await api.post('/api/farms', form);
                setMessage(t('✅ تم إضافة المزرعة بنجاح', '✅ Farm added successfully'));
            }
            setIsError(false);
            setForm({ name: '', ip: '', username: '', password: '', type: 'standard', customHouseCount: 10 });
            setShowAddForm(false);
            setEditingFarmId(null);
            fetchFarms();
            setTimeout(() => setMessage(''), 3000);
        } catch (err) {
            console.error(err);
            const errMsg = err.response?.data?.error || err.message || t(editingFarmId ? 'فشل تعديل المزرعة' : 'فشل إضافة المزرعة', editingFarmId ? 'Failed to update farm' : 'Failed to add farm');
            setMessage(`⚠️ ${errMsg}`);
            setIsError(true);
        }
    };

    const handleEditClick = (farm) => {
        setForm({
            name: farm.name || '',
            ip: farm.ip || '',
            username: farm.username || '',
            password: '',
            type: farm.type || 'standard',
            customHouseCount: farm.houses?.length || 10
        });
        setEditingFarmId(farm.id || farm._id);
        setShowAddForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const [isToggling, setIsToggling] = useState(null);

    const toggleFarm = async (id) => {
        if (isToggling) return;
        setIsToggling(id);
        try {
            await api.put(`/api/farms/${id}/toggle`);
            await fetchFarms();
        } catch (err) {
            console.error(err);
        } finally {
            setIsToggling(null);
        }
    };

    const deleteFarm = async (id, name) => {
        if (!window.confirm(t(`هل أنت متأكد من حذف المزرعة "${name}"؟`, `Are you sure you want to delete the farm "${name}"?`))) return;

        try {
            await api.delete(`/api/farms/${id}`);
            setMessage(t('✅ تم حذف المزرعة بنجاح', '✅ Farm deleted successfully'));
            setIsError(false);
            fetchFarms();
            setTimeout(() => setMessage(''), 3000);
        } catch (err) {
            console.error(err);
            setMessage(t('❌ فشل حذف المزرعة', '❌ Failed to delete farm'));
            setIsError(true);
        }
    };

    const openSettings = (farm) => {
        setSelectedFarm(farm);
        setIsModalOpen(true);
    };

    const handleSaveConfig = async (farmId, newConfig) => {
        try {
            await api.put(`/api/farms/${farmId}/config`, { alarmConfig: newConfig });
            setIsModalOpen(false);
            setMessage(t('✅ تم تحديث إعدادات التنبيهات بنجاح', '✅ Alarm settings updated successfully'));
            setIsError(false);
            setTimeout(() => setMessage(''), 3000);
        } catch (err) {
            console.error(err);
            setMessage(t('❌ فشل تحديث الإعدادات', '❌ Failed to update settings'));
            setIsError(true);
        }
    };

    // Filter and search logic
    const filteredFarms = farms.filter(farm => {
        const matchesSearch = farm.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            farm.ip?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesFilter = filterStatus === 'all' ||
            (filterStatus === 'online' && farm.connectionStatus === 'connected') ||
            (filterStatus === 'offline' && farm.connectionStatus === 'disconnected');
        return matchesSearch && matchesFilter;
    });

    // Format last seen time
    const formatLastSeen = (lastSeen) => {
        if (!lastSeen) return t('غير متوفر', 'N/A');
        const now = new Date();
        const lastSeenDate = new Date(lastSeen);
        const diffMs = now - lastSeenDate;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return t('الآن', 'Just now');
        if (diffMins < 60) return t(`منذ ${diffMins} دقيقة`, `Since ${diffMins}m`);
        if (diffHours < 24) return t(`منذ ${diffHours} ساعة`, `Since ${diffHours}h`);
        return t(`منذ ${diffDays} يوم`, `Since ${diffDays}d`);
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-700">

            {/* Notification Area */}
            {message && (
                <div className={`fixed bottom-8 right-8 z-[200] px-6 py-4 rounded-3xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right duration-500 ${isError ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'}`}>
                    {message}
                </div>
            )}

            {/* Search and Filter Bar */}
            <div className="bg-white/50 dark:bg-white/5 backdrop-blur-xl p-6 rounded-3xl border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none">
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    {/* Search */}
                    <div className="relative flex-1 max-w-md">
                        <Search className={`absolute ${language === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-400`} size={20} />
                        <input
                            type="text"
                            placeholder={t("ابحث عن مزرعة...", "Search for a farm...")}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className={`w-full h-12 ${language === 'ar' ? 'pr-12 pl-4 text-right' : 'pl-12 pr-4 text-left'} bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-slate-400 shadow-sm dark:shadow-none`}
                        />
                    </div>

                    {/* Filter Buttons */}
                    <div className="flex gap-2">
                        <button
                            onClick={() => setFilterStatus('all')}
                            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${filterStatus === 'all'
                                ? 'bg-blue-500 text-white'
                                : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-white/10'
                                }`}
                        >
                            {t('الكل', 'All')} ({farms.length})
                        </button>
                        <button
                            onClick={() => setFilterStatus('online')}
                            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${filterStatus === 'online'
                                ? 'bg-emerald-500 text-white'
                                : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-white/10'
                                }`}
                        >
                            {t('متصل', 'Online')} ({farms.filter(f => f.connectionStatus === 'connected').length})
                        </button>
                        <button
                            onClick={() => setFilterStatus('offline')}
                            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${filterStatus === 'offline'
                                ? 'bg-rose-500 text-white'
                                : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-white/10'
                                }`}
                        >
                            {t('مفصول', 'Offline')} ({farms.filter(f => f.connectionStatus === 'disconnected').length})
                        </button>
                    </div>

                    {/* Add Farm Button */}
                    {canWrite && (
                        <button
                            onClick={() => {
                                setEditingFarmId(null);
                                setForm({ name: '', ip: '', username: '', password: '', type: 'standard', customHouseCount: 10 });
                                setShowAddForm(!showAddForm);
                            }}
                            className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-2xl font-bold flex items-center gap-2 transition-all"
                        >
                            <Plus size={20} />
                            {t('إضافة مزرعة', 'Add Farm')}
                        </button>
                    )}
                </div>
            </div>

            {/* Add Farm Form (Collapsible) */}
            {showAddForm && (
                <div className="bg-white/50 dark:bg-white/5 backdrop-blur-xl p-8 rounded-3xl border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none animate-in slide-in-from-top duration-300">
                    <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-6 flex items-center gap-3">
                        {editingFarmId ? <Edit3 className="text-blue-500" size={24} /> : <Plus className="text-blue-500" size={24} />}
                        {editingFarmId ? t('تعديل المزرعة', 'Edit Farm') : t('إضافة مزرعة جديدة', 'Add New Farm')}
                    </h3>
                    <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider block">{t('اسم المزرعة', 'Farm Name')}</label>
                            <input
                                className={`w-full h-12 px-4 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-gray-900 dark:text-white ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                placeholder={t("مزرعة صحارى 01", "Sahara Farm 01")}
                                name="name"
                                value={form.name}
                                onChange={handleChange}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider block">{t('عنوان الـ IP', 'IP Address')}</label>
                            <input
                                className="w-full h-12 px-4 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-gray-900 dark:text-white font-mono"
                                placeholder="10.0.0.XX"
                                name="ip"
                                value={form.ip}
                                onChange={handleChange}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider block">{t('المستخدم', 'Username')}</label>
                            <input
                                className={`w-full h-12 px-4 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none rounded-xl outline-none transition-all text-gray-900 dark:text-white ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                name="username"
                                value={form.username}
                                onChange={handleChange}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider block">{t('كلمة السر', 'Password')}</label>
                            <input
                                type="password"
                                className={`w-full h-12 px-4 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none rounded-xl outline-none transition-all text-gray-900 dark:text-white ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                name="password"
                                value={form.password}
                                onChange={handleChange}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider block">{t('فئة المزرعة', 'Farm Category')}</label>
                            <select
                                className={`w-full h-12 px-4 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-gray-900 dark:text-white ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                name="type"
                                value={form.type}
                                onChange={handleChange}
                            >
                                <option value="standard" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('تسمين (16 حظيرة)', 'Broiler (16 Houses)')}</option>
                                <option value="breeding" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('أمهات (8 حظائر)', 'Breeder (8 Houses)')}</option>
                                <option value="grandparents" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('جدود (3 حظائر)', 'Grandparent (3 Houses)')}</option>
                                <option value="manual" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('إعداد يدوي (عدد مخصص)', 'Manual (Custom)')}</option>
                                <option value="vnc" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('مراقبة VNC (١٦ حظيرة لايف)', 'VNC Live (16 Houses)')}</option>
                            </select>
                        </div>

                        {form.type === 'manual' && (
                            <div className="space-y-2 animate-in slide-in-from-top duration-300">
                                <label className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider block">{t('عدد الحظائر', 'House Count')}</label>
                                <input
                                    type="number"
                                    className={`w-full h-12 px-4 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-gray-900 dark:text-white ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                    name="customHouseCount"
                                    value={form.customHouseCount}
                                    onChange={handleChange}
                                    min="1"
                                    max="50"
                                />
                            </div>
                        )}

                        <div className="md:col-span-2 flex gap-4">
                            <button type="submit" className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-md">
                                {editingFarmId ? t('حفظ التعديلات', 'Save Changes') : t('حفظ المزرعة', 'Save Farm')}
                            </button>
                            <button type="button" onClick={() => { setShowAddForm(false); setEditingFarmId(null); }} className="px-6 h-12 bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-600 dark:text-white font-bold rounded-xl transition-all">
                                {t('إلغاء', 'Cancel')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Farms Table */}
            <div className="bg-white/50 dark:bg-white/5 backdrop-blur-xl rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-sm dark:shadow-none">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-transparent">
                                <th className={`text-${language === 'ar' ? 'right' : 'left'} px-6 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider`}>{t('المزرعة', 'Farm')}</th>
                                <th className={`text-${language === 'ar' ? 'right' : 'left'} px-6 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider`}>{t('العنوان', 'Address')}</th>
                                <th className={`text-${language === 'ar' ? 'right' : 'left'} px-6 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider`}>{t('الحالة', 'Status')}</th>
                                <th className={`text-${language === 'ar' ? 'right' : 'left'} px-6 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider`}>{t('آخر اتصال', 'Last Seen')}</th>
                                <th className={`text-${language === 'ar' ? 'right' : 'left'} px-6 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider`}>{t('الحظائر', 'Houses')}</th>
                                <th className={`text-${language === 'ar' ? 'right' : 'left'} px-6 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider`}>{t('المستشعرات', 'Sensors')}</th>
                                <th className="text-center px-6 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">{t('الإجراءات', 'Actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5 bg-white/30 dark:bg-transparent">
                            {filteredFarms.length === 0 && (
                                <tr>
                                    <td colSpan="7" className="text-center py-16 text-gray-500 dark:text-slate-400">
                                        {searchTerm || filterStatus !== 'all' ? t('لا توجد نتائج', 'No results found') : t('لا توجد مزارع', 'No farms available')}
                                    </td>
                                </tr>
                            )}
                            {filteredFarms.map(f => (
                                <tr key={f.id || f._id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                                    {/* Farm Name */}
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${f.active ? (f.type === 'vnc' ? 'bg-purple-500 text-white shadow-sm' : 'bg-blue-500 text-white shadow-sm') : 'bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-slate-500'
                                                }`}>
                                                {f.type === 'vnc' ? <MonitorPlay size={18} /> : <Home size={18} />}
                                            </div>
                                            <div>
                                                <div className="text-sm font-bold text-gray-900 dark:text-white">{f.name}</div>
                                                <div className="text-xs text-gray-500 dark:text-slate-400">
                                                    {f.type === 'breeding' ? t('أمهات', 'Breeder') : f.type === 'vnc' ? t('مراقبة عن بعد', 'VNC Monitor') : t('تسمين', 'Broiler')}
                                                </div>
                                            </div>
                                        </div>
                                    </td>

                                    {/* IP Address */}
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-slate-400 font-mono">
                                            <MapPin size={14} />
                                            {f.ip || 'Local'}
                                        </div>
                                    </td>

                                    {/* Status */}
                                    <td className="px-6 py-4">
                                        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${f.connectionStatus === 'connected'
                                            ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                                            : 'bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'
                                            }`}>
                                            <div className={`w-2 h-2 rounded-full ${f.connectionStatus === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                                                }`} />
                                            {f.connectionStatus === 'connected' ? t('متصل', 'Online') : t('مفصول', 'Offline')}
                                        </div>
                                    </td>

                                    {/* Last Seen */}
                                    <td className="px-6 py-4">
                                        {f.connectionStatus === 'disconnected' ? (
                                            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-slate-400">
                                                <Clock size={14} />
                                                {formatLastSeen(f.lastSeen)}
                                            </div>
                                        ) : (
                                            <span className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">{t('نشط الآن', 'Active Now')}</span>
                                        )}
                                    </td>

                                    {/* Houses */}
                                    <td className="px-6 py-4">
                                        <span className="text-sm font-bold text-gray-900 dark:text-white">{f.houses?.length || 0}</span>
                                    </td>

                                    {/* Sensors */}
                                    <td className="px-6 py-4">
                                        <span className="text-sm font-bold text-gray-900 dark:text-white">{(f.houses?.length || 0) * 4}+</span>
                                    </td>

                                    {/* Actions */}
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-center gap-2">
                                            {canWrite && (
                                                <>
                                                    <button
                                                        onClick={() => {
                                                            const latestFarm = farms.find(farm => (farm.id || farm._id) === (f.id || f._id));
                                                            openSettings(latestFarm || f);
                                                        }}
                                                        className="p-2 bg-gray-100 dark:bg-white/5 hover:bg-blue-100 dark:hover:bg-blue-500 text-gray-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white rounded-lg transition-all"
                                                        title={t("ضبط التنبيهات", "Alarm Settings")}
                                                    >
                                                        <Settings size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => toggleFarm(f.id || f._id)}
                                                        disabled={isToggling === (f.id || f._id)}
                                                        className={`p-2 rounded-lg transition-all ${f.active
                                                            ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-500 dark:text-rose-400 hover:bg-rose-500 hover:text-white border border-rose-100 dark:border-transparent'
                                                            : 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white border border-emerald-100 dark:border-transparent'
                                                            }`}
                                                        title={f.active ? t('تعطيل', 'Disable') : t('تفعيل', 'Enable')}
                                                    >
                                                        <Power size={16} className={isToggling === (f.id || f._id) ? 'animate-spin' : ''} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleEditClick(f)}
                                                        className="p-2 bg-gray-100 dark:bg-white/5 hover:bg-blue-100 dark:hover:bg-blue-500 text-gray-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white rounded-lg transition-all"
                                                        title={t("تعديل", "Edit")}
                                                    >
                                                        <Edit3 size={16} />
                                                    </button>
                                                </>
                                            )}
                                            {isAdmin && (
                                                <button
                                                    onClick={() => deleteFarm(f.id || f._id, f.name)}
                                                    className="p-2 bg-gray-100 dark:bg-white/5 hover:bg-rose-100 dark:hover:bg-red-500 text-gray-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-white rounded-lg transition-all"
                                                    title={t("حذف المزرعة", "Delete Farm")}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                            {!canWrite && <span className="text-[10px] text-gray-500 dark:text-slate-600">{t('للقراءة فقط', 'Read-only')}</span>}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Config Modal */}
            <AlarmSettingsModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                farm={selectedFarm}
                onSave={handleSaveConfig}
            />
        </div>
    );
};

export default ManageFarms;
