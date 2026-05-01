import React, { useState, useEffect } from 'react';
import {
    TrendingUp, TrendingDown, Wheat, Droplets, Scale, AlertTriangle,
    ChevronDown, BarChart3, Zap, Award, ArrowUpRight, ArrowDownRight, Thermometer, Flame, History
} from 'lucide-react';
import {
    BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, Legend, ReferenceLine, ScatterChart, Scatter, ZAxis
} from 'recharts';
import api from '../utils/api';
import { useApp } from '../contexts/AppContext';
import AnalyticsExport from '../components/AnalyticsExport';

// Ross 308 Standard Table: [day] => { targetFeed (g/bird), targetWeight (g), targetWater (ml/bird) }
const ROSS308 = {
    1:  { feed: 12,  weight: 45,   water: 28 },
    3:  { feed: 25,  weight: 90,   water: 55 },
    5:  { feed: 40,  weight: 160,  water: 90 },
    7:  { feed: 55,  weight: 250,  water: 120 },
    10: { feed: 80,  weight: 400,  water: 170 },
    14: { feed: 110, weight: 600,  water: 240 },
    17: { feed: 135, weight: 820,  water: 300 },
    21: { feed: 155, weight: 1050, water: 345 },
    24: { feed: 170, weight: 1280, water: 385 },
    28: { feed: 183, weight: 1550, water: 420 },
    32: { feed: 193, weight: 1840, water: 455 },
    35: { feed: 197, weight: 2100, water: 480 },
    38: { feed: 200, weight: 2360, water: 510 },
    42: { feed: 200, weight: 2700, water: 530 },
};

// Get nearest Ross 308 standard for a given day
const getRossStandard = (day) => {
    const days = Object.keys(ROSS308).map(Number).sort((a, b) => a - b);
    let nearest = days[0];
    for (const d of days) {
        if (d <= day) nearest = d;
        else break;
    }
    return ROSS308[nearest];
};

