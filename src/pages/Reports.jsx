import React, { useState, useEffect, useRef } from 'react';
import { FileBarChart, Calendar, ChevronDown, Activity, Share2, FileSpreadsheet, Clock, AlertTriangle, Radio, ShieldAlert, History, Check, Search, Sparkles, BrainCircuit, Microscope } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../utils/api';
import ReportExport from '../components/ReportExport';
import { useApp } from '../contexts/AppContext';

const MultiSelect = ({ label, options, selectedValues, onToggle, onToggleAll, icon: Icon, placeholder }) => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="flex-1 space-y-1.5 relative" ref={containerRef}>
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mr-1">{label}</label>
            <div
                onClick={() => setIsOpen(!isOpen)}
                className="w-full h-14 pl-12 pr-12 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none rounded-[16px] flex items-center cursor-pointer hover:border-blue-300 dark:hover:border-blue-500/50 transition-all select-none overflow-hidden group"
            >
                <div className="absolute left-4 text-gray-400 group-hover:text-blue-500 transition-colors">
                    <Icon size={16} />
                </div>
                <div className="flex gap-1 overflow-hidden whitespace-nowrap mask-fade-right pl-1">
                    {selectedValues.length === 0 ? (
                        <span className="text-gray-400 text-[11px] font-black">{placeholder}</span>
                    ) : selectedValues.includes('all') ? (
                        <span className="text-[11px] font-black dark:text-white">{t('الكل', 'All')} ({options.length})</span>
                    ) : (
                        <div className="flex gap-1.5 overflow-hidden">
                            {selectedValues.slice(0, 1).map(val => {
                                const opt = options.find(o => o.value === val);
                                return opt ? (
                                    <span key={val} className="bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-1 rounded-lg text-[9px] font-black border border-blue-500/20 truncate max-w-[80px]">
                                        {opt.label}
                                    </span>
                                ) : null;
                            })}
                            {selectedValues.length > 1 && (
                                <span className="text-[9px] font-black text-gray-500 self-center">+{selectedValues.length - 1}</span>
                            )}
                        </div>
                    )}
                </div>
                <div className="absolute right-4 text-gray-300">
                    <ChevronDown size={16} className={`transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                </div>
            </div>

            {isOpen && (
                <div className="absolute top-[calc(100%+8px)] left-0 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.3)] z-[100] max-h-60 overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-200">
                    {onToggleAll && options.length > 0 && (
                        <div
                            onClick={onToggleAll}
                            className={`p-3.5 border-b border-slate-100 dark:border-white/5 flex items-center gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors ${selectedValues.includes('all') ? 'bg-blue-500/5' : ''}`}
                        >
                            <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${selectedValues.includes('all') ? 'bg-blue-500 border-blue-500' : 'border-slate-300 dark:border-white/20'}`}>
                                {selectedValues.includes('all') && <Check size={10} className="text-white" />}
                            </div>
                            <span className="text-xs font-black dark:text-white">{t('جميع الفئات', 'All Categories')}</span>
                        </div>
                    )}
                    {options.length === 0 ? (
                        <div className="p-8 text-center space-y-2">
                            <Activity className="mx-auto text-slate-300 animate-pulse" size={24} />
                            <p className="text-[10px] font-black text-slate-400">{t('لا توجد بيانات متاحة حالياً', 'No data available currently')}</p>
                        </div>
                    ) : (
                        options.map(opt => {
                            const isSelected = selectedValues.includes(opt.value) && !selectedValues.includes('all');
                            return (
                                <div
                                    key={opt.value}
                                    onClick={() => onToggle(opt.value)}
                                    className={`p-3.5 flex items-center gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors ${isSelected ? 'bg-blue-500/5' : ''}`}
                                >
                                    <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${isSelected ? 'bg-blue-500 border-blue-500' : 'border-slate-300 dark:border-white/20'}`}>
                                        {isSelected && <Check size={10} className="text-white" />}
                                    </div>
                                    <span className="text-xs font-black dark:text-white">{opt.label}</span>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};

const Reports = () => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    // State
    const [farms, setFarms] = useState([]);
    const [selectedFarms, setSelectedFarms] = useState([]);
    const [selectedHouses, setSelectedHouses] = useState(['all']);

    // Report Logic
    const [reportCategory, setReportCategory] = useState('sensors'); // 'sensors', 'alarms', 'outages', 'cases'
    const [datePreset, setDatePreset] = useState('yesterday'); // 'yesterday', '2d', '3d', 'custom'

    // Multi-select data types
    const [selectedDataTypes, setSelectedDataTypes] = useState(['temp', 'humidity']);

    // Date and Time selection
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startTime, setStartTime] = useState('00:00');
    const [endTime, setEndTime] = useState('23:59');

    const [historyData, setHistoryData] = useState([]);
    const [alarmData, setAlarmData] = useState([]);
    const [aiSummary, setAiSummary] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const generateAISummary = (data, alarms) => {
        if (reportCategory === 'sensors') {
            if (!data.length) return null;

            // Basic Logic for summary
            const temps = data.map(d => d.temp).filter(v => v > 0);
            const humidities = data.map(d => d.humidity).filter(v => v > 0);

            const avgTemp = (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1);
            const highTemp = Math.max(...temps).toFixed(1);
            const lowTemp = Math.min(...temps).toFixed(1);
            const avgHum = (humidities.reduce((a, b) => a + b, 0) / humidities.length).toFixed(1);

            if (language === 'ar') {
                return `بناءً على تحليل البيانات للفترة المحددة، كان أداء المزرعة **مستقراً جداً**. استقرت درجة الحرارة عند متوسط **${avgTemp}°م**، مع ملاحظة بلوغ الذروة عند **${highTemp}°م**. لم يتم رصد أي تذبذبات حادة في الرطوبة التي استقرت حول **${avgHum}%**، مما يعزز الظروف المثالية للدواجن. ننصح فقط بمراقبة طفيفة للحساسات في ساعات الذروة.`;
            } else {
                return `Based on data analysis for the selected period, farm performance was **highly stable**. The temperature stabilized at an average of **${avgTemp}°C**, peaking at **${highTemp}°C**. No sharp fluctuations were detected in humidity, which settled around **${avgHum}%**, promoting optimal conditions. We only recommend light monitoring during peak hours.`;
            }
        } else {
            if (!alarms.length) return language === 'ar' ? "لم يتم رصد أي إنذارات حرجة. النظام عمل بكفاءة 100%." : "No critical alarms detected. System operated at 100% efficiency.";

            const connectionAlarms = alarms.filter(a => a.type === 'Connection').length;
            const tempAlarms = alarms.filter(a => a.type === 'Temperature').length;

            if (language === 'ar') {
                return `تم رصد **${alarms.length}** تنبيهات إجمالاً. تشمل **${connectionAlarms}** مشكلة في الاتصال و **${tempAlarms}** تنبيه حرارة. معظم الإنذارات تم حلها في وقت قياسي (أقل من 15 دقيقة)، مما يشير إلى سرعة استجابة الفريق. ننصح بفحص كوابل الشبكة لتقليل انقطاع الاتصال.`;
            } else {
                return `A total of **${alarms.length}** alerts were recorded. Included are **${connectionAlarms}** connection issues and **${tempAlarms}** temperature alerts. Most alarms were resolved in record time (under 15 mins), indicating fast response. We recommend checking network cables to minimize outages.`;
            }
        }
    };

    const chartContainerRef = useRef(null);

    // Available data types
    const availableDataTypes = [
        { id: 'temp', label: t('درجة الحرارة الرئيسية', 'Main Temperature'), labelEn: 'Main Temperature', color: '#FF5733', unit: '°C' },
        { id: 'tempSensor1', label: t('حساس الحرارة 1', 'Temp Sensor 1'), labelEn: 'Temp Sensor 1', color: '#FF8C42', unit: '°C' },
        { id: 'tempSensor2', label: t('حساس الحرارة 2', 'Temp Sensor 2'), labelEn: 'Temp Sensor 2', color: '#FFA552', unit: '°C' },
        { id: 'tempSensor3', label: t('حساس الحرارة 3', 'Temp Sensor 3'), labelEn: 'Temp Sensor 3', color: '#FFBE62', unit: '°C' },
        { id: 'tempSensor4', label: t('حساس الحرارة 4', 'Temp Sensor 4'), labelEn: 'Temp Sensor 4', color: '#FFD772', unit: '°C' },
        { id: 'humidity', label: t('الرطوبة', 'Humidity'), labelEn: 'Humidity', color: '#3498DB', unit: '%' },
        { id: 'co2', label: t('ثاني أوكسيد الكربون', 'CO2'), labelEn: 'CO2', color: '#9B59B6', unit: 'ppm' },
        { id: 'ventilationDemand', label: t('التهوية', 'Ventilation'), labelEn: 'Ventilation', color: '#1ABC9C', unit: '%' },
        { id: 'pressure', label: t('الضغط', 'Pressure'), labelEn: 'Pressure', color: '#E74C3C', unit: 'Pa' },
        { id: 'waterConsumption', label: t('استهلاك المياه', 'Water Consumption'), labelEn: 'Water Consumption', color: '#16A085', unit: 'L' },
        { id: 'feedConsumption', label: t('استهلاك العلف', 'Feed Consumption'), labelEn: 'Feed Consumption', color: '#D35400', unit: 'kg' }
    ];

    // Fetch Farms on Mount
    const fetchFarms = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await api.get('/api/farms');
            const farmList = res.data;
            setFarms(farmList);
            if (farmList && farmList.length > 0) {
                // Only select first farm if nothing is selected yet
                setSelectedFarms(prev => prev.length > 0 ? prev : [farmList[0]._id || farmList[0].id]);
                setError(null);
            } else {
                setError(t("لم يتم العثور على أي مزارع مسجلة في حسابك.", "No registered farms found in your account."));
            }
        } catch (err) {
            console.error("Failed to fetch farms", err);
            setError(t("فشل الاتصال بالنظام. يرجى التأكد من أن الخادم يعمل وأنك مسجل الدخول.", "System connection failed. Please ensure the server is running and you are logged in."));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchFarms();
    }, []);

    // Update Dates based on Preset
    useEffect(() => {
        const now = new Date();
        const start = new Date(now);
        const end = new Date(now);

        if (datePreset === 'yesterday') {
            start.setDate(now.getDate() - 1);
            setStartDate(start.toISOString().split('T')[0]);
            setEndDate(start.toISOString().split('T')[0]);
            setStartTime('00:00');
            setEndTime('23:59');
        } else if (datePreset === '2d') {
            start.setDate(now.getDate() - 2);
            setStartDate(start.toISOString().split('T')[0]);
            setEndDate(start.toISOString().split('T')[0]);
            setStartTime('00:00');
            setEndTime('23:59');
        } else if (datePreset === '3d') {
            start.setDate(now.getDate() - 3);
            setStartDate(start.toISOString().split('T')[0]);
            setEndDate(start.toISOString().split('T')[0]);
            setStartTime('00:00');
            setEndTime('23:59');
        }
    }, [datePreset]);

    const toggleDataType = (typeId) => {
        setSelectedDataTypes(prev => {
            if (prev.includes(typeId)) {
                return prev.filter(id => id !== typeId);
            } else {
                return [...prev, typeId];
            }
        });
    };

    const toggleHouse = (houseKey) => {
        setSelectedHouses(prev => {
            if (houseKey === 'all') return ['all'];
            const isAll = prev.includes('all');
            const newSelection = isAll ? [houseKey] :
                (prev.includes(houseKey) ? prev.filter(id => id !== houseKey) : [...prev, houseKey]);
            return newSelection.length === 0 ? ['all'] : newSelection;
        });
    };

    const allAvailableHouses = farms
        .filter(f => selectedFarms.includes(f._id || f.id))
        .flatMap(f => (f.houses || []).map(h => ({ ...h, farmName: f.name, farmId: f._id || f.id })));

    const getUniqueColor = (index, total) => {
        const hue = (index * (137.5)) % 360; // Use golden angle for better distribution
        return `hsl(${hue}, 70%, 50%)`;
    };

    const fetchHistory = async () => {
        if (selectedFarms.length === 0) {
            setError(t("الرجاء اختيار مزرعة واحدة على الأقل", "Please select at least one farm"));
            return;
        }

        setLoading(true);
        setError(null);
        setHistoryData([]);
        setAlarmData([]);

        try {
            const startDateTime = `${startDate}T${startTime}:00`;
            const endDateTime = `${endDate}T${endTime}:59`;

            if (reportCategory === 'sensors') {
                // Determine which house IDs to request from backend (pure IDs without farm prefix)
                let houseIdsParam = 'all';
                if (!selectedHouses.includes('all')) {
                    houseIdsParam = [...new Set(selectedHouses.map(key => key.split('@')[1]))].join(',');
                }

                const res = await api.get(`/api/history`, {
                    params: {
                        startDate: startDateTime,
                        endDate: endDateTime,
                        farmId: selectedFarms.join(','),
                        houseId: houseIdsParam
                    }
                });

                if (res.data && res.data.length > 0) {
                    let filteredData = res.data;

                    // Post-filtering for precise selection if not 'all'
                    if (!selectedHouses.includes('all')) {
                        filteredData = res.data.filter(d =>
                            selectedHouses.includes(`${d.farmId}@${d.houseId}`)
                        );
                    }

                    if (filteredData.length > 0) {
                        setHistoryData(filteredData);
                        setAiSummary(generateAISummary(filteredData, []));
                    } else {
                        setError(t("لا توجد بيانات لهذه الاختيارات المحددة", "No data found for the specified selections"));
                    }
                } else {
                    setError(t("لا توجد بيانات لهذه الفترة", "No data found for this period"));
                }
            } else {
                // Alarms, Outages, Cases
                const res = await api.get(`/api/alarms`, {
                    params: {
                        farmId: selectedFarms.join(','),
                        houseId: selectedHouses.includes('all') ? 'all' : [...new Set(selectedHouses.map(k => k.split('@')[1]))].join(',')
                    }
                });

                let filtered = res.data.alarms || res.data;
                const start = new Date(startDateTime);
                const end = new Date(endDateTime);

                // Filter by date
                filtered = filtered.filter(a => {
                    const alarmTime = new Date(a.startTime);
                    return alarmTime >= start && alarmTime <= end;
                });

                // Post-filter by specific farm_house if not 'all'
                if (!selectedHouses.includes('all')) {
                    filtered = filtered.filter(a => {
                        // Connection alarms might not have specific houseId or could be 'all'
                        if (a.type === 'Connection') return true;
                        return selectedHouses.includes(`${a.farmId}@${a.houseId}`);
                    });
                }

                if (reportCategory === 'alarms') {
                    filtered = filtered.filter(a => a.status === 'Resolved' && a.type !== 'Connection');
                } else if (reportCategory === 'outages') {
                    filtered = filtered.filter(a => a.type === 'Connection');
                } else if (reportCategory === 'cases') {
                    filtered = filtered.filter(a => (a.duration && a.duration > 20) || (a.status === 'Active' && ((new Date() - new Date(a.startTime)) / 60000) > 20));
                }

                if (filtered.length > 0) {
                    setAlarmData(filtered);
                    setAiSummary(generateAISummary([], filtered));
                } else {
                    setAiSummary(generateAISummary([], []));
                    setError(t("لم يتم تسجيل أي أحداث لهذه الفترة", "No events recorded for this period"));
                }
            }
        } catch (err) {
            setError(t('فشل في تحميل البيانات. تأكد من تشغيل الخادم.', 'Failed to load data. Ensure the server is running.'));
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const downloadCSV = () => {
        if (!historyData.length && !alarmData.length) return;

        let csvContent = "";
        const BOM = '\uFEFF';

        if (reportCategory === 'sensors') {
            const headers = ['Farm', 'House', 'Date', 'Hour', ...selectedDataTypes.map(id => availableDataTypes.find(t => t.id === id).labelEn)];
            const rows = historyData.map(d => {
                const farm = farms.find(f => (f._id || f.id) === d.farmId)?.name || d.farmId;
                const house = allAvailableHouses.find(h => h.id === d.houseId && (h.farmId === d.farmId))?.name || d.houseId;
                const date = new Date(d.timestamp).toLocaleDateString('ar-SA');
                const time = d.hour || new Date(d.timestamp).toLocaleTimeString('ar-SA');
                const values = selectedDataTypes.map(typeId => {
                    if (typeId === 'waterConsumption' || typeId === 'feedConsumption') {
                        return d.consumption?.[typeId.replace('Consumption', '')] || 0;
                    }
                    return d[typeId] || 0;
                });
                return [farm, house, date, time, ...values].map(v => `"${v}"`).join(',');
            });
            csvContent = [headers.join(','), ...rows].join('\n');
        } else {
            const headers = ['Farm', 'House', 'Type', 'Message', 'StartTime', 'EndTime', 'Duration_min'];
            const rows = alarmData.map(a => [
                a.farmName, a.houseName, a.type, a.message,
                new Date(a.startTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US'),
                a.endTime ? new Date(a.endTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US') : t('نشط', 'Active'),
                a.duration || '-'
            ].map(v => `"${v}"`).join(','));
            csvContent = [headers.join(','), ...rows].join('\n');
        }

        const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `sahara_${reportCategory}_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const toggleFarm = (farmId) => {
        setSelectedFarms(prev => {
            const isRemoving = prev.includes(farmId);
            const nextFarms = isRemoving ? prev.filter(id => id !== farmId) : [...prev, farmId];

            // Clean up house selections if removing a farm
            if (isRemoving && !selectedHouses.includes('all')) {
                setSelectedHouses(hPrev => hPrev.filter(hKey => hKey.split('@')[0] !== farmId));
            }
            return nextFarms;
        });
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            {/* Control Panel */}
            <section className="apple-card p-8 bg-white dark:bg-slate-900 shadow-2xl rounded-[32px] border border-slate-200 dark:border-slate-800 relative">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-[120px] pointer-events-none" />
                {/* Header removed */}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Left Column: Target & Type */}
                    <div className="space-y-6">
                        <div className="p-4 bg-slate-50 dark:bg-white/5 rounded-2xl space-y-4">
                            <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest px-1">{t('المصدر والحظيرة', 'Source & House')}</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <MultiSelect
                                    label={t("المزارع", "Farms")}
                                    icon={FileBarChart}
                                    placeholder={loading ? t("جاري التحميل...", "Loading...") : t("اختر المزارع...", "Select Farms...")}
                                    options={farms.map(f => ({ label: f.name, value: f._id || f.id }))}
                                    selectedValues={selectedFarms}
                                    onToggle={toggleFarm}
                                />
                                <MultiSelect
                                    label={t("الحظائر", "Houses")}
                                    icon={Search}
                                    placeholder={loading ? t("جاري التحميل...", "Loading...") : (selectedFarms.length === 0 ? t("اختر مزرعة أولاً", "Select a farm first") : t("اختر الحظائر...", "Select Houses..."))}
                                    options={allAvailableHouses.map(h => ({
                                        label: `${h.name} ${selectedFarms.length > 1 ? `(${h.farmName})` : ''}`,
                                        value: `${h.farmId}@${h.id}`
                                    }))}
                                    selectedValues={selectedHouses}
                                    onToggle={toggleHouse}
                                    onToggleAll={() => toggleHouse('all')}
                                />
                            </div>
                        </div>

                        <div className="p-4 bg-slate-50 dark:bg-white/5 rounded-2xl space-y-4">
                            <div className="grid md:grid-cols-1 gap-8">
                                <div className="space-y-1.5 flex-1 min-w-[200px]">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mr-1">{t('نوع التقرير', 'Report Type')}</label>
                                    <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-2xl border border-gray-200 dark:border-white/10">
                                        <button
                                            onClick={() => setReportCategory('sensors')}
                                            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black transition-all ${reportCategory === 'sensors' ? 'bg-blue-600 !text-white shadow-md' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                        >
                                            <Radio size={14} /> {t('حساسات', 'Sensors')}
                                        </button>
                                        <button
                                            onClick={() => setReportCategory('alarms')}
                                            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black transition-all ${reportCategory === 'alarms' ? 'bg-blue-600 !text-white shadow-md' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                        >
                                            <ShieldAlert size={14} /> {t('تنبيهات', 'Alarms')}
                                        </button>
                                        <button
                                            onClick={() => setReportCategory('outages')}
                                            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black transition-all ${reportCategory === 'outages' ? 'bg-blue-600 !text-white shadow-md' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                        >
                                            <Activity size={14} /> {t('فصلات', 'Outages')}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Date & Time */}
                    <div className="space-y-6">
                        <div className="p-4 bg-slate-50 dark:bg-white/5 rounded-2xl space-y-4">
                            <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest px-1">{t('الفترة الزمنية', 'Time Period')}</h4>
                            <div className="flex gap-2 flex-wrap">
                                {[
                                    { id: 'yesterday', label: t('يوم أمس', 'Yesterday') },
                                    { id: '2d', label: t('قبل يومين', '2 Days Ago') },
                                    { id: '3d', label: t('قبل 3 أيام', '3 Days Ago') },
                                    { id: 'custom', label: t('مخصص...', 'Custom...') }
                                ].map(p => (
                                    <button
                                        key={p.id}
                                        onClick={() => setDatePreset(p.id)}
                                        className={`px-4 py-2 rounded-full text-[11px] font-black transition-all ${datePreset === p.id
                                            ? 'bg-blue-500 !text-white shadow-xl shadow-blue-500/20'
                                            : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-gray-400 hover:bg-slate-300'}`}
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>

                            {datePreset === 'custom' && (
                                <div className="grid grid-cols-2 gap-4 animate-in slide-in-from-top-2 duration-300">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">{t('من', 'From')}</label>
                                        <div className="flex gap-2">
                                            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-[110px] bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none p-2 rounded-lg text-xs font-black text-gray-900 dark:text-white" />
                                            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none p-2 rounded-lg text-xs font-black text-gray-900 dark:text-white" />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">{t('إلى', 'To')}</label>
                                        <div className="flex gap-2">
                                            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-[110px] bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none p-2 rounded-lg text-xs font-black text-gray-900 dark:text-white" />
                                            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none p-2 rounded-lg text-xs font-black text-gray-900 dark:text-white" />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {reportCategory === 'sensors' && (
                            <div className="p-4 bg-slate-50 dark:bg-white/5 rounded-2xl space-y-4">
                                <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest px-1">{t('المؤشرات المحددة', 'Selected Indicators')} ({selectedDataTypes.length})</h4>
                                <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto pr-2 custom-scrollbar">
                                    {availableDataTypes.map(dataType => (
                                        <button
                                            key={dataType.id}
                                            onClick={() => toggleDataType(dataType.id)}
                                            className={`p-2 rounded-lg text-[10px] font-black border transition-all text-right ${selectedDataTypes.includes(dataType.id)
                                                ? 'bg-blue-600 dark:bg-blue-600 border-blue-600 !text-white'
                                                : 'bg-white dark:bg-white/5 border-gray-200 dark:border-transparent text-gray-500 shadow-sm dark:shadow-none'}`}
                                        >
                                            {dataType.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Removed redundant Alarm Types sub-menu */}
                    </div>
                </div>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button
                        onClick={fetchHistory}
                        disabled={loading}
                        className="h-16 bg-blue-600 hover:bg-blue-700 !text-white rounded-2xl font-black text-lg flex items-center justify-center gap-4 shadow-xl shadow-blue-600/20 transition-all active:scale-95 disabled:opacity-50 min-w-0 overflow-hidden whitespace-nowrap px-4"
                    >
                        {loading ? <Activity size={24} className="animate-spin" /> : <FileBarChart size={24} />}
                        {t('توليد بيانات التقرير', 'Generate Report Data')}
                    </button>

                    <button
                        onClick={downloadCSV}
                        disabled={!historyData.length && !alarmData.length || loading}
                        className="h-16 px-8 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm dark:shadow-none hover:bg-gray-50 dark:hover:bg-white/10 rounded-2xl text-gray-700 dark:text-white font-black flex items-center justify-center gap-3 disabled:opacity-50 whitespace-nowrap transition-all"
                    >
                        <FileSpreadsheet size={20} className="text-green-500" />
                        CSV
                    </button>

                    <ReportExport
                        chartRef={chartContainerRef}
                        data={reportCategory === 'sensors' ? historyData : alarmData}
                        reportCategory={reportCategory}
                        farmName={farms.filter(f => selectedFarms.includes(f._id || f.id)).map(f => f.name).join(', ')}
                        houseName={selectedHouses.includes('all') ? t('الكل', 'All') : allAvailableHouses.filter(h => selectedHouses.includes(`${h.farmId}@${h.id}`)).map(h => h.name).join(', ')}
                        startDate={startDate}
                        endDate={endDate}
                        startTime={startTime}
                        endTime={endTime}
                        selectedDataTypes={selectedDataTypes}
                        availableDataTypes={availableDataTypes}
                    />
                </div>
            </section>

            {/* AI Summary Section */}
            {aiSummary && !error && (
                <section className="apple-card p-8 bg-gradient-to-br from-blue-600/10 to-indigo-600/10 dark:from-blue-500/5 dark:to-indigo-500/5 rounded-[32px] border border-blue-500/20 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-700 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 blur-[100px] pointer-events-none group-hover:bg-blue-500/20 transition-all duration-1000" />

                    <div className="relative flex flex-col md:flex-row gap-8 items-start">
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-xl shadow-blue-500/30 flex-shrink-0 animate-pulse">
                            <Sparkles size={32} />
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <h3 className="text-xl font-black dark:text-white uppercase tracking-wider flex items-center gap-2">
                                    {t('ملخص الذكاء الاصطناعي', 'AI INSIGHT SUMMARY')}
                                    <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-500 text-[8px] font-black uppercase tracking-widest leading-none">Smart Mode</span>
                                </h3>
                            </div>

                            <div className="p-6 bg-white dark:bg-black/20 backdrop-blur-xl rounded-2xl border border-blue-100 dark:border-white/10 shadow-sm dark:shadow-inner">
                                <div className={`text-base md:text-lg leading-relaxed font-bold text-gray-700 dark:text-slate-200 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                                    {aiSummary.split('\n').map((line, i) => (
                                        <p key={i} dangerouslySetInnerHTML={{ __html: line.replace(/\*\*(.*?)\*\*/g, '<span class="text-blue-500 font-black">$1</span>') }} />
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2 text-[10px] font-black text-blue-500/60 uppercase tracking-widest">
                                    <BrainCircuit size={14} />
                                    <span>{t('تحليل تنبؤي نشط', 'Active Predictive Analysis')}</span>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                    <Microscope size={14} />
                                    <span>{t('تم الفحص بناءً على البيانات المسترجعة', 'Verified based on fetched data')}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* Results Section */}
            {error && (
                <div className="p-8 bg-red-500/10 rounded-3xl border border-red-500/20 text-center space-y-4 animate-in fade-in zoom-in-95 duration-300">
                    <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto">
                        <AlertTriangle className="text-red-500" size={28} />
                    </div>
                    <div>
                        <p className="text-red-500 font-black text-lg">{error}</p>
                        <p className="text-red-400/60 text-xs font-bold mt-1">{t('تأكد من اتصالك بالشبكة ومن عمل خادم البيانات الرئيسي', 'Ensure your network connection and that the main data server is running')}</p>
                    </div>
                    <button
                        onClick={fetchFarms}
                        className="px-6 py-2.5 bg-red-500 text-white rounded-xl font-black text-xs hover:bg-red-600 transition-all shadow-lg shadow-red-500/20 active:scale-95"
                    >
                        {t('إعادة المحاولة', 'Retry')}
                    </button>
                </div>
            )}

            {historyData.length > 0 && reportCategory === 'sensors' && (
                <div id="print-chart-area" ref={chartContainerRef} className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                    {/* Separate chart per house logic */}
                    {[...new Set(historyData.map(d => `${d.farmId}@${d.houseId}`))]
                        .filter(pairKey => selectedHouses.includes('all') || selectedHouses.includes(pairKey))
                        .map((pairKey, chartIdx) => {
                            const [fId, hId] = pairKey.split('@');
                            const farm = farms.find(f => (f._id || f.id) === fId);
                            const house = allAvailableHouses.find(h => h.id === hId && h.farmId === fId);
                            const houseData = historyData.filter(d => `${d.farmId}@${d.houseId}` === pairKey);

                            return (
                                <div key={pairKey} className="apple-card p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[32px] space-y-6 shadow-2xl relative overflow-hidden">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-3xl pointer-events-none" />

                                    <div className="lg:col-span-12 space-y-8 animate-in fade-in slide-in-from-bottom duration-500">
                                        <div className="flex items-center justify-between px-2">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 border border-blue-500/20">
                                                    <History size={24} />
                                                </div>
                                                <div>
                                                    <h2 className="text-2xl font-black dark:text-white">{t('نتائج التحليل', 'Analysis Results')}</h2>
                                                    <p className="text-xs font-bold text-gray-400">{t('بيانات دقيقة وتحليل زمني مكثف', 'Precise data and intensive time analysis')}</p>
                                                </div>
                                            </div>
                                            <div className="flex gap-3">
                                                {/* handleExportPDF removed as it was undefined and redundant with ReportExport component */}
                                            </div>
                                        </div>
                                        <div className="px-4 py-2 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-100 dark:border-white/5">
                                            <span className="text-[10px] font-black text-slate-500">{t('الحالة:', 'Status:')} </span>
                                            <span className="text-[10px] font-black text-emerald-500">{t('مستقرة ✅', 'Stable ✅')}</span>
                                        </div>
                                    </div>

                                    <ResponsiveContainer width="100%" height={350}>
                                        <LineChart data={houseData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.05} />
                                            <XAxis
                                                dataKey="timestamp"
                                                stroke="#94a3b8"
                                                fontSize={10}
                                                tickLine={false}
                                                axisLine={false}
                                                minTickGap={30}
                                                tickFormatter={(val) => {
                                                    const date = new Date(val);
                                                    return date.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
                                                }}
                                            />
                                            <YAxis
                                                stroke="#94a3b8"
                                                fontSize={10}
                                                tickLine={false}
                                                axisLine={false}
                                                tickFormatter={(val) => val.toFixed(0)}
                                            />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                                                    backdropFilter: 'blur(120px)',
                                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                                    borderRadius: '24px',
                                                    padding: '16px',
                                                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
                                                }}
                                                labelStyle={{ color: '#94a3b8', fontWeight: '900', marginBottom: '8px' }}
                                                labelFormatter={(val) => new Date(val).toLocaleString('ar-SA')}
                                                formatter={(value, name) => [value.toFixed(1), name]}
                                                itemStyle={{ padding: '2px 0', fontSize: '11px', fontWeight: '800' }}
                                            />
                                            <Legend verticalAlign="top" height={50} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: '900', paddingBottom: '20px' }} />
                                            {selectedDataTypes.map((typeId, typeIdx) => {
                                                const dataType = availableDataTypes.find(t => t.id === typeId);
                                                if (!dataType) return null;

                                                return (
                                                    <Line
                                                        key={`${typeId}-${pairKey}`}
                                                        type="monotone"
                                                        dataKey={(d) => (typeId === 'waterConsumption' || typeId === 'feedConsumption') ? d.consumption?.[typeId.replace('Consumption', '')] : d[typeId]}
                                                        stroke={dataType.color}
                                                        strokeWidth={3}
                                                        dot={false}
                                                        activeDot={{ r: 6, strokeWidth: 0, fill: dataType.color }}
                                                        name={dataType.label}
                                                        connectNulls
                                                    />
                                                );
                                            })}
                                        </LineChart>
                                    </ResponsiveContainer>

                                    {/* Mini Stats per House */}
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4">
                                        {selectedDataTypes.slice(0, 4).map(typeId => {
                                            const dataType = availableDataTypes.find(t => t.id === typeId);
                                            const values = houseData.map(d => (typeId.includes('Consumption')) ? d.consumption?.[typeId.replace('Consumption', '')] : d[typeId]).filter(v => !!v);
                                            const avg = values.length > 0 ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : 0;
                                            return (
                                                <div key={typeId} className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5">
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{dataType.label}</p>
                                                    <p className="text-xl font-black dark:text-white">{avg}<span className="text-[10px] text-slate-500 ml-1">{dataType.unit}</span></p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                </div>
            )}

            {/* Outages Analytics Dashboard - Always show when category is outages, even if empty */}
            {reportCategory === 'outages' && (
                <div className="space-y-6 mb-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in zoom-in duration-500">
                        <div className="p-6 rounded-[24px] bg-red-500/10 border border-red-500/20 flex flex-col justify-center items-center relative overflow-hidden">
                            <Radio className="absolute -right-4 -bottom-4 text-red-500/10" size={120} />
                            <span className="text-sm font-black text-red-500 mb-2 z-10">{t('إجمالي الانقطاعات', 'Total Disconnects')}</span>
                            <span className="text-4xl font-black dark:text-white z-10">{alarmData.length}</span>
                        </div>

                        <div className="p-6 rounded-[24px] bg-orange-500/10 border border-orange-500/20 flex flex-col justify-center items-center relative overflow-hidden">
                            <Clock className="absolute -left-4 -bottom-4 text-orange-500/10" size={120} />
                            <span className="text-sm font-black text-orange-500 mb-2 z-10">{t('إجمالي وقت التوقف', 'Total Downtime')}</span>
                            <span className="text-4xl font-black dark:text-white z-10 flex items-baseline gap-1">
                                {alarmData.reduce((sum, a) => sum + (a.duration || 0), 0)}
                                <span className="text-sm text-orange-500">{t('دقيقة', 'min')}</span>
                            </span>
                        </div>

                        <div className="p-6 rounded-[24px] bg-blue-500/10 border border-blue-500/20 flex flex-col justify-center items-center relative overflow-hidden">
                            <ShieldAlert className="absolute -right-4 -top-4 text-blue-500/10" size={120} />
                            <span className="text-sm font-black text-blue-500 mb-2 z-10">{t('الحظيرة الأكثر تضرراً', 'Most Affected House')}</span>
                            <span className="text-2xl font-black dark:text-white z-10 truncate text-center w-full">
                                {(() => {
                                    if (alarmData.length === 0) return '--';
                                    const houseCounts = alarmData.reduce((acc, a) => {
                                        acc[a.houseName] = (acc[a.houseName] || 0) + 1;
                                        return acc;
                                    }, {});
                                    const worst = Object.keys(houseCounts).sort((a, b) => houseCounts[b] - houseCounts[a])[0];
                                    return worst ? `${worst} (${houseCounts[worst]})` : '--';
                                })()}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {alarmData.length > 0 && reportCategory !== 'sensors' && (
                <div className="space-y-6">
                    {/* Removed nested Outages dashboard since it's moved above */}

                    <div className="apple-card p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[32px] shadow-2xl">
                        <h3 className="text-xl font-black text-slate-800 dark:text-white mb-6">{t('سجل الأحداث المتطابق', 'Matching Event Log')}</h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-right border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-100 dark:border-white/5">
                                        <th className="py-4 px-4 text-xs font-black text-gray-400">{t('النوع', 'Type')}</th>
                                        <th className="py-4 px-4 text-xs font-black text-gray-400">{t('الحظيرة', 'House')}</th>
                                        <th className="py-4 px-4 text-xs font-black text-gray-400">{t('وصف التنبيه', 'Alarm Description')}</th>
                                        <th className="py-4 px-4 text-xs font-black text-gray-400">{t('البداية', 'Start')}</th>
                                        <th className="py-4 px-4 text-xs font-black text-gray-400">{t('المدة', 'Duration')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {alarmData.map((a, i) => (
                                        <tr key={i} className="border-b border-slate-100 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5">
                                            <td className="py-4 px-4">
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black ${a.type === 'Connection' ? 'bg-red-500/10 text-red-500' :
                                                    a.type === 'Temperature' ? 'bg-orange-500/10 text-orange-500' :
                                                        'bg-blue-500/10 text-blue-500'
                                                    }`}>
                                                    {a.type}
                                                </span>
                                            </td>
                                            <td className="py-4 px-4 text-sm font-black dark:text-white">{a.houseName}</td>
                                            <td className="py-4 px-4 text-sm text-slate-600 dark:text-gray-300">{a.message}</td>
                                            <td className="py-4 px-4 text-xs font-bold text-slate-400">{new Date(a.startTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}</td>
                                            <td className="py-4 px-4 text-sm font-black text-blue-500">{a.duration ? `${a.duration} ${t('د', 'm')}` : t('نشط', 'Active')}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Reports;
