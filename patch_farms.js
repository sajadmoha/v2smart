const fs = require('fs');
const file = '/Users/gh/Downloads/sahara1/sahara_dashboard/src/pages/Farms.jsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /\/\/ Sensor Item Component([\s\S]*?)\/\/ Main Farms Component/;

const replacement = `// Shared Metric Component
const SensorBadge = ({ label, value, unit = '°C', isAlert = false }) => (
    <div className={\`flex flex-col items-center justify-center p-2 rounded-xl border transition-all duration-300 \${isAlert ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20' : 'bg-white/40 dark:bg-white/[0.02] border-gray-100 dark:border-white/5'}\`}>
        <div className={\`text-[10px] font-medium mb-1 \${isAlert ? 'text-red-500' : 'text-gray-500 dark:text-gray-400'}\`}>{label}</div>
        <div className={\`text-base font-black tracking-tight leading-none flex items-baseline gap-0.5 \${isAlert ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}\`}>
            {value}<span className="text-[10px] uppercase font-bold opacity-50">{unit}</span>
        </div>
    </div>
);

const DetailRow = ({ label, value, isWarning = false }) => (
    <div className="flex justify-between items-center py-2.5 text-sm border-b border-gray-100/50 dark:border-white/5 last:border-0">
        <span className="text-gray-500 dark:text-gray-400 font-medium">{label}</span>
        <span className={\`font-bold \${isWarning ? 'text-red-500 dark:text-red-400' : 'text-gray-900 dark:text-white'}\`}>{value}</span>
    </div>
);

// New Ultra-Premium House Card Component
const HouseCard = ({ house, active, disabledSensors = [] }) => {
    const { language } = useApp();
    const [expanded, setExpanded] = useState(false);
    const t = (ar, en) => language === 'ar' ? ar : en;

    const isConnected = active && house.temp != null && house.temp !== 0;
    const hasAlarms = house.alarms?.length > 0;

    let statusType = 'ok';
    if (!isConnected) statusType = 'disconnected';
    else if (hasAlarms) statusType = 'warning';

    return (
        <div
            className={\`premium-card cursor-pointer flex flex-col \${expanded ? 'col-span-2 row-span-2' : ''}\`}
            style={{ animationDelay: \`\${Math.random() * 0.2}s\` }}
            onClick={() => setExpanded(!expanded)}
        >
            {/* Soft decorative glow */}
            <div className={\`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none transition-colors duration-500 \${statusType === 'ok' ? 'bg-emerald-500' : statusType === 'warning' ? 'bg-amber-500' : 'bg-red-500'}\`}></div>

            <div className="p-4 relative z-10">
                {/* Header */}
                <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-2">
                        <div className={\`status-dot \${statusType === 'ok' ? 'active' : statusType === 'warning' ? 'bg-amber-500' : 'error'}\`}></div>
                        <h3 className="text-base font-black text-gray-900 dark:text-white tracking-tight">
                            {t(house.name, house.name?.replace('الحظيرة', 'House'))}
                        </h3>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/20 transition-all">
                        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                </div>

                {/* Main Temperature Display */}
                <div className="flex flex-col items-center justify-center py-4 mb-4 bg-gradient-to-br from-blue-50 to-indigo-50/50 dark:from-blue-900/10 dark:to-indigo-500/5 rounded-2xl border border-blue-100/50 dark:border-blue-500/10">
                    <div className="text-4xl font-black gradient-text tracking-tighter leading-none mb-1">
                        {house.temp?.toFixed(1) || '--'}<span className="text-xl opacity-60 ml-0.5 text-blue-500">°C</span>
                    </div>
                    <div className="text-[10px] font-bold text-blue-500/70 dark:text-blue-400/60 uppercase tracking-widest">
                        {t('متوسط الحرارة', 'Avg Temp')}
                    </div>
                </div>

                {/* Sub Sensors Grid */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                    <SensorBadge label={t('مستشعر 1', 'Sensor 1')} value={house.tempSensor1?.toFixed(1) || '--'} />
                    <SensorBadge label={t('مستشعر 2', 'Sensor 2')} value={house.tempSensor2?.toFixed(1) || '--'} />
                    <SensorBadge label={t('مستشعر 3', 'Sensor 3')} value={house.tempSensor3?.toFixed(1) || '--'} />
                    <SensorBadge label={t('مستشعر 4', 'Sensor 4')} value={house.tempSensor4?.toFixed(1) || '--'} isAlert={house.tempSensor4 === 0} />
                </div>

                {/* Key Metrics */}
                <div className="flex items-center justify-between px-2 pt-3 border-t border-gray-100 dark:border-white/5">
                    <div className="flex flex-col items-center">
                        <span className="text-sm font-black text-gray-700 dark:text-gray-200">{house.humidity?.toFixed(0) || 0}<span className="text-[10px] text-gray-400 font-bold ml-0.5">%</span></span>
                        <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">{t('الرطوبة', 'Humidity')}</span>
                    </div>
                    <div className="w-[1px] h-8 bg-gray-200/50 dark:bg-white/10"></div>
                    <div className="flex flex-col items-center">
                        <span className="text-sm font-black text-gray-700 dark:text-gray-200">{house.pressure?.toFixed(0) || 0}<span className="text-[10px] text-gray-400 font-bold ml-0.5">Pa</span></span>
                        <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">{t('الضغط', 'Pressure')}</span>
                    </div>
                    <div className="w-[1px] h-8 bg-gray-200/50 dark:bg-white/10"></div>
                    <div className="flex flex-col items-center">
                        <span className="text-sm font-black text-blue-600 dark:text-blue-400">{house.dayNumber || 0}<span className="text-[10px] text-blue-400 opacity-60 font-bold ml-0.5">D</span></span>
                        <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">{t('العمر', 'Age')}</span>
                    </div>
                </div>

                {/* Expanded Details Section */}
                {expanded && (
                    <div className="mt-5 pt-5 border-t border-gray-100 dark:border-white/5 animate-in slide-in-from-top-2 fade-in duration-300">
                        {/* Heatmap Visualization */}
                        <div className="mb-4 rounded-xl overflow-hidden shadow-sm border border-gray-100 dark:border-white/5">
                            <HouseHeatmap sensors={{
                                tempSensor1: house.tempSensor1,
                                tempSensor2: house.tempSensor2,
                                tempSensor3: house.tempSensor3,
                                tempSensor4: house.tempSensor4
                            }} />
                        </div>

                        {/* Detailed Metrics List */}
                        <div className="bg-gray-50/50 dark:bg-white/[0.02] rounded-xl p-4 border border-gray-100/50 dark:border-white/5">
                            <DetailRow label={t("استهلاك المياه الكلي", "Total Water")} value={\`\${house.waterConsumption?.toFixed(1) || 0} m³\`} />
                            <DetailRow label={t("نسبة التهوية المطلوبة", "Vent. Demand")} value={\`\${house.ventilationDemand?.toFixed(0) || 0}%\`} />
                            <DetailRow label={t("استهلاك العلف", "Feed Used")} value={\`\${house.feedConsumption?.toFixed(0) || 0} kg\`} />
                            <DetailRow label={t("استهلاك سخان 1", "Heater 1")} value={\`\${house.heater1Consumption?.toFixed(1) || 0} kW\`} />
                            <DetailRow label={t("استهلاك سخان 2", "Heater 2")} value={\`\${house.heater2Consumption?.toFixed(1) || 0} kW\`} />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

// Main Farms Component
`;

content = content.replace(regex, replacement);

// Remove the inline style injection completely
content = content.replace(/<style>\{`[\s\S]*?`\}<\/style>/, '');

content = content.replace(/className="farms-container"/g, 'className="relative z-10 w-full"');
content = content.replace(/<div className="houses-grid">/g, '<div className="w-full grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6 mt-4 pb-8">');
content = content.replace(/className={\`relative glass-house-card/g, 'className={`relative premium-card');
content = content.replace(/className="glass-house-card/g, 'className="premium-card');

fs.writeFileSync(file, content);
console.log('Farms.jsx has been successfully patched for ultra-premium design!');