const Analytics = () => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const [farms, setFarms] = useState([]);
    const [selectedFarmId, setSelectedFarmId] = useState('');
    const [farmData, setFarmData] = useState(null);
    const [historyData, setHistoryData] = useState([]);
    const [benchmarkHistory, setBenchmarkHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        api.get('/api/farms').then(res => {
            setFarms(res.data || []);
            if (res.data?.length > 0) setSelectedFarmId(res.data[0]._id || res.data[0].id);
        }).catch(() => setError(t('فشل تحميل المزارع', 'Failed to load farms')));
    }, []);

    useEffect(() => {
        if (!selectedFarmId) return;
        setLoading(true);
        setError(null);

        const start = new Date();
        start.setDate(start.getDate() - 30);
        const end = new Date();

        const benchStart = new Date();
        benchStart.setDate(benchStart.getDate() - 90);

        Promise.all([
            api.get('/api/farms'),
            api.get('/api/history', {
                params: {
                    farmId: selectedFarmId,
                    startDate: start.toISOString(),
                    endDate: end.toISOString(),
                }
            }),
            api.get('/api/history', {
                params: {
                    farmId: selectedFarmId,
                    startDate: benchStart.toISOString(),
                    endDate: end.toISOString(),
                    limit: 2000
                }
            })
        ]).then(([farmsRes, histRes, benchRes]) => {
            const farm = (farmsRes.data || []).find(f => (f._id || f.id) === selectedFarmId);
            setFarmData(farm || null);
            setHistoryData(histRes.data?.data || histRes.data || []);
            setBenchmarkHistory(benchRes.data?.data || benchRes.data || []);
        }).catch(() => {
            setError(t('فشل تحميل البيانات', 'Failed to load data'));
        }).finally(() => setLoading(false));
    }, [selectedFarmId]);

    const computeAnalytics = () => {
        if (!farmData || !farmData.houses) return [];

        return farmData.houses.map(house => {
            const day = house.dayNumber || 1;
            const standard = getRossStandard(day);
            const birds = house.birdsCount || 10000;

            const rawFeed = house.feedConsumption || 0;
            const rawWater = house.waterConsumption || 0;

            const actualFeedPerBird = (rawFeed * 1000) / birds;
            const actualWaterPerBird = (rawWater * 1000) / birds;

            const feedDev = standard.feed > 0 ? ((actualFeedPerBird - standard.feed) / standard.feed) * 100 : 0;
            const waterDev = standard.water > 0 ? ((actualWaterPerBird - standard.water) / standard.water) * 100 : 0;

            const fcr = standard.weight > 0 ? ((actualFeedPerBird * day) / standard.weight).toFixed(2) : '--';

            return {
                houseName: house.name,
                day,
                actualFeed: actualFeedPerBird.toFixed(1),
                stdFeed: standard.feed,
                feedDeviation: Math.round(feedDev),
                actualWater: actualWaterPerBird.toFixed(1),
                stdWater: standard.water,
                waterDeviation: Math.round(waterDev),
                fcr,
                birds,
                feedStatus: Math.abs(feedDev) > 20 ? 'critical' : Math.abs(feedDev) > 10 ? 'warning' : 'normal'
            };
        });
    };

    const buildChartData = () => {
        if (!historyData.length) return [];
        
        const grouped = historyData.reduce((acc, curr) => {
            const date = new Date(curr.timestamp).toLocaleDateString();
            if (!acc[date]) acc[date] = { date, feed: 0, water: 0, count: 0 };
            acc[date].feed += curr.consumption?.feed || curr.feedConsumption || 0;
            acc[date].water += curr.consumption?.water || curr.waterConsumption || 0;
            acc[date].count++;
            return acc;
        }, {});

        return Object.values(grouped).sort((a,b) => new Date(a.date) - new Date(b.date)).slice(-14);
    };

    const buildThermalImpactData = () => {
        if (!historyData.length) return { chartData: [], insights: [] };

        const ranges = {
            'Cold (<18°)': { temp: 15, feed: [], water: [], count: 0 },
            'Ideal (18-24°)': { temp: 21, feed: [], water: [], count: 0 },
            'Warm (25-29°)': { temp: 27, feed: [], water: [], count: 0 },
            'Heat Stress (>30°)': { temp: 32, feed: [], water: [], count: 0 }
        };

        historyData.forEach(h => {
            const t = h.temp || 0;
            const f = h.consumption?.feed || h.feedConsumption || 0;
            const w = h.consumption?.water || h.waterConsumption || 0;

            let key = '';
            if (t < 18) key = 'Cold (<18°)';
            else if (t <= 24) key = 'Ideal (18-24°)';
            else if (t <= 29) key = 'Warm (25-29°)';
            else key = 'Heat Stress (>30°)';

            ranges[key].feed.push(f);
            ranges[key].water.push(w);
            ranges[key].count++;
        });

        const chartData = Object.entries(ranges).map(([name, data]) => ({
            name,
            feed: data.feed.length ? (data.feed.reduce((a,b)=>a+b,0) / data.feed.length).toFixed(1) : 0,
            water: data.water.length ? (data.water.reduce((a,b)=>a+b,0) / data.water.length).toFixed(1) : 0,
        }));

        const insights = [];
        const heatData = ranges['Heat Stress (>30°)'];
        const idealData = ranges['Ideal (18-24°)'];

        if (heatData.count > 0 && idealData.count > 0) {
            const heatFeed = heatData.feed.reduce((a,b)=>a+b,0) / heatData.count;
            const idealFeed = idealData.feed.reduce((a,b)=>a+b,0) / idealData.count;
            if (heatFeed < idealFeed * 0.9) {
                const drop = Math.round((1 - heatFeed/idealFeed) * 100);
                insights.push(t(
                    `عند تجاوز الحرارة 30 درجة، ينخفض استهلاك العلف بنسبة ${drop}% تقريباً.`,
                    `When temp exceeds 30°, feed intake drops by approx ${drop}%.`
                ));
            }
        }

        return { chartData, insights };
    };

    const computeBenchmarking = () => {
        if (!benchmarkHistory.length || !farmData) return null;

        const cycles = [];
        let currentCycle = [];
        
        const sorted = [...benchmarkHistory].sort((a,b) => new Date(a.timestamp) - new Date(b.timestamp));
        
        let lastDate = null;
        sorted.forEach(rec => {
            const date = new Date(rec.timestamp);
            if (lastDate && (date - lastDate > 10 * 24 * 60 * 60 * 1000)) {
                if (currentCycle.length > 5) cycles.push(currentCycle);
                currentCycle = [];
            }
            currentCycle.push(rec);
            lastDate = date;
        });
        if (currentCycle.length > 5) cycles.push(currentCycle);

        const cycleStats = cycles.map((c, idx) => {
            const avgFeed = c.reduce((s, r) => s + (r.consumption?.feed || r.feedConsumption || 0), 0) / c.length;
            const avgWater = c.reduce((s, r) => s + (r.consumption?.water || r.waterConsumption || 0), 0) / c.length;
            const maxDay = Math.max(...c.map(r => r.dayNumber || 1));
            const estimatedFCR = (avgFeed * maxDay / 2000).toFixed(2);
            return {
                name: idx === cycles.length - 1 ? t('الدورة الحالية', 'Current Cycle') : `${t('دورة سابقة', 'Prev Cycle')} ${cycles.length - idx - 1}`,
                fcr: estimatedFCR,
                feed: avgFeed.toFixed(1),
                water: avgWater.toFixed(1),
                isCurrent: idx === cycles.length - 1
            };
        });

        return cycleStats.slice(-3);
    };

    const houseAnalytics = computeAnalytics();
    const chartData = buildChartData();
    const { chartData: thermalChartData, insights: thermalInsights } = buildThermalImpactData();
    const benchmarkingData = computeBenchmarking();

    const totalBirds = houseAnalytics.reduce((s, h) => s + (h.birds || 0), 0);
    const criticalHouses = houseAnalytics.filter(h => 
        h.feedStatus === 'critical' || 
        (parseFloat(h.fcr) > 2.2 && h.fcr !== '--')
    );
    const avgFCR = houseAnalytics.length 
        ? (houseAnalytics.reduce((s, h) => s + (parseFloat(h.fcr) || 0), 0) / houseAnalytics.length).toFixed(2)
        : '--';

    const statusColor = {
        critical: 'bg-red-500/10 text-red-500 border-red-500/20',
        warning: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
        normal: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
        nodata: 'bg-gray-500/10 text-gray-400 border-gray-500/20'
    };

    const deviationCell = (deviation, status) => {
        const activeStatus = status || (Math.abs(deviation) > 20 ? 'critical' : Math.abs(deviation) > 10 ? 'warning' : 'normal');

        return (
            <span className={`text-xs font-black px-2 py-1 rounded-lg border ${statusColor[activeStatus]}`} dir="ltr">
                {deviation > 0 ? <ArrowUpRight size={14} className="inline text-red-400" /> : <ArrowDownRight size={14} className="inline text-blue-400" />}
                {' '}{deviation > 0 ? '+' : ''}{deviation}%
            </span>
        );
    };


    return (
        <div className="space-y-6 p-1" dir="rtl">
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-2xl font-black dark:text-white flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
                            <BarChart3 size={20} className="text-white" />
                        </div>
                        {t('تحليل كفاءة الإنتاج', 'Production Efficiency Analytics')}
                    </h1>
                </div>

                <div className="relative">
                    <select
                        value={selectedFarmId}
                        onChange={e => setSelectedFarmId(e.target.value)}
                        className="appearance-none bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl px-4 py-3 pr-10 text-sm font-black dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer min-w-[180px]"
                    >
                        {farms.map(f => (
                            <option key={f._id || f.id} value={f._id || f.id}>{f.name}</option>
                        ))}
                    </select>
                    <ChevronDown size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>

                {!loading && farmData && (
                    <AnalyticsExport
                        houseAnalytics={houseAnalytics}
                        thermalChartData={thermalChartData}
                        thermalInsights={thermalInsights}
                        farmName={farmData.name}
                        avgFCR={avgFCR}
                        totalBirds={totalBirds}
                        avgAge={houseAnalytics.length ? Math.round(houseAnalytics.reduce((s, h) => s + h.day, 0) / houseAnalytics.length) : 0}
                    />
                )}
            </div>

            {loading && <div className="flex justify-center py-24"><div className="w-12 h-12 rounded-full border-4 border-amber-500/30 border-t-amber-500 animate-spin" /></div>}

            {error && <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 font-black text-center">{error}</div>}

            {!loading && !error && farmData && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {[
                            { label: t('إجمالي الطيور', 'Total Birds'), value: totalBirds.toLocaleString(), unit: t('طائر', 'birds'), icon: Award, color: 'from-blue-500 to-blue-600' },
                            { label: t('متوسط FCR', 'Avg FCR'), value: avgFCR, unit: t('معامل', 'ratio'), icon: TrendingUp, color: 'from-emerald-500 to-emerald-600' },
                            { label: t('حظائر الخطر', 'Critical Houses'), value: criticalHouses.length, unit: t('حظيرة', 'houses'), icon: AlertTriangle, color: 'from-red-500 to-red-600' },
                            { label: t('عمر القطيع', 'Avg Flock Age'), value: houseAnalytics.length ? Math.round(houseAnalytics.reduce((s, h) => s + h.day, 0) / houseAnalytics.length) : '--', unit: t('يوم', 'day'), icon: History, color: 'from-violet-500 to-violet-600' },
                        ].map((kpi, i) => (
                            <div key={i} className="p-5 rounded-[24px] bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xl">
                                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${kpi.color} flex items-center justify-center mb-3`}>
                                    <kpi.icon size={18} className="text-white" />
                                </div>
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{kpi.label}</p>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-2xl font-black dark:text-white">{kpi.value}</span>
                                    <span className="text-xs text-gray-400">{kpi.unit}</span>
                                </div>
                            </div>
                        ))}
                    </div>

                    {criticalHouses.length > 0 && (
                        <div className="p-5 rounded-[24px] bg-red-500/10 border border-red-500/20 animate-in fade-in duration-500">
                            <h4 className="text-red-500 font-black text-xs uppercase flex items-center gap-2 mb-3">
                                <AlertTriangle size={14} />
                                {t('حظائر تتطلب تدخل فوري', 'Houses Requiring Immediate Attention')}
                            </h4>
                            <div className="flex flex-wrap gap-3">
                                {criticalHouses.map((h, i) => (
                                    <div key={i} className="px-4 py-2 bg-white dark:bg-white/5 rounded-xl border border-red-500/20 shadow-sm flex items-center gap-4">
                                        <span className="font-black dark:text-white text-sm">{h.houseName}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] text-gray-400 font-bold">FCR:</span>
                                            <span className="text-sm font-black text-red-500">{h.fcr}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="apple-card p-6 rounded-[28px] bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xl">
                            <h3 className="font-black dark:text-white mb-6 flex items-center gap-2">
                                <TrendingUp size={18} className="text-blue-500" />
                                {t('منحنى استهلاك العلف والماء (14 يوم)', 'Feed & Water Intake Trend (14 Days)')}
                            </h3>
                            <div className="h-[300px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888820" />
                                        <XAxis dataKey="date" hide />
                                        <YAxis yAxisId="left" hide />
                                        <YAxis yAxisId="right" orientation="right" hide />
                                        <Tooltip contentStyle={{ borderRadius: '15px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', fontWeight: 'bold' }} />
                                        <Bar yAxisId="left" dataKey="feed" fill="#3b82f6" radius={[4, 4, 0, 0]} name={t('علف (كغم)', 'Feed (kg)')} />
                                        <Bar yAxisId="right" dataKey="water" fill="#10b981" radius={[4, 4, 0, 0]} name={t('ماء (لتر)', 'Water (L)')} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="apple-card p-6 rounded-[28px] bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xl overflow-hidden relative">
                            <div className="absolute top-0 right-0 p-8 opacity-5"><Thermometer size={120} /></div>
                            <h3 className="font-black dark:text-white mb-1 flex items-center gap-2">
                                <Flame size={18} className="text-orange-500" />
                                {t('تحليل بصمة الحرارة على الإنتاج', 'Thermal Impact Analysis')}
                            </h3>
                            <p className="text-xs text-gray-400 mb-6">{t('العلاقة بين نطاق الحرارة ومعدلات استهلاك العلف', 'Correlation between temperature ranges and feed intake rates')}</p>
                            
                            <div className="h-[200px] w-full mb-6">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888810" />
                                        <XAxis type="category" dataKey="name" hide />
                                        <YAxis type="number" dataKey="feed" name="feed" hide />
                                        <ZAxis type="number" range={[100, 1000]} />
                                        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                                        <Scatter name="Feed Intake" data={thermalChartData} fill="#f97316" />
                                    </ScatterChart>
                                </ResponsiveContainer>
                            </div>

                            <div className="space-y-3 relative z-10">
                                {thermalInsights.map((insight, idx) => (
                                    <div key={idx} className="p-4 rounded-2xl bg-orange-500/5 border border-orange-500/10 flex items-center gap-4 text-xs font-bold dark:text-white">
                                        <Zap size={16} className="text-orange-500 shrink-0" />
                                        {insight}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {benchmarkingData && benchmarkingData.length > 1 && (
                        <div className="apple-card p-6 rounded-[28px] bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xl">
                            <h3 className="font-black dark:text-white mb-1 flex items-center gap-2">
                                <History size={14} />
                                {t('مقارنة الدورات الإنتاجية', 'Cycle Benchmarking')}
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                                {benchmarkingData.map((cycle, i) => (
                                    <div key={i} className={`p-5 rounded-2xl border ${cycle.isCurrent ? 'bg-blue-500/5 border-blue-500/30 ring-1 ring-blue-500/20' : 'bg-slate-50 dark:bg-white/3 border-transparent'}`}>
                                        <div className="flex justify-between items-start mb-4">
                                            <span className={`text-[10px] font-black uppercase tracking-widest ${cycle.isCurrent ? 'text-blue-500' : 'text-gray-400'}`}>{cycle.name}</span>
                                            {cycle.isCurrent && <span className="px-2 py-0.5 rounded-full bg-blue-500 text-[8px] font-black text-white uppercase">{t('نشط', 'Active')}</span>}
                                        </div>
                                        <div className="space-y-4">
                                            <div>
                                                <p className="text-xs text-gray-400 font-bold mb-1">FCR</p>
                                                <div className="flex items-baseline gap-2">
                                                    <span className={`text-2xl font-black ${cycle.isCurrent ? 'dark:text-white' : 'text-gray-500'}`}>{cycle.fcr}</span>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 pt-4 border-t border-slate-200 dark:border-white/5">
                                                <div>
                                                    <p className="text-[9px] text-gray-400 font-black uppercase">{t('علف (جم)', 'Feed (g)')}</p>
                                                    <p className="text-sm font-black dark:text-white">{cycle.feed}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[9px] text-gray-400 font-black uppercase">{t('ماء (مل)', 'Water (ml)')}</p>
                                                    <p className="text-sm font-black dark:text-white">{cycle.water}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Per-House FCR Table */}
                    <div className="apple-card p-6 rounded-[28px] bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xl">
                        <h3 className="font-black dark:text-white mb-1">{t('تفاصيل كفاءة الإنتاج لكل حظيرة', 'Per-House Production Efficiency')}</h3>
                        <p className="text-xs text-gray-400 mb-5">{t('مقارنة الاستهلاك الفعلي مع معيار روس 308', 'Actual consumption vs Ross 308 Standard')}</p>
                        <div className="overflow-x-auto">
                            <table className="w-full text-right border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-100 dark:border-white/5">
                                        {[
                                            t('الحظيرة', 'House'),
                                            t('العمر', 'Age'),
                                            t('علف فعلي', 'Actual Feed'),
                                            t('علف معياري', 'Std Feed'),
                                            t('انحراف العلف', 'Feed Dev'),
                                            t('ماء فعلي', 'Actual Water'),
                                            t('ماء معياري', 'Std Water'),
                                            t('انحراف الماء', 'Water Dev'),
                                            t('FCR تقديري', 'Est. FCR'),
                                            t('الحالة', 'Status'),
                                        ].map((h, i) => (
                                            <th key={i} className="py-3 px-3 text-[10px] font-black text-gray-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {houseAnalytics.map((h, i) => {
                                        const overallStatus = h.feedStatus === 'critical' || h.waterStatus === 'critical'
                                            ? 'critical' : h.feedStatus === 'warning' || h.waterStatus === 'warning'
                                            ? 'warning' : (h.hasData ? 'normal' : 'nodata');
                                        return (
                                            <tr key={i} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/3 transition-colors">
                                                <td className="py-4 px-3 font-black dark:text-white text-sm whitespace-nowrap">{h.houseName}</td>
                                                <td className="py-4 px-3 text-sm font-bold text-gray-500 whitespace-nowrap">{t(`يوم ${h.day}`, `Day ${h.day}`)}</td>
                                                <td className="py-4 px-3 text-sm font-black dark:text-white" dir="ltr">{h.actualFeed} g</td>
                                                <td className="py-4 px-3 text-sm text-gray-400" dir="ltr">{h.stdFeed} g</td>
                                                <td className="py-4 px-3">
                                                    {deviationCell(h.feedDeviation, h.feedStatus)}
                                                </td>
                                                <td className="py-4 px-3 text-sm font-black dark:text-white" dir="ltr">{h.actualWater} ml</td>
                                                <td className="py-4 px-3 text-sm text-gray-400" dir="ltr">{h.stdWater} ml</td>
                                                <td className="py-4 px-3">
                                                    {deviationCell(h.waterDeviation, h.waterStatus)}
                                                </td>
                                                <td className="py-4 px-3 text-sm font-black dark:text-white" dir="ltr">
                                                    <span className={parseFloat(h.fcr) <= 1.8 ? 'text-emerald-500' : parseFloat(h.fcr) <= 2.0 ? 'text-orange-500' : 'text-red-500'}>
                                                        {h.fcr}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-3">
                                                    <span className={`text-[10px] font-black px-2 py-1 rounded-full border ${statusColor[overallStatus]}`}>
                                                        {overallStatus === 'critical' ? t('خطر', 'Critical') :
                                                            overallStatus === 'warning' ? t('تحذير', 'Warning') :
                                                            overallStatus === 'nodata' ? t('لا حساس', 'No Sensor') :
                                                                t('طبيعي', 'Normal')}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            {houseAnalytics.length === 0 && (
                                <div className="text-center py-12 text-gray-400 font-black">
                                    {t('لا توجد بيانات حظائر لهذه المزرعة', 'No house data available for this farm')}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Ross 308 Reference Table */}
                    <div className="apple-card p-6 rounded-[28px] bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xl">
                        <h3 className="font-black dark:text-white mb-1 flex items-center gap-2">
                            <Wheat size={18} className="text-amber-500" />
                            {t('جدول معايير روس 308 المرجعي', 'Ross 308 Reference Standard')}
                        </h3>
                        <p className="text-xs text-gray-400 mb-5">{t('القيم المعيارية للعلف والماء والوزن المتوقع', 'Standard values for feed, water, and expected weight')}</p>
                        <div className="overflow-x-auto">
                            <table className="w-full text-center border-collapse">
                                <thead>
                                    <tr className="bg-amber-500/10">
                                        {[t('اليوم','Day'), t('علف (جم/طائر)','Feed (g/bird)'), t('وزن متوقع (جم)','Exp. Weight (g)'), t('ماء (مل/طائر)','Water (ml/bird)')].map((h,i) => (
                                            <th key={i} className="py-2 px-4 text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {Object.entries(ROSS308).map(([day, vals]) => (
                                        <tr key={day} className="border-b border-slate-50 dark:border-white/5 hover:bg-amber-500/5 transition-colors">
                                            <td className="py-2 px-4 text-sm font-black dark:text-white">{day}</td>
                                            <td className="py-2 px-4 text-sm text-gray-500 dark:text-gray-400" dir="ltr">{vals.feed}</td>
                                            <td className="py-2 px-4 text-sm font-bold text-emerald-500" dir="ltr">{vals.weight.toLocaleString()}</td>
                                            <td className="py-2 px-4 text-sm text-gray-500 dark:text-gray-400" dir="ltr">{vals.water}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default Analytics;
