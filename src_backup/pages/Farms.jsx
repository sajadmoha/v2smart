import React, { useState, useEffect } from 'react';
import { Bird, Thermometer, Droplets, Signal, ChevronDown, ChevronUp, Activity, Calendar, MapPin, Home, Wind, Zap, Clock, AlertTriangle, Grid3X3 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useRealTimeData } from '../hooks/useRealTimeData';
import { useApp } from '../contexts/AppContext';
import HouseHeatmap from '../components/HouseHeatmap';


// Sensor Item Component
const SensorItem = ({ label, value, unit = '°C', isAlert = false }) => (
    <div className="glass-sensor-item text-center">
        <div className="sensor-label">{label}</div>
        <div className={`sensor-value ${isAlert ? 'text-red-400' : ''}`}>
            {value}{unit}
        </div>
    </div>
);

// Metric Component
const MetricItem = ({ value, unit, label }) => (
    <div className="text-center flex flex-col items-center">
        <div className="flex items-baseline gap-0.5 leading-none">
            <span className="text-[18px] font-black text-white">{value}</span>
            <span className="text-[12px] font-bold opacity-60 text-blue-200 uppercase">{unit}</span>
        </div>
        <div className="text-[9px] opacity-40 uppercase font-bold mt-1 tracking-tighter whitespace-nowrap">{label}</div>
    </div>
);

// Detail Row Component
const DetailRow = ({ label, value, isWarning = false }) => (
    <div className="flex justify-between py-2.5 text-sm border-b border-white/5 last:border-0">
        <span className="opacity-70">{label}</span>
        <span className={`font-semibold ${isWarning ? 'text-red-400' : ''}`}>{value}</span>
    </div>
);

