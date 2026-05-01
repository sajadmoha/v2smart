import React, { useState, useEffect } from 'react';
import { User, UserPlus, Trash2, Edit2, Shield, ShieldCheck, ShieldAlert, Key, Save, X } from 'lucide-react';
import api from '../utils/api';
import { useApp } from '../contexts/AppContext';

const Users = () => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [formData, setFormData] = useState({
        username: '',
        password: '',
        name: '',
        role: 'viewer',
        assignedFarms: []
    });
    const [farms, setFarms] = useState([]);
    const [error, setError] = useState('');
    const [broadcastInput, setBroadcastInput] = useState('');
    const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);

    useEffect(() => {
        fetchUsers();
        fetchFarms();
    }, []);

    const fetchFarms = async () => {
        try {
            const res = await api.get('/api/farms');
            setFarms(res.data);
        } catch (e) {
            console.error("Failed to fetch farms", e);
        }
    };

    const fetchUsers = async () => {
        try {
            const res = await api.get('/api/users');
            setUsers(res.data);
            setLoading(false);
        } catch (e) {
            console.error("Failed to fetch users", e);
            setLoading(false);
        }
    };

    const handleOpenModal = (user = null) => {
        if (user) {
            setEditingUser(user);
            setFormData({
                username: user.username,
                password: '', // Don't show old password
                name: user.name,
                role: user.role,
                assignedFarms: user.assignedFarms || []
            });
        } else {
            setEditingUser(null);
            setFormData({
                username: '',
                password: '',
                name: '',
                role: 'viewer',
                assignedFarms: []
            });
        }
        setError('');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            if (editingUser) {
                await api.put(`/api/users/${editingUser._id}`, formData);
            } else {
                await api.post('/api/users', formData);
            }
            setIsModalOpen(false);
            fetchUsers();
        } catch (e) {
            setError(e.response?.data?.error || t('حدث خطأ ما', 'Something went wrong'));
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm(t('هل أنت متأكد من حذف هذا المستخدم؟', 'Are you sure you want to delete this user?'))) return;
        try {
            await api.delete(`/api/users/${id}`);
            fetchUsers();
        } catch (e) {
            alert(e.response?.data?.error || t('فشل الحذف', 'Delete failed'));
        }
    };

    const handleSendBroadcast = async (e) => {
        e.preventDefault();
        if (!broadcastInput.trim()) return;
        setIsSendingBroadcast(true);
        try {
            await api.post('/api/broadcast', { message: broadcastInput });
            setBroadcastInput('');
            alert(t('✅ تم إرسال الإشعار لجميع المستخدمين', '✅ Broadcast sent to all users'));
        } catch (e) {
            alert(t('❌ فشل إرسال الإشعار', '❌ Failed to send broadcast'));
        } finally {
            setIsSendingBroadcast(false);
        }
    };

    const handleClearBroadcast = async () => {
        if (!window.confirm(t('هل تريد إزالة الإشعار الحالي؟', 'Do you want to clear the current broadcast?'))) return;
        try {
            await api.post('/api/broadcast', { message: '' });
            alert(t('✅ تم إزالة الإشعار', '✅ Broadcast cleared'));
        } catch (e) {
            alert(t('❌ فشل العملية', '❌ Failed to clear'));
        }
    };

    const getRoleBadge = (role) => {
        switch (role) {
            case 'admin':
                return (
                    <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-500/20 text-rose-400 text-[10px] font-bold border border-rose-500/20">
                        <ShieldCheck size={12} /> {t('مسؤول', 'Admin')}
                    </span>
                );
            case 'operator':
                return (
                    <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-blue-500/20 text-blue-400 text-[10px] font-bold border border-blue-500/20">
                        <Shield size={12} /> {t('مشغل', 'Operator')}
                    </span>
                );
            default:
                return (
                    <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-500/20 text-slate-400 text-[10px] font-bold border border-slate-500/20">
                        <ShieldAlert size={12} /> {t('مشاهد', 'Viewer')}
                    </span>
                );
        }
    };

    return (
        <div className="space-y-6">
            <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                <div>
                    <h1 className="text-2xl font-black text-white mb-1">{t('إدارة المستخدمين', 'User Management')}</h1>
                    <p className="text-gray-400 text-sm">{t('أضف حسابات جديدة وحدد صلاحيات الوصول للنظام', 'Add new accounts and define access permissions')}</p>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 !text-white px-5 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-blue-500/20 group"
                >
                    <UserPlus size={18} className="group-hover:scale-110 transition-transform" />
                    {t('إضافة مستخدم جديد', 'Add New User')}
                </button>
            </div>

            {/* Admin Broadcast Card */}
            <div className={`p-6 bg-white/80 dark:bg-slate-900/50 backdrop-blur-xl border border-blue-500/30 rounded-3xl animate-in slide-in-from-top duration-500 shadow-sm dark:shadow-none ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 dark:bg-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                        <ShieldCheck size={20} />
                    </div>
                    <div>
                        <h2 className="text-lg font-black text-gray-900 dark:text-white">{t('إرسال إشعار عام', 'Send Global Broadcast')}</h2>
                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{t('سيظهر هذا الإشعار لجميع المشاهدين والمشغلين فوراً', 'This will appear to all viewers and operators instantly')}</p>
                    </div>
                </div>

                <form onSubmit={handleSendBroadcast} className="flex flex-col md:flex-row gap-3">
                    <input
                        type="text"
                        value={broadcastInput}
                        onChange={(e) => setBroadcastInput(e.target.value)}
                        placeholder={t('اكتب نص الإشعار هنا... (مثلاً: تابعوا مزرعة رقم 5 عاجل)', 'Type broadcast message... (e.g. Watch Farm #5 immediately)')}
                        className={`flex-1 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all ${language === 'ar' ? 'text-right' : 'text-left'}`}
                    />
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={isSendingBroadcast || !broadcastInput.trim()}
                            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 !text-white px-8 py-3 rounded-2xl font-black text-xs transition-all shadow-lg shadow-blue-500/20 flex items-center gap-2 whitespace-nowrap"
                        >
                            <Shield size={16} />
                            {isSendingBroadcast ? t('جاري الإرسال...', 'Sending...') : t('إرسال الإشعار', 'Send Now')}
                        </button>
                        <button
                            type="button"
                            onClick={handleClearBroadcast}
                            className="bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 px-4 py-3 rounded-2xl font-black text-xs transition-all border border-rose-200 dark:border-rose-500/20 flex items-center justify-center"
                            title={t('حذف الإشعار الحالي', 'Clear current broadcast')}
                        >
                            <X size={18} />
                        </button>
                    </div>
                </form>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {users.map(user => (
                        <div key={user._id} className="bg-white/80 dark:bg-slate-900/50 backdrop-blur-xl border border-gray-200 dark:border-white/10 rounded-2xl p-4 hover:border-blue-400 dark:hover:border-blue-500/30 transition-all group shadow-sm dark:shadow-none">
                            <div className="flex items-start justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-gray-100 to-gray-50 dark:from-slate-800 dark:to-slate-700 flex items-center justify-center text-gray-600 dark:text-white border border-gray-200 dark:border-white/5 shadow-sm dark:shadow-none">
                                        <User size={24} className="text-blue-500 dark:text-blue-400" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 dark:text-white group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors uppercase tracking-wider">{user.name}</h3>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-[10px] text-gray-500 font-mono">@{user.username}</span>
                                            {getRoleBadge(user.role)}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={() => handleOpenModal(user)}
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-all"
                                    >
                                        <Edit2 size={14} />
                                    </button>
                                    {user.username !== 'admin@sahara.com' && (
                                        <button
                                            onClick={() => handleDelete(user._id)}
                                            className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-all"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className={`pt-4 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-[10px] text-gray-500 ${language === 'ar' ? 'flex-row-reverse' : ''}`}>
                                <span>{t('آخر ظهور:', 'Last Login:')} {user.lastLogin ? new Date(user.lastLogin).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US') : t('غير متوفر', 'N/A')}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* User Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/40 dark:bg-slate-950/80 backdrop-blur-sm dark:backdrop-blur-md" onClick={() => setIsModalOpen(false)}></div>
                    <div className="relative bg-white dark:bg-slate-900 border border-gray-200 dark:border-white/10 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
                        <div className={`p-6 border-b border-gray-100 dark:border-white/5 flex items-center justify-between ${language === 'ar' ? 'flex-row-reverse' : ''}`}>
                            <h2 className="text-xl font-black text-gray-900 dark:text-white flex items-center gap-2">
                                {editingUser ? <Edit2 size={20} className="text-blue-500 dark:text-blue-400" /> : <UserPlus size={20} className="text-blue-500 dark:text-blue-400" />}
                                {editingUser ? t('تعديل المستخدم', 'Edit User') : t('مستخدم جديد', 'New User')}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className={`p-6 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                            {error && (
                                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3 rounded-xl text-xs font-bold flex items-center gap-2">
                                    <ShieldAlert size={14} /> {error}
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mr-1">{t('الاسم الكامل', 'Full Name')}</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    className={`w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                    placeholder={t("مثلاً: أحمد محمد", "e.g. John Doe")}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mr-1">{t('اسم المستخدم', 'Username')}</label>
                                <input
                                    type="text"
                                    required
                                    disabled={!!editingUser}
                                    value={formData.username}
                                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                                    className={`w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all ${editingUser ? 'opacity-50' : ''} ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                    placeholder="s111@sahara.com"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mr-1">{t('كلمة المرور', 'Password')} {editingUser && t('(اتركه فارغاً لعدم التغيير)', '(leave empty to keep current)')}</label>
                                <div className="relative">
                                    <input
                                        type="password"
                                        required={!editingUser}
                                        value={formData.password}
                                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                                        className={`w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all ${language === 'ar' ? 'pr-10' : 'pl-10'} ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                        placeholder="••••••••"
                                    />
                                    <Key size={16} className={`absolute ${language === 'ar' ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500`} />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mr-1">{t('الصلاحية', 'Role')}</label>
                                <select
                                    value={formData.role}
                                    onChange={e => setFormData({ ...formData, role: e.target.value })}
                                    className={`w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all appearance-none ${language === 'ar' ? 'text-right' : 'text-left'}`}
                                >
                                    <option value="viewer" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('مشاهد (Viewer) - رؤية فقط', 'Viewer - View only')}</option>
                                    <option value="operator" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('مشغل (Operator) - تحكم محدود', 'Operator - Limited control')}</option>
                                    <option value="admin" className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{t('مسؤول (Admin) - كامل الصلاحيات', 'Admin - Full access')}</option>
                                </select>
                            </div>

                            {formData.role === 'viewer' && (
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mr-1 flex items-center justify-between">
                                        <span>{t('تحديد المزارع المتاحة للمشاهد', 'Assign Farms to Viewer')}</span>
                                        <span className="text-blue-500 dark:text-blue-400 lowercase">{formData.assignedFarms.length} {t('مختارة', 'selected')}</span>
                                    </label>
                                    <div className="bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-2xl p-3 grid grid-cols-1 gap-2 max-h-40 overflow-y-auto custom-scrollbar">
                                        {farms.map(farm => (
                                            <label
                                                key={farm.id}
                                                className={`flex items-center gap-3 p-2 rounded-xl border transition-all cursor-pointer ${language === 'ar' ? 'flex-row-reverse' : ''} ${formData.assignedFarms.includes(farm.id)
                                                    ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-200 dark:border-blue-500/50 text-blue-700 dark:text-white'
                                                    : 'bg-white/50 dark:bg-white/5 border-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10'
                                                    }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="hidden"
                                                    checked={formData.assignedFarms.includes(farm.id)}
                                                    onChange={() => {
                                                        const current = [...formData.assignedFarms];
                                                        if (current.includes(farm.id)) {
                                                            setFormData({ ...formData, assignedFarms: current.filter(id => id !== farm.id) });
                                                        } else {
                                                            setFormData({ ...formData, assignedFarms: [...current, farm.id] });
                                                        }
                                                    }}
                                                />
                                                <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${formData.assignedFarms.includes(farm.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-300 dark:border-white/20'
                                                    }`}>
                                                    {formData.assignedFarms.includes(farm.id) && <Save size={10} className="text-white" />}
                                                </div>
                                                <span className="text-xs font-bold">{farm.name}</span>
                                            </label>
                                        ))}
                                        {farms.length === 0 && <p className="text-center text-gray-400 dark:text-gray-500 text-[10px] py-4">{t('لا توجد مزارع متاحة', 'No farms available')}</p>}
                                    </div>
                                </div>
                            )}

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="submit"
                                    className="flex-1 bg-blue-600 hover:bg-blue-500 !text-white font-black py-3 rounded-2xl transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                                >
                                    <Save size={18} />
                                    {editingUser ? t('حفظ التغييرات', 'Save Changes') : t('إنشاء الحساب', 'Create Account')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-600 dark:text-white font-black px-6 py-3 rounded-2xl transition-all border border-gray-200 dark:border-white/10"
                                >
                                    {t('إلغاء', 'Cancel')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.1);
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: rgba(255, 255, 255, 0.2);
                }
            `}</style>
        </div>
    );
};

export default Users;
