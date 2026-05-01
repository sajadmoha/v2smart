import { MapPin, Activity, Navigation } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

// Fix for default Leaflet marker icons in React
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const LiveMap = ({ farms = [] }) => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;
    // Center map on the average of all farm locations, or a default
    const center = farms.length > 0
        ? [farms[0].location?.lat || 31.9522, farms[0].location?.lng || 35.9106]
        : [31.9522, 35.9106];

    return (
        <div className="relative w-full h-[500px] bg-slate-900 rounded-[40px] overflow-hidden border border-white/5 shadow-2xl group">
            {/* Header Overlay */}
            <div className={`absolute top-8 ${language === 'ar' ? 'right-8' : 'left-8'} z-[1000] pointer-events-none`}>
                <h3 className={`text-xl font-black text-white flex items-center gap-2 drop-shadow-md ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                    <Navigation size={20} className="text-blue-500" />
                    {t('الرصد الجغرافي المباشر', 'Real-time Live Map Monitoring')}
                </h3>
                <p className={`text-[10px] font-bold text-slate-300 uppercase tracking-widest mt-1 drop-shadow-sm ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                    {t('نظام الرصد والتحكم الذكي بمواقع المزارع', 'Real-time GPS Fleet Monitoring')}
                </p>
            </div>

            <MapContainer
                center={center}
                zoom={10}
                style={{ height: '100%', width: '100%' }}
                zoomControl={false}
                scrollWheelZoom={false}
            >
                {/* Futuristic Dark Tile Layer (CartoDB Dark Matter) */}
                <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                />

                {farms.map((farm, index) => {
                    const isAlarm = farm.status === 'تنبيه' || farm.status === 'خطر';
                    const isInactive = farm.active === false;
                    const isDisconnected = farm.connectionStatus === 'disconnected';

                    const lat = farm.location?.lat || (31.9522 + (index * 0.05));
                    const lng = farm.location?.lng || (35.9106 + (index * 0.05));

                    // Custom Marker Icon based on status
                    const statusColor = isInactive ? 'bg-slate-500' : (isDisconnected ? 'bg-red-500' : (isAlarm ? 'bg-amber-500' : 'bg-emerald-500'));
                    const statusBorder = isInactive ? 'border-slate-500/40' : (isDisconnected ? 'border-red-500/40' : (isAlarm ? 'border-amber-500/40' : 'border-emerald-500/40'));
                    const statusText = isInactive ? 'text-slate-400' : (isDisconnected ? 'text-red-500' : (isAlarm ? 'text-amber-500' : 'text-emerald-500'));
                    const statusBg = isInactive ? 'bg-slate-500/20' : (isDisconnected ? 'bg-red-500/20' : (isAlarm ? 'bg-amber-500/20' : 'bg-emerald-500/20'));

                    const customMarkerIcon = L.divIcon({
                        className: 'custom-div-icon',
                        html: `
                            <div class="relative">
                                ${!isInactive ? `<div class="absolute -inset-4 rounded-full animate-ping opacity-20 ${statusColor}"></div>` : ''}
                                <div class="relative w-10 h-10 rounded-2xl border-2 flex items-center justify-center shadow-2xl transition-all hover:scale-110 ${statusBg} ${statusBorder} ${statusText}">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                                </div>
                            </div>
                        `,
                        iconSize: [40, 40],
                        iconAnchor: [20, 20]
                    });

                    return (
                        <Marker key={farm.id} position={[lat, lng]} icon={customMarkerIcon}>
                            <Popup className="premium-popup">
                                <div className="p-2 min-w-[150px]">
                                    <h4 className={`font-black text-slate-800 mb-1 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{farm.name}</h4>
                                    <div className="space-y-1">
                                        <div className={`flex justify-between text-[10px] ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                                            <span className="text-slate-500">{t('الحالة', 'Status')}</span>
                                            <span className={isDisconnected ? 'text-red-500 font-bold' : 'text-emerald-500 font-bold'}>
                                                {farm.status === 'تنبيه' ? t('تنبيه', 'Alert') :
                                                    farm.status === 'خطر' ? t('خطر', 'Critical') :
                                                        farm.status === 'مستقر' ? t('مستقر', 'Stable') :
                                                            farm.status === 'فصل' ? t('فصل', 'Offline') : farm.status}
                                            </span>
                                        </div>
                                        <div className={`flex justify-between text-[10px] ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                                            <span className="text-slate-500">{t('الحظائر', 'Houses')}</span>
                                            <span className="font-bold">{farm.houses?.length || 0}</span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => window.location.href = `/farms?id=${farm.id}`}
                                        className="w-full mt-3 py-1.5 bg-blue-600 text-white text-[9px] font-black uppercase rounded-lg hover:bg-blue-700 transition-colors"
                                    >
                                        {t('الدخول للمعاينة', 'View Details')}
                                    </button>
                                </div>
                            </Popup>
                        </Marker>
                    );
                })}
            </MapContainer>

            {/* Legend Overlay */}
            <div className={`absolute bottom-8 ${language === 'ar' ? 'left-8' : 'right-8'} flex gap-6 px-6 py-3 glass rounded-2xl border border-white/5 z-[1000]`}>
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('مستقر', 'Stable')}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('تنبيه', 'Alert')}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-red-500"></div>
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('فصل', 'Offline')}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-slate-500"></div>
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('صيانة', 'Maint.')}</span>
                </div>
            </div>
        </div>
    );
};

export default LiveMap;
