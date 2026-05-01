import React, { useState } from 'react';
import { FileBarChart, Share2, FileText } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

const AnalyticsExport = ({
    houseAnalytics,
    thermalChartData,
    thermalInsights,
    farmName,
    avgFCR,
    totalBirds,
    avgAge
}) => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;
    const [isGenerating, setIsGenerating] = useState(false);
    const corporateBlue = '#1c4a93';

    const generatePDF = async () => {
        setIsGenerating(true);

        try {
            const printWindow = window.open('', '_blank');
            if (!printWindow) {
                alert(t("يرجى السماح بالنوافذ المنبثقة (Pop-ups) لمشاهدة التقرير.", "Please allow pop-ups to view the report."));
                setIsGenerating(false);
                return;
            }

            const now = new Date().toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US');

            printWindow.document.write(`
                <html>
                    <head>
                        <title>${t('تقرير كفاءة الإنتاج', 'Production Efficiency Report')} - ${farmName}</title>
                        <style>
                            @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap');
                            @page { size: portrait; margin: 15mm; }
                            body { 
                                font-family: 'Cairo', sans-serif; 
                                padding: 0; 
                                color: #1e293b; 
                                direction: ${language === 'ar' ? 'rtl' : 'ltr'}; 
                                background: #fff; 
                                line-height: 1.6;
                            }
                            .header-container { 
                                display: flex; 
                                align-items: center; 
                                justify-content: space-between; 
                                border-bottom: 5px solid ${corporateBlue}; 
                                padding-bottom: 15px; 
                                margin-bottom: 30px; 
                            }
                            .company-info { text-align: ${language === 'ar' ? 'right' : 'left'}; }
                            .company-name { font-size: 24px; font-weight: 900; color: ${corporateBlue}; margin: 0; }
                            .dept-name { font-size: 14px; font-weight: 700; color: #64748b; margin: 2px 0 0 0; }
                            
                            .report-title { text-align: center; margin-bottom: 30px; }
                            .report-title h1 { 
                                font-size: 22px; 
                                font-weight: 900; 
                                color: #0f172a; 
                                margin: 0; 
                                padding: 10px 25px;
                                background: #f8fafc;
                                border-radius: 12px;
                                display: inline-block;
                            }

                            .kpi-grid { 
                                display: grid; 
                                grid-template-columns: repeat(4, 1fr); 
                                gap: 15px; 
                                margin-bottom: 30px; 
                            }
                            .kpi-card { 
                                background: #f8fafc; 
                                padding: 15px; 
                                border-radius: 15px; 
                                border: 1px solid #e2e8f0;
                                text-align: center;
                            }
                            .kpi-label { font-size: 10px; font-weight: 900; color: #64748b; text-transform: uppercase; margin-bottom: 5px; }
                            .kpi-val { font-size: 20px; font-weight: 900; color: ${corporateBlue}; }
                            .kpi-unit { font-size: 10px; color: #94a3b8; margin-right: 4px; }

                            .section-title { 
                                font-size: 16px; 
                                font-weight: 900; 
                                color: #0f172a; 
                                margin: 30px 0 15px 0; 
                                display: flex;
                                align-items: center;
                                gap: 10px;
                                border-right: 4px solid ${corporateBlue};
                                padding-right: 12px;
                            }

                            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                            th { background: #f1f5f9; padding: 12px; text-align: right; font-size: 11px; font-weight: 900; color: #475569; border-bottom: 2px solid #e2e8f0; }
                            td { padding: 10px; border-bottom: 1px solid #f1f5f9; font-size: 11px; font-weight: 700; }
                            
                            .status-tag { 
                                padding: 3px 8px; 
                                border-radius: 6px; 
                                font-size: 9px; 
                                font-weight: 900;
                            }
                            .critical { background: #fee2e2; color: #991b1b; }
                            .warning { background: #ffedd5; color: #9a3412; }
                            .normal { background: #dcfce7; color: #166534; }

                            .insight-box { 
                                background: #fff7ed; 
                                border: 1px solid #ffedd5; 
                                padding: 15px; 
                                border-radius: 12px; 
                                margin-bottom: 10px;
                                font-size: 11px;
                                font-weight: 700;
                                display: flex;
                                gap: 10px;
                            }

                            .footer { 
                                text-align: center; 
                                font-size: 10px; 
                                color: #94a3b8; 
                                border-top: 1px solid #f1f5f9; 
                                padding-top: 20px; 
                                margin-top: 50px; 
                                font-weight: 700; 
                            }
                            
                            .no-print { 
                                position: fixed; 
                                bottom: 30px; 
                                left: 50%; 
                                transform: translateX(-50%); 
                                z-index: 9999; 
                            }
                            .print-btn {
                                padding: 15px 40px; 
                                background: ${corporateBlue}; 
                                color: white; 
                                border: none; 
                                border-radius: 50px; 
                                font-weight: 900; 
                                font-size: 16px; 
                                cursor: pointer; 
                                box-shadow: 0 10px 25px rgba(0,0,0,0.2);
                                font-family: 'Cairo';
                            }
                        </style>
                    </head>
                    <body>
                        <div class="header-container">
                            <div class="company-info">
                                <h2 class="company-name">شركة الاتحاد للصناعات الغذائية</h2>
                                <p class="dept-name">قسم المتابعة الإلكترونية والإنتاج الذكي</p>
                            </div>
                            <div style="text-align: left;">
                                <div style="font-weight: 900; color: ${corporateBlue};">SAHARA SMART SYSTEM</div>
                                <div style="font-size: 10px; color: #94a3b8;">Intelligence & Automation</div>
                            </div>
                        </div>

                        <div class="report-title">
                            <h1>${t('تقرير كفاءة الإنتاج وتحليل FCR', 'Production Efficiency & FCR Report')}</h1>
                            <p style="font-size: 12px; color: #64748b; margin-top: 5px;">${t('المزرعة:', 'Farm:')} ${farmName} | ${t('تاريخ الاستخراج:', 'Exported:')} ${now}</p>
                        </div>

                        <div class="kpi-grid">
                            <div class="kpi-card">
                                <div class="kpi-label">${t('إجمالي الطيور', 'Total Birds')}</div>
                                <div class="kpi-val">${totalBirds.toLocaleString()}<span class="kpi-unit">${t('طائر', 'birds')}</span></div>
                            </div>
                            <div class="kpi-card">
                                <div class="kpi-label">${t('متوسط FCR', 'Avg FCR')}</div>
                                <div class="kpi-val">${avgFCR}</div>
                            </div>
                            <div class="kpi-card">
                                <div class="kpi-label">${t('عمر القطيع', 'Flock Age')}</div>
                                <div class="kpi-val">${avgAge}<span class="kpi-unit">${t('يوم', 'days')}</span></div>
                            </div>
                            <div class="kpi-card">
                                <div class="kpi-label">${t('الحالة العامة', 'General Status')}</div>
                                <div class="kpi-val" style="font-size: 14px;">${parseFloat(avgFCR) <= 1.8 ? t('ممتاز', 'Excellent') : t('مستقر', 'Stable')}</div>
                            </div>
                        </div>

                        <div class="section-title">📊 ${t('تفاصيل استهلاك الحظائر مقارنة بالمعيار العالمي (Ross 308)', 'House Consumption Details vs Ross 308')}</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>${t('الحظيرة', 'House')}</th>
                                    <th>${t('العمر', 'Age')}</th>
                                    <th>${t('علف فعلي', 'Actual Feed')}</th>
                                    <th>${t('المعيار', 'Standard')}</th>
                                    <th>${t('انحراف', 'Deviation')}</th>
                                    <th>${t('FCR', 'FCR')}</th>
                                    <th>${t('الحالة', 'Status')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${houseAnalytics.map(h => `
                                    <tr>
                                        <td>${h.houseName}</td>
                                        <td>${h.day}</td>
                                        <td>${h.actualFeed} g</td>
                                        <td>${h.stdFeed} g</td>
                                        <td style="color: ${h.feedDeviation > 0 ? '#b91c1c' : '#1d4ed8'}">${h.feedDeviation > 0 ? '+' : ''}${h.feedDeviation ?? '--'}%</td>
                                        <td style="font-weight: 900;">${h.fcr}</td>
                                        <td>
                                            <span class="status-tag ${h.feedStatus}">${h.feedStatus === 'critical' ? t('خطر', 'Critical') : h.feedStatus === 'warning' ? t('تحذير', 'Warning') : t('طبيعي', 'Normal')}</span>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>

                        ${thermalInsights.length > 0 ? `
                            <div class="section-title">🌡️ ${t('تحليل بصمة الحرارة على الإنتاج', 'Thermal Impact Analysis')}</div>
                            <div style="margin-bottom: 20px;">
                                ${thermalInsights.map(ins => `
                                    <div class="insight-box">
                                        <span>⚡</span>
                                        <span>${ins}</span>
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}

                        <div class="footer">
                            ${t(`صدر هذا التقرير آلياً عبر نظام صحارى - جميع الحقوق محفوظة لشركة الاتحاد للصناعات الغذائية © ${new Date().getFullYear()}`, `This report was automatically generated via Sahara System - Etihad Food Industries © ${new Date().getFullYear()}`)}
                        </div>

                        <div class="no-print">
                            <button class="print-btn" onclick="window.print()">${t('تأكيد الطباعة / حفظ PDF', 'Confirm Print / Save PDF')}</button>
                        </div>

                        <script>
                            window.onload = () => { setTimeout(() => { window.print(); }, 1000); };
                        </script>
                    </body>
                </html>
            `);
            printWindow.document.close();
        } catch (err) {
            console.error(err);
            alert("Error generating report");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <button
            onClick={generatePDF}
            disabled={isGenerating}
            className={`apple-card h-12 px-6 rounded-2xl font-black text-xs flex items-center justify-center gap-3 transition-all ${
                isGenerating ? 'opacity-50 cursor-wait' : 'bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 hover:bg-slate-50'
            }`}
        >
            {isGenerating ? <Share2 size={16} className="animate-spin text-blue-500" /> : <FileBarChart size={16} className="text-red-500" />}
            {isGenerating ? t('جاري التحضير...', 'Preparing...') : t('تصدير تقرير احترافي', 'Export Pro Report')}
        </button>
    );
};

export default AnalyticsExport;
