import React from 'react';
import { useApp } from '../contexts/AppContext';

/**
 * HouseHeatmap Component
 * Visualizes temperature distribution in a 2D poultry house layout using 4 sensors.
 * Upgraded with premium visual effects and mesh-gradient blending.
 */
const HouseHeatmap = ({ sensors = {} }) => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const s1 = sensors.tempSensor1 || 0;
    const s2 = sensors.tempSensor2 || 0;
    const s3 = sensors.tempSensor3 || 0;
    const s4 = sensors.tempSensor4 || 0;

    const getColor = (temp, alpha = 0.5) => {
        if (!temp || temp === 0) return `rgba(71, 85, 105, ${alpha})`; // Slate-600 for offline

        let hue;
        let saturation = 90;
        let lightness = 50;

        if (temp <= 22) {
            hue = 145; // Emerald Green
            saturation = 70;
            lightness = 45;
        } else if (temp >= 38) {
            hue = 0; // Deep Red
            saturation = 100;
            lightness = 45;
        } else {
            // Smooth mapping between 22°C and 38°C
            const p = (temp - 22) / (38 - 22);
            hue = 145 - (p * 145);
            saturation = 70 + (p * 30);
            lightness = 45;
        }

        return `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
    };

    return (
        <div className="relative w-full h-40 rounded-2xl overflow-hidden bg-[#0a0f1d] border border-white/5 shadow-2xl group ring-1 ring-white/10">
            {/* Base Texture (Noisy/Grainy) */}
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none z-10"
                style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }}>
            </div>

            {/* Mesh Gradient Surface */}
            <div className="absolute inset-0 transition-opacity duration-1000">
                <div className="absolute top-[-20%] left-[-20%] w-[80%] h-[80%] blur-[60px] rounded-full transition-all duration-1000"
                    style={{ background: getColor(s1, 0.4) }}></div>
                <div className="absolute top-[-20%] right-[-20%] w-[80%] h-[80%] blur-[60px] rounded-full transition-all duration-1000"
                    style={{ background: getColor(s2, 0.4) }}></div>
                <div className="absolute bottom-[-20%] left-[-20%] w-[80%] h-[80%] blur-[60px] rounded-full transition-all duration-1000"
                    style={{ background: getColor(s3, 0.4) }}></div>
                <div className="absolute bottom-[-20%] right-[-20%] w-[80%] h-[80%] blur-[60px] rounded-full transition-all duration-1000"
                    style={{ background: getColor(s4, 0.4) }}></div>
            </div>

            {/* Grid Overlay */}
            <div className="absolute inset-0 opacity-[0.05] pointer-events-none"
                style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '15px 15px' }}>
            </div>

            {/* Corner Sensor Displays */}
            <div className="absolute inset-0 p-4 flex flex-col justify-between z-20">
                <div className="flex justify-between items-start">
                    <SensorNode id="S1" value={s1} color={getColor(s1, 1)} />
                    <SensorNode id="S2" value={s2} color={getColor(s2, 1)} />
                </div>

                {/* Center Title - Minimalist */}
                <div className="flex flex-col items-center select-none opacity-40">
                    <div className="text-[10px] font-black tracking-[0.6em] text-white uppercase">{t('توزيع حراري', 'THERMAL MESH')}</div>
                    <div className="w-12 h-[1px] bg-gradient-to-r from-transparent via-white/40 to-transparent mt-1"></div>
                </div>

                <div className="flex justify-between items-end">
                    <SensorNode id="S3" value={s3} color={getColor(s3, 1)} />
                    <SensorNode id="S4" value={s4} color={getColor(s4, 1)} />
                </div>
            </div>

            {/* Bottom Label - Minimalist and subtle */}
            <div className="absolute bottom-[2px] left-1/2 -translate-x-1/2 px-2 py-0 shadow-sm rounded-full bg-black/10 border border-white/5 z-30 whitespace-nowrap opacity-60">
                <div className="flex items-center gap-1.5">
                    <div className="w-1 h-1 rounded-full bg-blue-500/50 animate-pulse"></div>
                    <span className="text-[7px] font-black text-white/40 tracking-[0.2em] uppercase">{t('مسح حراري', 'THERMAL SCAN')}</span>
                </div>
            </div>
        </div>
    );
};

const SensorNode = ({ id, value, color }) => (
    <div className="flex flex-col gap-1 group/node">
        <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-black text-white/30 group-hover/node:text-white/60 transition-colors uppercase">{id}</span>
            <div className="w-1 h-1 rounded-full animate-ping" style={{ backgroundColor: color }}></div>
        </div>
        <div className="flex items-baseline gap-0.5">
            <span className="text-xl font-black text-white tabular-nums tracking-tighter" style={{ textShadow: `0 0 20px ${color}44` }}>
                {value.toFixed(1)}
            </span>
            <span className="text-[10px] font-bold text-white/40 italic">°C</span>
        </div>
    </div>
);

export default HouseHeatmap;
