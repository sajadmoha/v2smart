import React, { useState, useEffect } from 'react';
import { X, Save, Zap, Thermometer, Droplets, Wind, Activity, Settings } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

const AlarmSettingsModal = ({ isOpen, onClose, farm, onSave }) => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const [config, setConfig] = useState({
        tempHighDev: 3.5,
        tempLowDev: 2.5,
        humidityMax: 80,
        co2Max: 2000,
        pressureMax: 1020
    });

    useEffect(() => {
        if (farm && farm.alarmConfig) {
            setConfig({
                tempHighDev: farm.alarmConfig.tempHighDev ?? 3.5,
                tempLowDev: farm.alarmConfig.tempLowDev ?? 2.5,
                humidityMax: farm.alarmConfig.humidityMax ?? 80,
                co2Max: farm.alarmConfig.co2Max ?? 2000,
                pressureMax: farm.alarmConfig.pressureMax ?? 1020
            });
        }
    }, [farm]);

    const presets = {
        standard: { label: t('نموذجي', 'Standard'), icon: '✅', config: { tempHighDev: 3.5, tempLowDev: 2.5, humidityMax: 80, co2Max: 2000 } },
        summer: { label: t('صيف حار', 'Hot Summer'), icon: '☀️', config: { tempHighDev: 5.0, tempLowDev: 1.5, humidityMax: 85, co2Max: 2200 } },
        winter: { label: t('شتاء بارد', 'Cold Winter'), icon: '❄️', config: { tempHighDev: 2.5, tempLowDev: 4.0, humidityMax: 75, co2Max: 1800 } },
    };

    const applyPreset = (p) => {
        setConfig(prev => ({ ...prev, ...presets[p].config }));
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setConfig(prev => ({ ...prev, [name]: parseFloat(value) }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(farm._id || farm.id, config);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/40 dark:bg-slate-950/80 backdrop-blur-xl px-4 animate-in fade-in duration-300" dir="rtl">
            <div className="bg-white dark:bg-[#0f172a] rounded-[40px] shadow-2xl dark:shadow-[0_0_50px_rgba(0,0,0,0.5)] w-full max-w-xl overflow-hidden border border-slate-200 dark:border-white/10 animate-in zoom-in-95 duration-300 relative">

                {/* Background Glow */}
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-blue-600/20 blur-[80px] rounded-full pointer-events-none" />
                <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-rose-600/20 blur-[80px] rounded-full pointer-events-none" />

                {/* Header */}
                <div className="p-6 pb-2 relative">
                    <div className="flex justify-between items-center mb-4">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-500 border border-blue-500/20">
                            <Settings size={20} />
                        </div>
                        <button onClick={onClose} className="p-1 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg transition-all">
                            <X size={20} className="text-slate-500" />
                        </button>
                    </div>

                    <h3 className={`text-xl font-black text-slate-900 dark:text-white tracking-tighter mb-0.5 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                        {t('برمجة عتبات التنبيه', 'Program Alarm Thresholds')}
                    </h3>
                    <p className={`text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                        {farm?.name}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="p-6 pt-2 space-y-6 relative">
                    {/* Presets */}
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 mb-1">
                            <Zap size={12} className="text-amber-400" />
                            <label className="text-[9px] font-black uppercase tracking-[0.15em] text-slate-500">{t('القوالب الجاهزة', 'Ready Presets')}</label>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                            {Object.entries(presets).map(([id, p]) => (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => applyPreset(id)}
                                    className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:border-blue-500/30 transition-all group active:scale-95"
                                >
                                    <span className="text-sm">{p.icon}</span>
                                    <span className="text-[10px] font-black text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{p.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Thresholds Grid */}
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 mb-1">
                            <Activity size={12} className="text-blue-400" />
                            <label className="text-[9px] font-black uppercase tracking-[0.15em] text-slate-500">{t('تخصيص القيم', 'Customize Values')}</label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            {/* Temp Range */}
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 focus-within:border-blue-500/50 transition-all">
                                <label className="flex items-center gap-2 text-[9px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-1">
                                    <Thermometer size={10} /> {t('حد الارتفاع (+)', 'High Limit (+)')}
                                </label>
                                <div className="flex items-end gap-2">
                                    <input
                                        type="number" step="0.1" name="tempHighDev"
                                        value={config.tempHighDev} onChange={handleChange}
                                        className="w-full bg-transparent text-xl font-black text-slate-900 dark:text-white outline-none"
                                    />
                                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-600 mb-0.5">°C</span>
                                </div>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 focus-within:border-indigo-500/50 transition-all">
                                <label className="flex items-center gap-2 text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-1">
                                    <Thermometer size={10} /> {t('حد الانخفاض (-)', 'Low Limit (-)')}
                                </label>
                                <div className="flex items-end gap-2">
                                    <input
                                        type="number" step="0.1" name="tempLowDev"
                                        value={config.tempLowDev} onChange={handleChange}
                                        className="w-full bg-transparent text-xl font-black text-slate-900 dark:text-white outline-none"
                                    />
                                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-600 mb-0.5">°C</span>
                                </div>
                            </div>

                            {/* Humidity & CO2 */}
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 focus-within:border-emerald-500/50 transition-all">
                                <label className="flex items-center gap-2 text-[9px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">
                                    <Droplets size={10} /> {t('أقصى رطوبة (%)', 'Max Humidity (%)')}
                                </label>
                                <div className="flex items-end gap-2">
                                    <input
                                        type="number" name="humidityMax"
                                        value={config.humidityMax} onChange={handleChange}
                                        className="w-full bg-transparent text-xl font-black text-slate-900 dark:text-white outline-none"
                                    />
                                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-600 mb-0.5">%</span>
                                </div>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 focus-within:border-amber-500/50 transition-all">
                                <label className="flex items-center gap-2 text-[9px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1">
                                    <Wind size={10} /> {t('أقصى CO2 (ppm)', 'Max CO2 (ppm)')}
                                </label>
                                <div className="flex items-end gap-2">
                                    <input
                                        type="number" name="co2Max"
                                        value={config.co2Max} onChange={handleChange}
                                        className="w-full bg-transparent text-xl font-black text-slate-900 dark:text-white outline-none"
                                    />
                                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-600 mb-0.5">ppm</span>
                                </div>
                            </div>

                            {/* Pressure - Full Width */}
                            <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 focus-within:border-slate-300 dark:focus-within:border-white/20 transition-all flex items-center justify-between">
                                <div className="space-y-1">
                                    <label className="flex items-center gap-2 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                        <Activity size={10} /> {t('أقصى ضغط غاز (Pa)', 'Max Pressure (Pa)')}
                                    </label>
                                    <input
                                        type="number" name="pressureMax"
                                        value={config.pressureMax} onChange={handleChange}
                                        className="w-full bg-transparent text-xl font-black text-slate-900 dark:text-white outline-none"
                                    />
                                </div>
                                <div className="px-3 py-1 bg-slate-200 dark:bg-white/5 rounded-lg text-[9px] font-black text-slate-600 dark:text-slate-500 tracking-tighter">
                                    PASCAL (PA)
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center gap-4 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-6 py-3 text-[10px] font-black text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all uppercase tracking-[0.15em]"
                        >
                            {t('تجاهل', 'Ignore')}
                        </button>
                        <button
                            type="submit"
                            className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-[15px] font-black text-[10px] uppercase tracking-[0.15em] shadow-[0_5px_20px_rgba(37,99,235,0.2)] flex items-center justify-center gap-2 active:scale-95 transition-all"
                        >
                            <Save size={14} />
                            {t('تثبيت الإعدادات', 'Apply Settings')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AlarmSettingsModal;
