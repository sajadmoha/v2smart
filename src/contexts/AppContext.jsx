import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { getGlobalSocket } from '../hooks/useRealTimeData';

const AppContext = createContext();
const SOCKET_URL = window.location.origin;

export const AppProvider = ({ children }) => {
    const [themeMode, setThemeMode] = useState(() => {
        const t = localStorage.getItem('theme');
        if (t === 'black' || t === 'dark' || t === 'light') return t;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    });
    const [isDark, setIsDark] = useState(themeMode === 'dark' || themeMode === 'black');
    const [activeAlarmsCount, setActiveAlarmsCount] = useState(0);
    const [isMuted, setIsMuted] = useState(() => localStorage.getItem('sahara_muted') === 'true');
    const [isConnected, setIsConnected] = useState(false);
    const [language, setLanguage] = useState(() => localStorage.getItem('sahara_lang') || 'ar');
    const [broadcast, setBroadcast] = useState({ message: '', active: false });

    // New Settings State
    const [volume, setVolume] = useState(() => parseFloat(localStorage.getItem('sahara_volume') || '0.6'));
    const [selectedTone, setSelectedTone] = useState(() => {
        const saved = localStorage.getItem('sahara_tone');
        // Blob URLs expire upon page refresh. Do not restore them.
        return (saved && !saved.startsWith('blob:')) ? saved : '/mixkit-happy-bells-notification-937.wav';
    });
    const [outageTone, setOutageTone] = useState(() => {
        const saved = localStorage.getItem('sahara_outage_tone');
        return (saved && !saved.startsWith('blob:')) ? saved : '/mixkit-security-facility-breach-alarm-994.wav';
    });
    const [voiceAlertsEnabled, setVoiceAlertsEnabled] = useState(() => localStorage.getItem('sahara_voice_enabled') === 'true');
    const [voiceLanguage, setVoiceLanguage] = useState(() => localStorage.getItem('sahara_voice_lang') || 'ar');

    const audioRef = useRef(null);
    const outageAudioRef = useRef(null);
    const isMutedRef = useRef(false);
    const notificationQueue = useRef([]);
    const isProcessingQueue = useRef(false);
    const seenAlarms = useRef(new Set()); // Track seen Alarms
    const hasWelcomed = useRef(false);
    const [isMissionControl, setIsMissionControl] = useState(false);

    useEffect(() => {
        isMutedRef.current = isMuted;
        localStorage.setItem('sahara_muted', isMuted);
    }, [isMuted]);

    // Setup Audio
    useEffect(() => {
        const audio = new Audio(selectedTone);
        audio.volume = volume;
        audioRef.current = audio;

        const outageAudio = new Audio(outageTone);
        outageAudio.volume = volume;
        outageAudioRef.current = outageAudio;

        const unlockAudio = () => {
            [audioRef.current, outageAudioRef.current].forEach(a => {
                if (a) {
                    a.play().then(() => {
                        a.pause();
                        a.currentTime = 0;
                    }).catch(() => { });
                }
            });

            if ('speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance('');
                window.speechSynthesis.speak(utterance);
            }

            window.removeEventListener('click', unlockAudio);
        };

        window.addEventListener('click', unlockAudio);
        return () => window.removeEventListener('click', unlockAudio);
    }, [selectedTone, outageTone]);

    // Update Volume
    useEffect(() => {
        if (audioRef.current) audioRef.current.volume = volume;
        if (outageAudioRef.current) outageAudioRef.current.volume = volume;
        localStorage.setItem('sahara_volume', volume.toString());
    }, [volume]);

    // Save Settings
    useEffect(() => { localStorage.setItem('sahara_tone', selectedTone); }, [selectedTone]);
    useEffect(() => { localStorage.setItem('sahara_outage_tone', outageTone); }, [outageTone]);
    useEffect(() => { localStorage.setItem('sahara_lang', language); }, [language]);
    useEffect(() => { localStorage.setItem('sahara_voice_enabled', voiceAlertsEnabled); }, [voiceAlertsEnabled]);
    useEffect(() => { localStorage.setItem('sahara_voice_lang', voiceLanguage); }, [voiceLanguage]);

    // Theme Logic
    useEffect(() => {
        document.documentElement.classList.remove('dark', 'theme-black');
        if (themeMode === 'dark') {
            document.documentElement.classList.add('dark');
            setIsDark(true);
        } else if (themeMode === 'black') {
            document.documentElement.classList.add('dark', 'theme-black');
            setIsDark(true);
        } else {
            setIsDark(false);
        }
        localStorage.setItem('theme', themeMode);
    }, [themeMode]);

    const toggleTheme = () => {
        setThemeMode(prev => {
            if (prev === 'light') return 'dark';
            if (prev === 'dark') return 'black';
            return 'light';
        });
    };

    // Sequential Queue Processor
    const processQueue = async () => {
        if (isProcessingQueue.current || notificationQueue.current.length === 0) return;

        isProcessingQueue.current = true;

        while (notificationQueue.current.length > 0) {
            const next = notificationQueue.current.shift();

            if (isMutedRef.current || window.location.pathname.includes('/assistant')) continue;

            const audio = next.type === 'outage' ? outageAudioRef.current : audioRef.current;

            // 1. Play Tone
            await new Promise((resolve) => {
                if (!audio) return resolve();
                audio.currentTime = 0;
                audio.play().then(() => {
                    // Wait for tone (or max 2s)
                    const timeout = setTimeout(resolve, 2000);
                    audio.onended = () => {
                        clearTimeout(timeout);
                        resolve();
                    };
                }).catch(resolve);
            });

            // 2. Wait 1 second before voice track
            await new Promise(r => setTimeout(r, 1000));

            // 3. System Local Browser Voice
            if (voiceAlertsEnabled && 'speechSynthesis' in window) {
                await new Promise((resolve) => {
                    // Quick translation for English terms so the Arabic voice reads them smoothly
                    let finalMessage = next.message;
                    if (voiceLanguage === 'ar') {
                        finalMessage = finalMessage
                            .replace(/Temperature/gi, 'درجة الحرارة')
                            .replace(/Humidity/gi, 'الرطوبة')
                            .replace(/High/gi, 'مرتفع')
                            .replace(/Low/gi, 'منخفض')
                            .replace(/Alarm/gi, 'إنذار')
                            .replace(/Outage/gi, 'انقطاع الاتصال')
                            .replace(/Disconnected/gi, 'غير متصل')
                            .replace(/Water/gi, 'المياه')
                            .replace(/Feed/gi, 'العلف')
                            .replace(/Power/gi, 'الطاقة الكهربائية')
                            .replace(/Phase/gi, 'الفاز الكهربائي')
                            .replace(/Sensor/gi, 'حساس القطاع')
                            .replace(/House/gi, 'حظيرة')
                            .replace(/Farm/gi, 'مزرعة');
                    }

                    const utterance = new SpeechSynthesisUtterance(finalMessage);
                    utterance.lang = voiceLanguage === 'ar' ? 'ar' : 'en';

                    // Recursive function to wait for voices
                    let attempts = 0;
                    const tryPlay = () => {
                        let voices = window.speechSynthesis.getVoices();

                        if (voices.length === 0 && attempts < 10) {
                            attempts++;
                            setTimeout(tryPlay, 300); // Check again after 300ms
                            return;
                        }

                        const preferredVoices = voices.filter(v => v.lang.toLowerCase().startsWith(voiceLanguage === 'ar' ? 'ar' : 'en'));

                        // Look for known female Arabic voices explicitly
                        let bestVoice = preferredVoices.find(v =>
                            /laila|zeina|hoda|amira|aisha|noor|safa|mariam|noura|shaimaa|rana|reem|salma|mira|female|woman/i.test(v.name)
                        );

                        // Fallback to any Arabic voice (e.g. Maged, Tarik) if no female voice is installed
                        if (!bestVoice && preferredVoices.length > 0) {
                            bestVoice = preferredVoices[0];
                        }

                        if (bestVoice) {
                            utterance.voice = bestVoice;
                        }

                        console.log("🔊 Playing TTS [", utterance.lang, "] using Voice:", utterance.voice ? utterance.voice.name : "System Default", "-", finalMessage);

                        utterance.rate = 1.1; // Increased speed from 0.85
                        utterance.pitch = 1.0;
                        utterance.volume = volume;

                        let speechTimeout;
                        const cleanupAndResolve = () => {
                            clearTimeout(speechTimeout);
                            resolve();
                        };

                        utterance.onend = cleanupAndResolve;
                        utterance.onerror = cleanupAndResolve;
                        speechTimeout = setTimeout(cleanupAndResolve, 30000);

                        window.speechSynthesis.speak(utterance);
                    };

                    tryPlay(); // Start playing/polling
                });
            }

            // Small gap between notifications
            await new Promise(r => setTimeout(r, 500));
        }

        isProcessingQueue.current = false;
    };

    const addCustomNotification = (message, type = 'general') => {
        notificationQueue.current.push({ message, type });
        processQueue();
    };

    // Socket Logic
    useEffect(() => {
        const token = localStorage.getItem('sahara_token');
        const socket = getGlobalSocket();

        socket.on('connect', () => setIsConnected(true));
        socket.on('disconnect', () => setIsConnected(false));

        socket.on('farmUpdate', (newData) => {
            if (newData && Array.isArray(newData.farms)) {
                let currentAlarmsCount = 0;
                let newEntries = [];

                // 3. Proactive Welcome Logic (REMOVED: Now triggered by user in Assistant)

                newData.farms.forEach(farm => {
                    if (!farm.active) return; // Completely ignore inactive farms

                    const farmId = farm.id || farm._id;
                    const isDisconnected = farm.connectionStatus === 'disconnected';
                    const isSuppressed = farm.disabledSensors?.includes('Connection');

                    // 1. Check Outages
                    if (isDisconnected && !isSuppressed) {
                        currentAlarmsCount++;
                        const outageKey = `outage-${farmId}`;
                        if (!seenAlarms.current.has(outageKey)) {
                            seenAlarms.current.add(outageKey);
                            newEntries.push({
                                type: 'outage',
                                message: voiceLanguage === 'ar'
                                    ? `انقطاع الاتصال في ${farm.name}`
                                    : `Connection outage at ${farm.name.replace('مزرعة', 'Farm')}`
                            });
                        }
                    } else if (farm.houses) {
                        // Check individual disconnected houses if farm is connected
                        farm.houses.forEach(h => {
                            if (!h.active) {
                                currentAlarmsCount++;
                                const houseOutageKey = `outage-${farmId}-${h.id}`;
                                if (!seenAlarms.current.has(houseOutageKey)) {
                                    seenAlarms.current.add(houseOutageKey);
                                    newEntries.push({
                                        type: 'outage',
                                        message: voiceLanguage === 'ar'
                                            ? `انقطاع الاتصال في ${farm.name}، ${h.name}`
                                            : `Connection outage at ${farm.name.replace('مزرعة', 'Farm')}, ${h.name.replace('حظيرة', 'House')}`
                                    });
                                }
                            }
                        });
                    }

                    // 2. Check House Alarms
                    if (farm.houses) {
                        farm.houses.forEach(h => {
                            if (h.alarms?.length > 0) {
                                currentAlarmsCount += h.alarms.length;
                                h.alarms.forEach(alarmMsg => {
                                    const alarmKey = `${farmId}-${h.id}-${alarmMsg}`;
                                    if (!seenAlarms.current.has(alarmKey)) {
                                        seenAlarms.current.add(alarmKey);
                                        newEntries.push({
                                            type: 'alarm',
                                            message: voiceLanguage === 'ar'
                                                ? `${farm.name}، ${h.name}، ${alarmMsg}`
                                                : `${farm.name.replace('مزرعة', 'Farm')}, ${h.name.replace('حظيرة', 'House')}, ${alarmMsg}`
                                        });
                                    }
                                });
                            }
                        });
                    }
                });

                // Clear "seen" alarms if they are no longer active
                const activeKeys = new Set();
                newData.farms.forEach(f => {
                    const fId = f.id || f._id;
                    if (f.connectionStatus === 'disconnected') activeKeys.add(`outage-${fId}`);
                    f.houses?.forEach(h => h.alarms?.forEach(a => activeKeys.add(`${fId}-${h.id}-${a}`)));
                });
                for (const key of seenAlarms.current) {
                    if (!activeKeys.has(key)) seenAlarms.current.delete(key);
                }

                if (newEntries.length > 0) {
                    notificationQueue.current.push(...newEntries);
                    processQueue();
                }

                setActiveAlarmsCount(currentAlarmsCount);
            }
        });

        socket.on('broadcastUpdate', (data) => {
            setBroadcast({
                message: data.message || '',
                active: data.active !== false && data.message !== '',
                sender: data.sender || ''
            });
        });

        // Initial broadcast fetch
        fetch(`${window.location.origin}/api/broadcast`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.json())
            .then(data => {
                if (data && data.active) {
                    setBroadcast({
                        message: data.message,
                        active: true,
                        sender: data.sender
                    });
                }
            }).catch(() => { });

        // We do not disconnect the global socket here!
        return () => { };
    }, [voiceAlertsEnabled, voiceLanguage, volume]);

    const playTestSound = (type = 'general') => {
        if (isMuted) {
            alert(language === 'ar' ? 'يرجى تفعيل الصوت أولاً من زر السماعة' : 'Please unmute first');
            return;
        }

        const audio = new Audio(type === 'outage' ? outageTone : selectedTone);
        audio.volume = volume;
        audio.play().catch(e => console.log(e));
    };

    return (
        <AppContext.Provider value={{
            isDark, toggleTheme, themeMode, activeAlarmsCount,
            isMuted, setIsMuted, playTestSound, isConnected,
            volume, setVolume, selectedTone, setSelectedTone,
            outageTone, setOutageTone,
            language, setLanguage,
            voiceAlertsEnabled, setVoiceAlertsEnabled,
            voiceLanguage, setVoiceLanguage,
            isMissionControl, setIsMissionControl,
            broadcast, setBroadcast,
            addCustomNotification
        }}>
            {children}
        </AppContext.Provider>
    );
};
export const useApp = () => useContext(AppContext);