// House Card Component
const HouseCard = ({ house, active, disabledSensors = [] }) => {
    const { language } = useApp();
    const [expanded, setExpanded] = useState(false);
    const t = (ar, en) => language === 'ar' ? ar : en;

    const getStatusClass = () => {
        if (!active || house.temp === 0 || house.temp == null) return 'status-indicator status-disconnected';
        if (house.alarms?.length > 0) return 'status-indicator status-warning';
        return 'status-indicator status-ok';
    };

    return (
        <div
            className="glass-house-card"
            style={{ animationDelay: `${Math.random() * 0.3}s` }}
            onClick={() => setExpanded(!expanded)}
        >
            {/* Card Header */}
            <div className="card-header">
                <div className="house-name">
                    <span className={getStatusClass()}></span>
                    {t(house.name, house.name?.replace('الحظيرة', 'House'))}
                </div>
                <div className="expand-btn-icon">
                    {expanded ? (
                        <ChevronUp size={12} />
                    ) : (
                        <ChevronDown size={12} />
                    )}
                </div>
            </div>

            {/* Temperature Display */}
            <div className="temp-display">
                <div className="temp-main">
                    {house.temp?.toFixed(1) || '--'}°C
                </div>
                <div className="temp-label">{t('درجة الحرارة الحالية', 'Current Temperature')}</div>
            </div>

            {/* Sensors Grid */}
            <div className="sensors-grid">
                <SensorItem
                    label={t('مستشعر 1', 'Sensor 1')}
                    value={typeof house.tempSensor1 === 'number' ? house.tempSensor1.toFixed(1) : '--'}
                />
                <SensorItem
                    label={t('مستشعر 2', 'Sensor 2')}
                    value={typeof house.tempSensor2 === 'number' ? house.tempSensor2.toFixed(1) : '--'}
                />
                <SensorItem
                    label={t('مستشعر 3', 'Sensor 3')}
                    value={typeof house.tempSensor3 === 'number' ? house.tempSensor3.toFixed(1) : '--'}
                />
                <SensorItem
                    label={t('مستشعر 4', 'Sensor 4')}
                    value={typeof house.tempSensor4 === 'number' ? house.tempSensor4.toFixed(1) : '--'}
                    isAlert={house.tempSensor4 === 0}
                />
            </div>

            {/* Metrics */}
            <div className="metrics">
                <MetricItem
                    value={typeof house.pressure === 'number' ? house.pressure.toFixed(1) : 0}
                    unit="Pa"
                    label={t('الضغط', 'Pressure')}
                />
                <MetricItem
                    value={typeof house.humidity === 'number' ? house.humidity.toFixed(0) : 0}
                    unit="%"
                    label={t('الرطوبة', 'Humidity')}
                />
                <MetricItem
                    value={house.dayNumber || 0}
                    unit="D"
                    label={t('عمر الدورة', 'Cycle Age')}
                />
            </div>

            {/* Expanded Details */}
            <div className={`card-details ${expanded ? 'expanded' : ''}`}>
                <div className="details-content space-y-4">
                    {/* Internal Heatmap Visualization */}
                    <div className="pt-2">
                        <HouseHeatmap sensors={{
                            tempSensor1: house.tempSensor1,
                            tempSensor2: house.tempSensor2,
                            tempSensor3: house.tempSensor3,
                            tempSensor4: house.tempSensor4
                        }} />
                    </div>

                    <div className="grid grid-cols-1 gap-1">
                        <DetailRow
                            label={t("استهلاك المياه الكلي", "Total Water")}
                            value={`${typeof house.waterConsumption === 'number' ? house.waterConsumption.toFixed(1) : 0} m³`}
                        />
                        <DetailRow
                            label={t("قراءة العداد 1", "Water Meter 1")}
                            value={typeof house.waterMeter1 === 'number' ? house.waterMeter1.toFixed(0) : 0}
                        />
                        <DetailRow
                            label={t("التهوية", "Ventilation")}
                            value={`${typeof house.ventilationDemand === 'number' ? house.ventilationDemand.toFixed(0) : 0}%`}
                        />
                        <DetailRow
                            label={t("استهلاك العلف", "Feed Consumption")}
                            value={`${typeof house.feedConsumption === 'number' ? house.feedConsumption.toFixed(0) : 0} kg`}
                        />
                        <DetailRow
                            label={t("سخان 1", "Heater 1")}
                            value={`${typeof house.heater1Consumption === 'number' ? house.heater1Consumption.toFixed(1) : 0} kW`}
                        />
                        <DetailRow
                            label={t("سخان 2", "Heater 2")}
                            value={`${typeof house.heater2Consumption === 'number' ? house.heater2Consumption.toFixed(1) : 0} kW`}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

// Main Farms Component
const Farms = () => {
    const { data } = useRealTimeData();
    const location = useLocation();
    const { language } = useApp();
    const [selectedFarm, setSelectedFarm] = useState(null);

    const t = (ar, en) => language === 'ar' ? ar : en;

    useEffect(() => {
        if (location.state?.selectedFarmId) {
            setSelectedFarm(location.state.selectedFarmId);
        } else if (data?.farms?.length > 0 && !selectedFarm) {
            setSelectedFarm(data.farms[0].id);
        }
    }, [data, location.state, selectedFarm]);

    const farms = data?.farms || [];

    // Drag & Drop Reordering Logic
    const [draggedFarm, setDraggedFarm] = useState(null);
    const [farmOrder, setFarmOrder] = useState(() => {
        const saved = localStorage.getItem('sahara_farm_order');
        return saved ? JSON.parse(saved) : [];
    });

    const orderedFarms = React.useMemo(() => {
        if (!farms || farms.length === 0) return [];
        const orderMap = new Map((farmOrder || []).map((id, index) => [id, index]));
        return [...farms].sort((a, b) => {
            const orderA = orderMap.has(a.id) ? orderMap.get(a.id) : 999;
            const orderB = orderMap.has(b.id) ? orderMap.get(b.id) : 999;
            return orderA - orderB;
        });
    }, [farms, farmOrder]);

    const handleDrop = (e, targetFarmId) => {
        e.preventDefault();
        if (draggedFarm === targetFarmId || !draggedFarm) return;

        const sourceIndex = orderedFarms.findIndex(f => f.id === draggedFarm);
        const targetIndex = orderedFarms.findIndex(f => f.id === targetFarmId);

        if (sourceIndex === -1 || targetIndex === -1) return;

        const newOrderedFarms = [...orderedFarms];
        const [removed] = newOrderedFarms.splice(sourceIndex, 1);
        newOrderedFarms.splice(targetIndex, 0, removed);

        const newOrder = newOrderedFarms.map(f => f.id);
        setFarmOrder(newOrder);
        localStorage.setItem('sahara_farm_order', JSON.stringify(newOrder));
        setDraggedFarm(null);
    };

    const currentFarm = farms.find(f => f.id === selectedFarm) || orderedFarms[0] || {};
    const houses = currentFarm.houses || [];

    return (
        <div className="farms-container">
            <style>{`
                @keyframes float {
                    0%, 100% { transform: translateY(0) translateX(0); }
                    50% { transform: translateY(-50px) translateX(30px); }
                }


                @keyframes fadeInScale {
                    from {
                        opacity: 0;
                        transform: scale(0.9);
                    }
                    to {
                        opacity: 1;
                        transform: scale(1);
                    }
                }

                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.6; }
                }

                .animate-float {
                    animation: float 20s infinite ease-in-out;
                }

                .farms-container {
                    position: relative;
                    z-index: 1;
                    padding: 8px 12px;
                    max-width: 100%;
                }

                .houses-grid {
                    display: grid;
                    grid-template-columns: repeat(8, 1fr);
                    gap: 8px;
                    margin-bottom: 20px;
                    justify-content: center;
                    margin-left: auto;
                    margin-right: auto;
                }

                .glass-house-card {
                    background: rgba(255, 255, 255, 0.08);
                    backdrop-filter: blur(20px) saturate(180%);
                    -webkit-backdrop-filter: blur(20px) saturate(180%);
                    border: 1px solid rgba(255, 255, 255, 0.15);
                    border-radius: 14px;
                    padding: 8px;
                    position: relative;
                    overflow: visible;
                    transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                    cursor: pointer;
                }

                .glass-house-card::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: 1px;
                    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
                    opacity: 0;
                    transition: opacity 0.3s;
                }

                .glass-house-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 10px 25px rgba(59, 130, 246, 0.2);
                    border-color: rgba(59, 130, 246, 0.3);
                    background: rgba(255, 255, 255, 0.1);
                }

                .glass-house-card:hover::before {
                    opacity: 1;
                }

                .card-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 10px;
                }

                .house-name {
                    font-size: 13px;
                    font-weight: 700;
                    display: flex;
                    align-items: center;
                    gap: 5px;
                    color: #fff;
                }

                .status-indicator {
                    width: 7px;
                    height: 7px;
                    border-radius: 1px;
                    transform: rotate(45deg);
                    animation: led-glow 2s infinite ease-in-out;
                    box-shadow: 0 0 12px currentColor;
                    border: 1px solid rgba(255,255,255,0.4);
                    position: relative;
                }

                .status-indicator::after {
                    content: '';
                    position: absolute;
                    top: 15%;
                    left: 15%;
                    width: 30%;
                    height: 30%;
                    background: rgba(255,255,255,0.6);
                    border-radius: 1px;
                    filter: blur(0.5px);
                }

                .status-ok {
                    background: #10b981;
                    color: #10b981;
                }

                .status-warning {
                    background: #fbbf24;
                    color: #fbbf24;
                }

                .status-disconnected {
                    background: #ef4444;
                    color: #ef4444;
                    animation: led-glow 2s infinite ease-in-out;
                }

                .expand-btn-icon {
                    background: transparent;
                    border: none;
                    padding: 0;
                    color: rgba(147, 197, 253, 0.6);
                    cursor: pointer;
                    transition: all 0.3s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .expand-btn-icon:hover {
                    color: rgba(147, 197, 253, 1);
                    transform: scale(1.1);
                }

                .temp-display {
                    background: linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(59, 130, 246, 0.1) 100%);
                    border-radius: 10px;
                    padding: 6px;
                    margin-bottom: 6px;
                    text-align: center;
                    border: 1px solid rgba(59, 130, 246, 0.3);
                }

                .temp-main {
                    font-size: 22px;
                    font-weight: 900;
                    background: linear-gradient(135deg, #93c5fd 0%, #3b82f6 100%);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    background-clip: text;
                    margin-bottom: 2px;
                    letter-spacing: -0.5px;
                    line-height: 1;
                }

                .temp-label {
                    font-size: 7px;
                    opacity: 0.7;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    color: #dbeafe;
                }

                .sensors-grid {
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 4px;
                    margin-bottom: 6px;
                }

                .glass-sensor-item {
                    background: rgba(255, 255, 255, 0.06);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    border-radius: 6px;
                    padding: 4px;
                    transition: all 0.3s;
                    text-align: center;
                }

                .glass-sensor-item:hover {
                    background: rgba(255, 255, 255, 0.1);
                    border-color: rgba(59, 130, 246, 0.4);
                }

                .sensor-label {
                    font-size: 7px;
                    opacity: 0.6;
                    margin-bottom: 1px;
                    color: #dbeafe;
                }

                .sensor-value {
                    font-size: 13px;
                    font-weight: 800;
                    color: #fff;
                    letter-spacing: -0.3px;
                    line-height: 1.1;
                }

                .metrics {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 4px;
                    padding-top: 6px;
                    border-top: 1px solid rgba(255, 255, 255, 0.08);
                }

                .card-details {
                    max-height: 0;
                    overflow: hidden;
                    transition: max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                }

                .card-details.expanded {
                    max-height: 500px;
                }

                .details-content {
                    padding-top: 14px;
                    border-top: 1px solid rgba(255, 255, 255, 0.08);
                    margin-top: 14px;
                }

                @media (max-width: 768px) {
                    .farms-container {
                        padding: 6px;
                    }
                    
                    .houses-grid {
                        grid-template-columns: repeat(4, 1fr);
                        gap: 6px;
                    }
                }

                @media (min-width: 769px) and (max-width: 1024px) {
                    .houses-grid {
                        grid-template-columns: repeat(6, 1fr);
                    }
                }

                @media (min-width: 1025px) {
                    .houses-grid {
                        grid-template-columns: repeat(8, 1fr);
                    }
                }
            `}</style>


            {/* Farm Selector (if multiple farms) */}
            {farms.length > 1 && (
                <div className="flex flex-wrap gap-2 mb-4 justify-center">
                    {orderedFarms.map(farm => {
                        const isActive = selectedFarm === farm.id;
                        const isDisconnected = farm.connectionStatus === 'disconnected';
                        const hasAlarms = farm.houses?.some(h => h.alarms?.length > 0);
                        const isDragging = draggedFarm === farm.id;

                        return (
                            <button
                                key={farm.id}
                                draggable
                                onDragStart={(e) => {
                                    setDraggedFarm(farm.id);
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', farm.id); // for browsers compatibility
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                }}
                                onDragEnd={() => setDraggedFarm(null)}
                                onDrop={(e) => handleDrop(e, farm.id)}
                                onClick={() => setSelectedFarm(farm.id)}
                                className={`relative glass-house-card transition-all duration-300 flex items-center justify-center gap-2 ${isActive ? 'ring-2 ring-blue-500 scale-105 z-10' : 'opacity-70 hover:opacity-100 hover:scale-102'} ${isDragging ? 'opacity-30 scale-95 border-dashed border-blue-500/50' : 'cursor-grab active:cursor-grabbing'}`}
                                style={{
                                    height: '25px',
                                    paddingLeft: '10px',
                                    paddingRight: '10px',
                                    minWidth: '80px',
                                    maxWidth: '120px'
                                }}
                            >
                                <div className={`flex-shrink-0 ${isActive ? 'text-blue-400' : 'text-white/60'} translate-y-[0px]`}>
                                    <Home size={12} />
                                </div>

                                <h3 className={`text-[10px] font-bold truncate m-0 p-0 leading-none ${isActive ? 'text-blue-400' : 'text-white'} translate-y-[8px] translate-x-[0px]`}>
                                    {t(farm.name, farm.name?.replace('مزرعة', 'Farm'))}
                                </h3>

                                <div className={`w-2 h-2 rounded-full border border-white/30 shadow-lg led-status flex-shrink-0 translate-y-[0px] ${farm.active === false ? 'bg-slate-500' : (isDisconnected ? 'bg-red-500' :
                                    hasAlarms ? 'bg-amber-400' : 'bg-emerald-400')
                                    }`}>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Houses Grid */}
            {currentFarm?.active === false ? (
                <div className="glass-house-card p-16 text-center border-rose-500/20 bg-rose-500/5">
                    <Wind size={48} className="mx-auto mb-4 text-rose-400 opacity-80" />
                    <h3 className="text-2xl font-black mb-2 text-rose-400">{t('المزرعة في وضع الصيانة', 'Farm in Maintenance')}</h3>
                    <p className="opacity-70 text-lg">{t('تم إيقاف جلب البيانات والتنبيهات يدوياً لهذه المزرعة من الإعدادات', 'Data updates and alerts have been manually disabled for this farm in settings')}</p>
                    <div className="mt-6 inline-block px-4 py-2 rounded-full border border-rose-500/20 text-rose-300 text-[10px] font-black uppercase tracking-widest">
                        {t('إيقاف يدوي نشط', 'Manual Shutdown Active')}
                    </div>
                </div>
            ) : currentFarm.connectionStatus === 'disconnected' ? (
                <div className="glass-house-card p-16 text-center">
                    <Signal size={48} className="mx-auto mb-4 text-red-400 animate-pulse" />
                    <h3 className="text-2xl font-bold mb-2">{t('المزرعة غير متصلة', 'Farm Disconnected')}</h3>
                    <p className="opacity-70">{t('يرجى التحقق من اتصال الإنترنت أو حالة المتحكم في المزرعة', 'Please check internet connection or farm controller status')}</p>
                </div>
            ) : (
                <div className="houses-grid">
                    {houses.map(house => (
                        <HouseCard
                            key={house.id}
                            house={house}
                            alarms={house.alarms}
                            active={house.active !== false}
                            disabledSensors={currentFarm.disabledSensors}
                        />
                    ))}
                    {houses.length === 0 && (
                        <div className="glass-house-card p-16 text-center col-span-full">
                            <Home size={48} className="mx-auto mb-4 opacity-40" />
                            <p className="text-lg opacity-60">{t('لا توجد حظائر في هذه المزرعة', 'No houses found in this farm')}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Farms;
