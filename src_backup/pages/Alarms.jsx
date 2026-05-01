import React, { useState, useEffect } from 'react';
import { Bell, CheckCircle, AlertTriangle, Zap, WifiOff, Eye } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import api from '../utils/api';

const Alarms = () => {
    const { language } = useApp();
    const [alarms, setAlarms] = useState([]);
    const [farms, setFarms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all'); // 'all', 'active', 'disconnected', 'resolved'

    const t = (ar, en) => language === 'ar' ? ar : en;

    const fetchData = async () => {
        try {
            const [alarmsRes, farmsRes] = await Promise.all([
                api.get('/api/alarms'),
                api.get('/api/farms')
            ]);
            setAlarms(alarmsRes.data);
            setFarms(farmsRes.data);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching data:', error);
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 10000);
        return () => clearInterval(interval);
    }, []);

    // Calculate disconnected count (farms + individual houses)
    const disconnectedCount = farms.reduce((count, farm) => {
        if (farm.connectionStatus === 'disconnected') {
            return count + 1; // Count the whole farm
        } else {
            // Count individual disconnected houses in connected farms
            const inactiveHouses = farm.houses?.filter(h => !h.active).length || 0;
            return count + inactiveHouses;
        }
    }, 0);


    // Function to acknowledge an alarm
    const acknowledgeAlarm = async (id, e) => {
        e.stopPropagation(); // Prevent card click
        try {
            await api.put(`/api/alarms/${id}/acknowledge`);
            // Optimistically update UI
            setAlarms(prev => prev.map(a =>
                a._id === id ? { ...a, acknowledged: true } : a
            ));
        } catch (error) {
            console.error('Error acknowledging alarm:', error);
        }
    };

    // Calculate statistics
    const stats = {
        total: alarms.length,
        active: alarms.filter(a => a.status === 'Active' && !a.acknowledged).length,
        disconnected: disconnectedCount,
        acknowledged: alarms.filter(a => a.acknowledged).length,
        resolved: alarms.filter(a => a.status === 'Resolved').length,
    };

    // Filter alarms based on selected filter
    const getDisplayAlarms = () => {
        if (filter === 'disconnected') {
            const disconnectedAlarms = [];

            farms.forEach(farm => {
                if (farm.connectionStatus === 'disconnected') {
                    // Entire farm is disconnected - show one alert for the whole farm
                    const houseCount = farm.houses?.length || 0;
                    disconnectedAlarms.push({
                        _id: `disconnected-farm-${farm._id}`,
                        farmName: farm.name,
                        houseName: `${houseCount} ` + t('حظيرة', 'Houses'),
                        severity: 'Critical',
                        message: t('المزرعة غير متصلة بالشبكة', 'Farm is offline/disconnected'),
                        status: 'Disconnected',
                        startTime: farm.lastSeen || new Date(),
                        type: t('انقطاع الاتصال', 'Offline')
                    });
                } else {
                    // Farm is connected - check for individual disconnected houses
                    farm.houses?.forEach(house => {
                        if (!house.active) {
                            disconnectedAlarms.push({
                                _id: `disconnected-house-${farm._id}-${house.id}`,
                                farmName: farm.name,
                                houseName: house.name,
                                severity: 'Critical',
                                message: t('الحظيرة غير متصلة أو لا ترجع بيانات', 'House is offline or no data returned'),
                                status: 'Disconnected',
                                startTime: new Date(),
                                type: t('انقطاع الاتصال', 'Offline')
                            });
                        }
                    });
                }
            });

            return disconnectedAlarms;
        }

        // For other filters, use regular alarms
        return alarms.filter(alarm => {
            if (filter === 'all') return true;
            if (filter === 'active') return alarm.status === 'Active' && !alarm.acknowledged;
            if (filter === 'acknowledged') return alarm.acknowledged;
            if (filter === 'resolved') return alarm.status === 'Resolved';
            return true;
        });
    };

    const filteredAlarms = getDisplayAlarms();

    // Stats cards configuration
    const statCards = [
        {
            id: 'total',
            label: t('إجمالي التنبيهات', 'Total Alarms'),
            value: stats.total,
            icon: Bell,
            color: 'blue',
            hoverBg: 'hover:bg-blue-500/10',
            iconBg: 'bg-blue-500/20',
            iconColor: 'text-blue-400',
            borderColor: 'border-blue-500/30',
            filter: 'all'
        },
        {
            id: 'active',
            label: t('التنبيهات النشطة', 'Active Alerts'),
            value: stats.active,
            icon: Zap,
            color: 'yellow',
            hoverBg: 'hover:bg-yellow-500/10',
            iconBg: 'bg-yellow-500/20',
            iconColor: 'text-yellow-400',
            borderColor: 'border-yellow-500/30',
            filter: 'active'
        },
        {
            id: 'disconnected',
            label: t('المزارع المفصولة', 'Offline Farms'),
            value: stats.disconnected,
            icon: WifiOff,
            color: 'red',
            hoverBg: 'hover:bg-red-500/10',
            iconBg: 'bg-red-500/20',
            iconColor: 'text-red-400',
            borderColor: 'border-red-500/30',
            filter: 'disconnected'
        },
        {
            id: 'acknowledged',
            label: t('تنبيهات مقروءة', 'Seen Alerts'),
            value: stats.acknowledged,
            icon: Eye,
            color: 'blue',
            hoverBg: 'hover:bg-blue-500/10',
            iconBg: 'bg-blue-500/20',
            iconColor: 'text-blue-400',
            borderColor: 'border-blue-500/30',
            filter: 'acknowledged'
        },
        {
            id: 'resolved',
            label: t('تمت المعالجة', 'Resolved'),
            value: stats.resolved,
            icon: CheckCircle,
            color: 'green',
            hoverBg: 'hover:bg-emerald-500/10',
            iconBg: 'bg-emerald-500/20',
            iconColor: 'text-emerald-400',
            borderColor: 'border-emerald-500/30',
            filter: 'resolved'
        },
    ];

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Stats Cards - No Header */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    const isActive = filter === card.filter;

                    return (
                        <div
                            key={card.id}
                            onClick={() => setFilter(card.filter)}
                            className={`glass-stat-card cursor-pointer transition-all duration-300 ${card.hoverBg} ${isActive ? 'ring-2 ' + card.borderColor + ' scale-105' : 'hover:scale-102'
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex-1">
                                    <p className="text-xs font-semibold text-gray-400 mb-1">{card.label}</p>
                                    <p className="text-3xl font-black text-white">{card.value}</p>
                                </div>
                                <div className={`w-12 h-12 rounded-xl ${card.iconBg} flex items-center justify-center`}>
                                    <Icon size={24} className={card.iconColor} />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Active Filter Indicator */}
            {filter !== 'all' && (
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 w-fit">
                    <span className="text-sm text-gray-400">{t('الفلتر النشط:', 'Active Filter:')}</span>
                    <span className="text-sm font-bold text-white">
                        {statCards.find(c => c.filter === filter)?.label}
                    </span>
                    <button
                        onClick={() => setFilter('all')}
                        className="mx-3 text-xs text-blue-400 hover:text-blue-300 font-semibold"
                    >
                        {t('إلغاء الفلتر', 'Clear Filter')}
                    </button>
                </div>
            )}

            {/* Alarms Table */}
            <div className="glass-table-container">
                <div className="overflow-x-auto">
                    <table className={`w-full border-collapse ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                        <thead>
                            <tr className="border-b border-white/10">
                                <th className={`px-4 py-3 text-xs font-bold text-gray-400 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{t('اسم المزرعة', 'Farm Name')}</th>
                                <th className={`px-4 py-3 text-xs font-bold text-gray-400 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{t('اسم الحظيرة', 'House Name')}</th>
                                <th className={`px-4 py-3 text-xs font-bold text-gray-400 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{t('نوع التنبيه', 'Type')}</th>
                                <th className={`px-4 py-3 text-xs font-bold text-gray-400 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{t('الرسالة', 'Message')}</th>
                                <th className={`px-4 py-3 text-xs font-bold text-gray-400 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{t('الحالة', 'Status')}</th>
                                <th className={`px-4 py-3 text-xs font-bold text-gray-400 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{t('منذ', 'Since')}</th>
                                {filter === 'resolved' && <th className="px-4 py-3 text-xs font-bold text-gray-400 text-center">{t('المدة', 'Duration')}</th>}
                                {filter !== 'resolved' && <th className="px-4 py-3 text-xs font-bold text-gray-400 text-center">{t('إجراءات', 'Actions')}</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {loading ? (
                                <tr><td colSpan="8" className="px-4 py-8 text-center text-gray-400 text-sm">{t('جاري التحميل...', 'Loading...')}</td></tr>
                            ) : filteredAlarms.length === 0 ? (
                                <tr><td colSpan="8" className="px-4 py-8 text-center text-gray-400 text-sm">
                                    {filter === 'all' ? t('لا يوجد تنبيهات مسجلة حالياً', 'No alerts recorded') : t('لا توجد تنبيهات تطابق الفلتر المحدد', 'No matching alerts')}
                                </td></tr>
                            ) : filteredAlarms.map((alarm) => (
                                <tr key={alarm._id} className={`group transition-all duration-300 ${alarm.type === 'Smart Vision' || alarm.type === 'الرؤية الذكية'
                                        ? 'bg-blue-500/5 hover:bg-blue-500/10'
                                        : 'hover:bg-white/5'
                                    }`}>
                                    {/* Farm Name */}
                                    <td className="px-4 py-3">
                                        <span className="text-sm font-bold text-white">
                                            {alarm.farmName}
                                        </span>
                                    </td>

                                    {/* House Number */}
                                    <td className="px-4 py-3">
                                        <span className="text-sm font-semibold text-gray-300">
                                            {alarm.houseName}
                                        </span>
                                    </td>

                                    {/* Alarm Type */}
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase ${alarm.type === 'Smart Vision' || alarm.type === 'الرؤية الذكية'
                                                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-[0_0_10px_rgba(59,130,246,0.2)]'
                                                : alarm.severity === 'Critical'
                                                    ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                            }`}>
                                            {alarm.type}
                                        </span>
                                    </td>

                                    {/* Message */}
                                    <td className="px-4 py-3 text-sm font-semibold text-gray-300">
                                        {alarm.message}
                                    </td>

                                    {/* Status - Styled like Type */}
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase ${alarm.status === 'Active'
                                            ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                                            : alarm.status === 'Disconnected'
                                                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                            }`}>
                                            {alarm.status === 'Active' ? t('نشط', 'ACTIVE') : alarm.status === 'Disconnected' ? t('مفصول', 'OFFLINE') : t('معالج', 'RESOLVED')}
                                        </span>
                                    </td>

                                    {/* Column: Since (منذ) - Always Start Time */}
                                    <td className="px-4 py-3">
                                        <TimeDisplay time={alarm.startTime} type="start" />
                                    </td>

                                    {/* Column: End Time (Only for Resolved) */}
                                    {filter === 'resolved' && (
                                        <td className="px-4 py-3 text-center">
                                            <div className="flex flex-col items-center gap-1">
                                                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 w-fit">
                                                    {t('استمر ', 'Lasted ')}{alarm.duration || 1} {t('دقيقة', 'min')}
                                                </span>
                                                <span className="text-[10px] text-gray-400 font-bold font-mono" dir="ltr">
                                                    {new Date(alarm.endTime || alarm.startTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                                </span>
                                            </div>
                                        </td>
                                    )}

                                    {/* Actions (Hidden for Resolved) */}
                                    {filter !== 'resolved' && (
                                        <td className="px-4 py-3">
                                            {!alarm.acknowledged && (alarm.status === 'Active' || alarm.status === 'Disconnected') && (
                                                <button
                                                    onClick={(e) => acknowledgeAlarm(alarm._id, e)}
                                                    className="p-2 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500 hover:text-white transition-colors flex items-center gap-1 text-[10px] font-bold"
                                                    title={t("تمييز كمقروء", "Mark as read")}
                                                >
                                                    <Eye size={14} />
                                                    <span>{t('تمت الرؤية', 'Acknowledge')}</span>
                                                </button>
                                            )}
                                            {alarm.acknowledged && (
                                                <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                                                    <CheckCircle size={12} />
                                                    {t('تمت الرؤية', 'Seen')}
                                                </span>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <style>{`
                .glass-stat-card {
                    background: rgba(255, 255, 255, 0.05);
                    backdrop-filter: blur(20px) saturate(180%);
                    -webkit-backdrop-filter: blur(20px) saturate(180%);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    border-radius: 16px;
                    padding: 20px;
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }

                .glass-table-container {
                    background: rgba(255, 255, 255, 0.05);
                    backdrop-filter: blur(20px) saturate(180%);
                    -webkit-backdrop-filter: blur(20px) saturate(180%);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    border-radius: 16px;
                    padding: 16px;
                    overflow: hidden;
                }
            `}</style>
        </div>
    );
};

// Component to calculate and display elapsed/status time dynamically
const TimeDisplay = ({ time, type = 'start' }) => {
    const { language } = useApp();
    const [relativeTime, setRelativeTime] = useState('');
    const t = (ar, en) => language === 'ar' ? ar : en;

    useEffect(() => {
        const calculate = () => {
            const now = new Date();
            const target = new Date(time);
            const diffInSeconds = Math.floor((now - target) / 1000);

            let text = '';
            const prefix = type === 'start' ? t('منذ ', 'Ago ') : t('انتهى منذ ', 'Ended ');

            if (diffInSeconds < 60) {
                text = type === 'start' ? t('الآن', 'Just Now') : t('لحظات', 'Moments');
            } else if (diffInSeconds < 3600) {
                text = `${prefix}${Math.floor(diffInSeconds / 60)} ` + t('دقيقة', 'min');
            } else if (diffInSeconds < 86400) {
                text = `${prefix}${Math.floor(diffInSeconds / 3600)} ` + t('ساعة', 'hrs');
            } else {
                text = `${prefix}${Math.floor(diffInSeconds / 86400)} ` + t('يوم', 'days');
            }
            setRelativeTime(text);
        };

        calculate();
        const interval = setInterval(calculate, 60000);
        return () => clearInterval(interval);
    }, [time, type]);

    return (
        <div className="flex flex-col gap-0.5">
            <span className={`text-[11px] font-bold ${type === 'start' ? 'text-gray-400' : 'text-blue-400'}`}>
                {relativeTime}
            </span>
            <span className="text-[9px] text-gray-500 font-semibold font-mono" dir="ltr">
                {new Date(time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
            </span>
        </div>
    );
};

export default Alarms;
