import React from 'react';
import { useApp } from '../contexts/AppContext';
import { Thermometer } from 'lucide-react';

/**
 * HouseHeatmap Component — Redesigned as a clean 2×2 sensor grid card.
 * Replaces the dark green schematic with a modern glassmorphic sensor layout.
 */
const HouseHeatmap = ({ sensors = {} }) => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const s1 = sensors.tempSensor1 || 0;
    const s2 = sensors.tempSensor2 || 0;
    const s3 = sensors.tempSensor3 || 0;
    const s4 = sensors.tempSensor4 || 0;

    const getStatus = (temp) => {
        if (!temp || temp === 0) return { label: t('غير متاح', 'Offline'), color: 'text-gray-400', bg: 'bg-gray-100 dark:bg-gray-800/50', dot: 'bg-gray-400', ring: 'ring-gray-300 dark:ring-gray-700' };
        if (temp <= 22) return { label: t('بارد', 'Cool'), color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20', dot: 'bg-blue-500', ring: 'ring-blue-200 dark:ring-blue-800' };
        if (temp <= 28) return { label: t('مثالي', 'Optimal'), color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20', dot: 'bg-emerald-500', ring: 'ring-emerald-200 dark:ring-emerald-800' };
        if (temp <= 34) return { label: t('دافئ', 'Warm'), color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20', dot: 'bg-amber-500', ring: 'ring-amber-200 dark:ring-amber-800' };
        return { label: t('حار', 'Hot'), color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-900/20', dot: 'bg-rose-500', ring: 'ring-rose-200 dark:ring-rose-800' };
    };

    const sensorData = [
        { id: t('مستشعر 1', 'Sensor 1'), pos: t('الركن الأمامي الأيمن', 'Front Right'), value: s1 },
        { id: t('مستشعر 2', 'Sensor 2'), pos: t('الركن الأمامي الأيسر', 'Front Left'), value: s2 },
        { id: t('مستشعر 3', 'Sensor 3'), pos: t('الركن الخلفي الأيمن', 'Back Right'), value: s3 },
        { id: t('مستشعر 4', 'Sensor 4'), pos: t('الركن الخلفي الأيسر', 'Back Left'), value: s4 },
    ];

    const avg = [s1, s2, s3, s4].filter(v => v > 0).reduce((a, b, _, arr) => a + b / arr.length, 0);

    return (
        <div className="w-full rounded-2xl overflow-hidden bg-white/60 dark:bg-white/[0.03] border border-gray-100 dark:border-white/[0.07] backdrop-blur-xl">

            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-white/[0.06]">
                <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center">
                        <Thermometer size={14} className="text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="text-[11px] font-black text-gray-700 dark:text-gray-300 tracking-wide">
                        {t('توزيع الحرارة', 'Temp Distribution')}
                    </span>
                </div>
                {avg > 0 && (
                    <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{t('المعدل', 'Avg')}</span>
                        <span className={`text-[13px] font-black tabular-nums ${getStatus(avg).color}`}>
                            {avg.toFixed(1)}°
                        </span>
                    </div>
                )}
            </div>

            {/* 2×2 Sensor Grid */}
            <div className="grid grid-cols-2 gap-0">
                {sensorData.map((sensor, i) => {
                    const status = getStatus(sensor.value);
                    const isLast = i >= 2;
                    const isRight = language === 'ar' ? i % 2 === 0 : i % 2 === 1;
                    return (
                        <div
                            key={sensor.id}
                            className={`relative p-3 flex flex-col gap-0.5 transition-colors duration-200
                                ${!isLast ? 'border-b border-gray-100 dark:border-white/[0.05]' : ''}
                                ${!isRight ? (language === 'ar' ? 'border-l' : 'border-r') + ' border-gray-100 dark:border-white/[0.05]' : ''}
                                hover:bg-gray-50/80 dark:hover:bg-white/[0.03]`}
                        >
                            {/* Sensor Label */}
                            <div className="flex items-center gap-1.5">
                                <div className={`w-1.5 h-1.5 rounded-full ${status.dot}`}></div>
                                <span className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{sensor.id}</span>
                            </div>

                            {/* Temperature Value */}
                            <div className="flex items-baseline gap-0.5 mt-0.5">
                                <span className={`text-[22px] font-black tabular-nums leading-none ${status.color}`}>
                                    {sensor.value > 0 ? sensor.value.toFixed(1) : '—'}
                                </span>
                                {sensor.value > 0 && (
                                    <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500">°C</span>
                                )}
                            </div>

                            {/* Status Badge */}
                            <span className={`text-[8px] font-bold ${status.color} mt-0.5`}>
                                {status.label}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default HouseHeatmap;
