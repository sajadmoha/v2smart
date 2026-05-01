import React, { useRef, useEffect, useState } from 'react';
import RFB from '@novnc/novnc/core/rfb.js';
import { useApp } from '../contexts/AppContext';
import { Maximize2, Minimize2, X, AlertOctagon, Signal } from 'lucide-react';

export default function VncHouseCard({ house, farmIp, wsProxyPort = 3009 }) {
    const { addCustomNotification, language } = useApp();
    const screenRef = useRef(null);
    const rfbRef = useRef(null);
    const [status, setStatus] = useState('connecting'); // connecting, connected, disconnected
    const [isZoomed, setIsZoomed] = useState(false);
    const [compError, setCompError] = useState(null);
    const hasAlertedRef = useRef(false);

    const vncIp = house.vncIp || farmIp;
    const vncPort = house.vncPort || 5900;

    useEffect(() => {
        let rfb = null;
        try {
            // Using same host but hitting our backend proxy
            const host = window.location.hostname;
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            // The url queries need to point the proxy to the target House IP
            const wsUrl = `${protocol}//${host}:${wsProxyPort}/vnc-proxy?ip=${vncIp}&port=${vncPort}`;
            
            rfb = new RFB(screenRef.current, wsUrl, {
                credentials: { password: house.vncPassword || 'remote' }
            });
            
            // UI Scale options
            rfb.scaleViewport = true;
            rfb.resizeSession = true;

            rfb.addEventListener('connect', () => {
                setStatus('connected');
                hasAlertedRef.current = false; // Reset alert flag on successful connection
                console.log(`VNC connected to ${vncIp}:${vncPort}`);
            });
            
            rfb.addEventListener('disconnect', (e) => {
                // Determine if we should alert
                if (!hasAlertedRef.current) {
                    hasAlertedRef.current = true;
                    // Trigger native text-to-speech alarm through context
                    addCustomNotification(
                        language === 'ar' 
                            ? `انقطع الاتصال في ${house.name}` 
                            : `Connection Outage in ${house.name}`, 
                        'outage'
                    );
                }
                
                setStatus('disconnected');
                console.log(`VNC disconnected from ${vncIp}:${vncPort}`);
            });
            
            rfbRef.current = rfb;
        } catch(e) {
            console.error('VNC Init Error:', e);
            setStatus('error');
            setCompError(e.message);
            if (!hasAlertedRef.current) {
                hasAlertedRef.current = true;
                addCustomNotification(
                    language === 'ar' 
                        ? `انقطع الاتصال في ${house.name}` 
                        : `Connection Outage in ${house.name}`, 
                    'outage'
                );
            }
        }

        return () => {
            if(rfbRef.current) rfbRef.current.disconnect();
        };
    }, [house, farmIp, wsProxyPort]);

    if (compError) {
        return <div className="p-4 text-red-500 bg-red-100 rounded-xl">Error: {compError}</div>;
    }

    const toggleZoom = (e) => {
        // Prevent VNC clicks from instantly zooming if they are interacting with the controls
        if(e.target.tagName === 'CANVAS' && isZoomed) return; 
        setIsZoomed(!isZoomed);
    };

    return (
        <div style={{ position: 'relative', width: '100%', height: '250px', zIndex: isZoomed ? 9999 : 1 }}>
            {/* Backdrop overlay for Zoom mode */}
            {isZoomed && (
                <div 
                    onClick={() => setIsZoomed(false)}
                    style={{
                        position: 'fixed', inset: 0,
                        backgroundColor: 'rgba(0,0,0,0.85)',
                        backdropFilter: 'blur(10px)',
                        zIndex: 9998,
                        animation: 'fadeIn 0.3s ease'
                    }}
                />
            )}
        <div 
            onClick={toggleZoom}
            style={{
                position: isZoomed ? 'fixed' : 'absolute',
                inset: isZoomed ? 'auto' : 0,
                top: isZoomed ? '53%' : 'auto',
                left: isZoomed ? '50%' : 'auto',
                transform: isZoomed ? 'translate(-50%, -50%) scale(1)' : 'scale(1)',
                width: isZoomed ? 'min(90vw, 1000px)' : '100%',
                height: isZoomed ? 'min(80vh, 700px)' : '100%',
                maxWidth: isZoomed ? '1000px' : 'none',
                maxHeight: isZoomed ? '700px' : 'none',
                zIndex: isZoomed ? 9999 : 1,
                background: '#0d0d0d',
                borderRadius: isZoomed ? '24px' : '16px',
                overflow: 'hidden',
                cursor: isZoomed ? 'auto' : 'pointer',
                transition: 'transform 0.3s ease, border-radius 0.3s ease, box-shadow 0.3s ease',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: isZoomed ? '0 0 50px rgba(0,0,0,0.8)' : '0 10px 25px rgba(0,0,0,0.3)',
                border: isZoomed ? 'none' : '1px solid rgba(255,255,255,0.05)',
            }}
        >
            {/* Header overlay label removed per user request */}

            {/* Exit Zoom Button (visible only when zoomed) */}
            {isZoomed && (
                <button 
                    onClick={(e) => { e.stopPropagation(); setIsZoomed(false); }}
                    style={{
                        position: 'absolute',
                        top: 15,
                        right: 15,
                        zIndex: 3,
                        background: 'rgba(255,0,0,0.2)',
                        color: '#ff4d4f',
                        border: '1px solid #ff4d4f',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                    }}
                >
                    تصغير الشاشة ✕
                </button>
            )}
            
            {/* Fallback Realistic Terminal Simulation (For presentation and test) */}
            {status !== 'connected' && (
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 1,
                    overflow: 'hidden',
                    background: '#1a1a1a', 
                    borderRadius: isZoomed ? '0' : '16px',
                    display: 'flex',
                    flexDirection: 'column'
                }}>
                    {/* Simulated Controller Screen Frame */}
                    <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
                        {/* Static noise / No Signal Background */}
                        <div style={{
                            position: 'absolute', inset: 0,
                            backgroundImage: 'url("/p1.jpg")',
                            backgroundSize: 'contain',
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'center',
                            opacity: 0.3,
                            filter: 'grayscale(100%) blur(2px)'
                        }} />
                        
                        {/* Central Disconnected Indicator */}
                        <div style={{
                            position: 'absolute', inset: 0, padding: '20px',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
                        }}>
                            <div style={{
                                background: 'rgba(20,20,20,0.85)', padding: '15px 30px', borderRadius: '12px',
                                border: '1px solid rgba(255,50,50,0.3)', color: 'white', textAlign: 'center',
                                boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
                            }}>
                                <Signal size={isZoomed ? 64 : 32} className={status === 'connecting' ? "animate-pulse text-yellow-400 mx-auto mb-2" : "text-red-500 mx-auto mb-2"} />
                                <h3 className="font-bold text-lg mb-1">
                                    {status === 'connecting' ? 'جاري الاتصال...' : 'انقطع الاتصال'}
                                </h3>
                                <p className="text-xs opacity-60 font-mono">{vncIp}:{vncPort}</p>
                            </div>
                        </div>
                    </div>

                </div>
            )}
            
            <div 
                ref={screenRef} 
                style={{ 
                    flex: 1, 
                    width: '100%', 
                    height: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    opacity: status === 'connected' ? 1 : 0
                }}
            />
        </div>
        </div>
    );
}
