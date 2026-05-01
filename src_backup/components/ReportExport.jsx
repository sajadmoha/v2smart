import React, { useState } from 'react';
import { FileText, Share2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

const ReportExport = ({
    data,
    reportCategory,
    farmName = "المزرعة الافتراضية",
    houseName = "المشروع",
    startDate,
    endDate,
    startTime,
    endTime,
    selectedDataTypes,
    availableDataTypes
}) => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const [isGenerating, setIsGenerating] = useState(false);
    const corporateBlue = '#1c4a93';

    const generatePDF = async () => {
        if (!data || data.length === 0) {
            alert(t("لا توجد بيانات لتصديرها.", "No data to export."));
            return;
        }

        setIsGenerating(true);

        try {
            // Chart capture logic removed as per user request

            // Calculate sensor stats only if sensors report
            let stats = [];
            if (reportCategory === 'sensors') {
                stats = selectedDataTypes?.map(typeId => {
                    const dataType = availableDataTypes?.find(t => t.id === typeId);
                    if (!dataType) return null;

                    const values = data.map(d => {
                        if (typeId === 'waterConsumption' || typeId === 'feedConsumption') {
                            return d.consumption?.[typeId.replace('Consumption', '')];
                        }
                        return d[typeId];
                    }).filter(v => typeof v === 'number' && v > 0);

                    return {
                        label: dataType?.label,
                        unit: dataType?.unit,
                        avg: values.length > 0 ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : '0',
                        max: values.length > 0 ? Math.max(...values).toFixed(1) : '0',
                        min: values.length > 0 ? Math.min(...values).toFixed(1) : '0',
                    };
                }).filter(Boolean) || [];
            }

            const getReportTitle = () => {
                switch (reportCategory) {
                    case 'alarms': return t('تقرير سجل التنبيهات والأحداث', 'Alarms & Events History Report');
                    case 'outages': return t('تقرير انقطاع الاتصال (فصلات المزارع)', 'Connection Outage Report');
                    case 'cases': return t('تقرير الحالات التشغيلية الحرجة (>20 د)', 'Critical Operational Cases (>20 min) Report');
                    default: return t('تقرير الأداء التشغيلي التفصيلي', 'Detailed Operational Performance Report');
                }
            }

            const printWindow = window.open('', '_blank');
            if (!printWindow) {
                alert(t("يرجى السماح بالنوافذ المنبثقة (Pop-ups) لمشاهدة التقرير.", "Please allow pop-ups to view the report."));
                return;
            }

            printWindow.document.write(`
                <html>
                    <head>
                        <title>تقرير المتابعة - ${farmName}</title>
                        <style>
                            @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap');

                            @page { size: portrait; margin: 0; }
                            @media print {
                                body { margin: 15mm; }
                                .no-print { display: none !important; }
                                table { page-break-inside: auto; }
                                tr { page-break-inside: avoid; page-break-after: auto; }
                            }

                            body { font-family: 'Cairo', sans-serif; padding: 20px; color: #1e293b; direction: ${language === 'ar' ? 'rtl' : 'ltr'}; background: #fff; margin: 0; word-wrap: break-word; }

                            .header-container { display: flex; align-items: center; justify-content: space-between; border-bottom: 6px solid ${corporateBlue}; padding-bottom: 15px; margin-bottom: 25px; }
                            .logo-area { display: flex; align-items: center; gap: 15px; flex-direction: ${language === 'ar' ? 'row' : 'row-reverse'}; }
                            .logo-img { height: 80px; width: auto; object-fit: contain; }
                            .company-info { text-align: ${language === 'ar' ? 'right' : 'left'}; }
                            .company-name { font-size: 26px; font-weight: 900; color: ${corporateBlue}; margin: 0; line-height: 1.1; }
                            .dept-name { font-size: 16px; font-weight: 700; color: #64748b; margin-top: 5px; }

                            .report-title { text-align: center; margin-bottom: 25px; }
                            .report-title h1 { font-size: 22px; font-weight: 900; color: #0f172a; margin: 0; border-bottom: 4px solid ${corporateBlue}; display: inline-block; padding-bottom: 8px; }

                            .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 25px; background: #f8fafc; border-radius: 15px; border: 1px solid #e2e8f0; padding: 15px; }
                            .meta-item { display: flex; flex-direction: column; gap: 4px; border-left: 1px solid #e2e8f0; padding-left: 10px; }
                            .meta-item:last-child { border-left: none; }
                            .meta-label { font-size: 10px; font-weight: 900; color: #64748b; text-transform: uppercase; }
                            .meta-val { font-size: 12px; font-weight: 900; color: #0f172a; }

                            .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 25px; width: 100%; }
                            .stat-card { background: #fff; padding: 12px; border-radius: 12px; border: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; page-break-inside: avoid; }
                            .stat-content { display: flex; flex-direction: column; }
                            .stat-label { font-size: 11px; font-weight: 900; color: #64748b; margin-bottom: 2px; }
                            .stat-avg { font-size: 22px; font-weight: 900; color: ${corporateBlue}; line-height: 1; }
                            .stat-avg span { font-size: 12px; font-weight: 700; margin-right: 5px; color: #475569; }

                            .stat-details { display: flex; flex-direction: column; gap: 2px; border-right: 2px solid #f1f5f9; padding-right: 12px; min-width: 90px; }
                            .detail-row { display: flex; justify-content: space-between; font-size: 10px; font-weight: 700; }
                            .val-max { color: #059669; }
                            .val-min { color: #2563eb; }

                            .content-box { border-radius: 15px; padding: 20px; border: 1px solid #e2e8f0; margin-top: 10px; page-break-inside: avoid; }

                            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                            th { background: #f1f5f9; padding: 12px; text-align: right; font-size: 11px; font-weight: 900; color: #475569; border-bottom: 2px solid #e2e8f0; }
                            td { padding: 10px; border-bottom: 1px solid #f1f5f9; font-size: 11px; font-weight: 700; color: #1e293b; }
                            .type-tag { padding: 4px 10px; border-radius: 12px; font-size: 9px; font-weight: 900; background: #e2e8f0; }

                            .footer { text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 15px; margin-top: 30px; font-weight: 700; }
                        </style>
                    </head>
                    <body>
                        <div class="header-container">
                            <div class="logo-area">
                                <img src="/finellogo.png" class="logo-img">
                                <div class="company-info">
                                    <h2 class="company-name">${t('شركة الاتحاد للصناعات الغذائية', 'Etihad Food Industries Co.')}</h2>
                                    <p class="dept-name">${t('قسم المتابعة الالكترونية', 'Electronic Monitoring Dept.')}</p>
                                </div>
                            </div>
                            <div style="text-align: left; font-size: 11px; color: #475569; font-weight: 700;">
                                Monitoring Smart System<br>نظام المتابعة الذكي
                            </div>
                        </div>

                        <div class="report-title"><h1>${getReportTitle()}</h1></div>

                         <div class="meta-grid">
                            <div class="meta-item"><span class="meta-label">${t('المشروع', 'Project')}</span><span class="meta-val">${farmName}</span></div>
                            <div class="meta-item"><span class="meta-label">${t('الحظيرة', 'House')}</span><span class="meta-val">${houseName}</span></div>
                            <div class="meta-item"><span class="meta-label">${t('عدد السجلات', 'Records Count')}</span><span class="meta-val">${data.length} ${t('سجل', 'records')}</span></div>
                            <div class="meta-item"><span class="meta-label">${t('الفترة من', 'From')}</span><span class="meta-val">${startDate} ${startTime}</span></div>
                            <div class="meta-item"><span class="meta-label">${t('الفترة إلى', 'To')}</span><span class="meta-val">${endDate} ${endTime}</span></div>
                            <div class="meta-item"><span class="meta-label">${t('تاريخ الاستخراج', 'Export Date')}</span><span class="meta-val">${new Date().toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}</span></div>
                        </div>

                        ${reportCategory === 'sensors' ? `
                            <div class="stats-grid">
                                ${stats.map(s => `
                                    <div class="stat-card">
                                        <div class="stat-content">
                                            <div class="stat-label">${s.label}</div>
                                            <div class="stat-avg">${s.avg}<span>${s.unit}</span></div>
                                        </div>
                                        <div class="stat-details">
                                            <div class="detail-row"><span>${t('أعلى', 'Max')}</span> <span class="val-max">${s.max}</span></div>
                                            <div class="detail-row"><span>${t('أدنى', 'Min')}</span> <span class="val-min">${s.min}</span></div>
                                            <div class="detail-row"><span>${t('التباين', 'Diff')}</span> <span>${(s.max - s.min).toFixed(1)}</span></div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                            <div class="content-box">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>${t('التوقيت', 'Timestamp')}</th>
                                            ${selectedDataTypes.map(typeId => `<th>${availableDataTypes.find(t => t.id === typeId)?.label}</th>`).join('')}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${data.slice(0, 1000).map(d => `
                                            <tr>
                                                <td style="font-size: 9px;">${new Date(d.timestamp).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}</td>
                                                ${selectedDataTypes.map(typeId => {
                const val = (typeId === 'waterConsumption' || typeId === 'feedConsumption')
                    ? d.consumption?.[typeId.replace('Consumption', '')]
                    : d[typeId];
                return `<td>${(val || 0).toFixed(1)}</td>`;
            }).join('')}
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>
                        ` : `
                            <div class="content-box">
                                <table>
                                    <thead>
                                 <table>
                                    <thead>
                                        <tr>
                                            <th>${t('النوع', 'Type')}</th>
                                            <th>${t('الحظيرة', 'House')}</th>
                                            <th>${t('الحدث / التنبيه', 'Event / Alarm')}</th>
                                            <th>${t('وقت البداية', 'Start Time')}</th>
                                            <th>${t('ساعة النهاية', 'End Time')}</th>
                                            <th>${t('المدة', 'Duration')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${data.map(a => `
                                            <tr>
                                                <td><span class="type-tag">${a.type}</span></td>
                                                <td>${a.houseName}</td>
                                                <td>${a.message}</td>
                                                <td>${new Date(a.startTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</td>
                                                <td>${a.endTime ? new Date(a.endTime).toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : t('نشط', 'Active')}</td>
                                                <td style="color:${corporateBlue}; font-weight: 900;">${a.duration ? a.duration + ' ' + t('دقيقة', 'min') : '-'}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>
                        `}

                        <div class="footer">
                            ${t(`صدر هذا التقرير آلياً عبر نظام صحارى لإدارة مزارع الدواجن الذكية - شركة الاتحاد للصناعات الغذائية © ${new Date().getFullYear()}`, `This report was automatically generated via Sahara Smart Poultry Farm Management System - Etihad Food Industries © ${new Date().getFullYear()}`)}
                        </div>

                        <div class="no-print" style="position: fixed; bottom: 30px; left: 50%; transform: translateX(-50%); z-index: 9999;">
                            <button onclick="window.print()" style="padding: 15px 50px; background: ${corporateBlue}; color: white; border: none; border-radius: 50px; font-weight: 900; font-size: 18px; cursor: pointer; box-shadow: 0 10px 25px rgba(0,0,0,0.3); font-family: 'Cairo';">${t('تأكيد وحفظ التقرير (PDF)', 'Confirm & Save Report (PDF)')}</button>
                        </div>

                        <script>
                            window.onload = () => {
                                setTimeout(() => { window.print(); }, 1500);
                            };
                        </script>
                    </body>
                </html>
            `);
            printWindow.document.close();

        } catch (err) {
            console.error("Print Error Details:", err);
            alert(t("خطأ تقني: فشل في معالجة التقرير", "Technical error: Failed to process report"));
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <button
            onClick={generatePDF}
            disabled={isGenerating || !data || !data.length}
            className={`h-16 px-8 rounded-2xl font-black text-xs flex items-center justify-center gap-3 transition-all min-w-[160px] ${isGenerating
                ? 'bg-slate-100 text-slate-400 cursor-wait'
                : 'bg-white/5 dark:bg-white/10 text-slate-700 dark:text-white border border-black/5 dark:border-white/10 hover:bg-white/20 active:scale-95'
                }`}
        >
            {isGenerating ? <Share2 size={18} className="animate-spin" /> : <FileText size={18} className="text-red-500" />}
            {isGenerating ? t('جاري التحضير...', 'Preparing...') : t('تصدير PDF', 'Export PDF')}
        </button>
    );
};

export default ReportExport;
