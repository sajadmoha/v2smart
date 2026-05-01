import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const AppContext = createContext();
const SOCKET_URL = window.location.origin;

export const AppProvider = ({ children }) => {
    const [isDark, setIsDark] = useState(true);
    const [activeAlarmsCount, setActiveAlarmsCount] = useState(0);
    const [isMuted, setIsMuted] = useState(() => localStorage.getItem('sahara_muted') === 'true');
    const [isConnected, setIsConnected] = useState(false);
    const [language, setLanguage] = useState(() => localStorage.getItem('sahara_lang') || 'ar');
    const [broadcast, setBroadcast] = useState({ message: '', active: false });

    // New Settings State
    const [volume, setVolume] = useState(() => parseFloat(localStorage.getItem('sahara_volume') || '0.6'));
    const [selectedTone, setSelectedTone] = useState(() => localStorage.getItem('sahara_tone') || '/mixkit-happy-bells-notification-937.wav');
    const [outageTone, setOutageTone] = useState(() => localStorage.getItem('sahara_outage_tone') || 'https://assets.mixkit.co/sfx/preview/mixkit-security-facility-breach-alarm-994.mp3');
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
        const theme = localStorage.getItem('theme');
        if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            document.documentElement.classList.add('dark');
            setIsDark(true);
        } else {
            document.documentElement.classList.remove('dark');
            setIsDark(false);
        }
    }, []);

    const toggleTheme = () => {
        const newDark = !isDark;
        document.documentElement.classList.toggle('dark', newDark);
        localStorage.setItem('theme', newDark ? 'dark' : 'light');
        setIsDark(newDark);
    };

    // Sequential Queue Processor
    const processQueue = async () => {
        if (isProcessingQueue.current || notificationQueue.current.length === 0) return;

        isProcessingQueue.current = true;

        while (notificationQueue.current.length > 0) {
            const next = notificationQueue.current.shift();

            if (isMutedRef.current) continue;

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

            // 3. Speak message if enabled
            if (voiceAlertsEnabled) {
                let playedFromAPI = false;

                try {
                    // 3.1 Try to fetch highly realistic OpenAI Voice from our Backend Server
                    const token = localStorage.getItem('sahara_token');
                    const ttsResponse = await fetch(`${window.location.origin}/api/tts`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            text: next.message,
                            voice: 'shimmer' // Shimmer is a distinctly clear, soft female voice
                        })
                    });

                    if (ttsResponse.ok) {
                        const blob = await ttsResponse.blob();
                        const audioUrl = URL.createObjectURL(blob);
                        const ttsAudio = new Audio(audioUrl);
                        ttsAudio.volume = volume;

                        await new Promise((resolve) => {
                            let speechTimeout;
                            const cleanupAndResolve = () => {
                                clearTimeout(speechTimeout);
                                resolve();
                            };

                            ttsAudio.onended = cleanupAndResolve;
                            ttsAudio.onerror = cleanupAndResolve;

                            // Fallback timeout
                            speechTimeout = setTimeout(cleanupAndResolve, 30000);
                            ttsAudio.play().catch(cleanupAndResolve);
                        });
                        URL.revokeObjectURL(audioUrl);
                        playedFromAPI = true;
                    } else {
                        throw new Error(`TTS API returned ${ttsResponse.status}`);
                    }
                } catch (err) {
                    console.error("AI Voice API Failed or Timeout:", err.message);

                    try {
                        // Very reliable client-side fallback: Direct Google TTS URL
                        const textEncoded = encodeURIComponent(next.message.substring(0, 200));
                        const googleTtsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${textEncoded}&tl=${voiceLanguage === 'ar' ? 'ar' : 'en'}&client=tw-ob`;

                        const ttsAudio = new Audio(googleTtsUrl);
                        ttsAudio.volume = volume;

                        await new Promise((resolve) => {
                            let speechTimeout;
                            const cleanupAndResolve = () => {
                                clearTimeout(speechTimeout);
                                resolve();
                            };

                            ttsAudio.onended = cleanupAndResolve;
                            ttsAudio.onerror = (e) => {
                                console.error("Google TTS Direct URL failed", e);
                                cleanupAndResolve();
                            };

                            speechTimeout = setTimeout(cleanupAndResolve, 30000);
                            ttsAudio.play().then(() => {
                                playedFromAPI = true;
                            }).catch((e) => {
                                console.error("Could not play Google TTS audio:", e);
                                cleanupAndResolve();
                            });
                        });
                    } catch (googleFallbackErr) {
                        console.error("Google TTS Fallback failed too:", googleFallbackErr);
                    }
                }

                // 3.2 Fallback to Local Browser Voice if API failed or no API Key
                if (!playedFromAPI && 'speechSynthesis' in window) {
                    await new Promise((resolve) => {
                        const utterance = new SpeechSynthesisUtterance(next.message);
                        utterance.lang = voiceLanguage === 'ar' ? 'ar-SA' : 'en-US';

                        // Attempt to find a suitable female voice locally
                        const voices = window.speechSynthesis.getVoices();
                        const preferredVoices = voices.filter(v => v.lang.startsWith(voiceLanguage === 'ar' ? 'ar' : 'en'));
                        const femaleVoice = preferredVoices.find(v =>
                            /female|woman|girl|zira|samantha|victoria|zeina|laila|amira|aisha|noor|safa|mariam|noura|shaimaa|hoda|rana|reem|salma|mira/i.test(v.name)
                        ) || preferredVoices.find(v => !/male|boy|man|david|mark|majed|maged|tarik|tariq|salim/i.test(v.name)) || preferredVoices[0];

                        if (femaleVoice) {
                            utterance.voice = femaleVoice;
                        }

                        utterance.rate = 0.85;
                        utterance.pitch = 1.0; // Reset pitch to normal for local voices to sound more natural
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
                    });
                }
            }

            // Small gap between notifications
            await new Promise(r => setTimeout(r, 500));
        }

        isProcessingQueue.current = false;
    };

    // Socket Logic
    useEffect(() => {
        const token = localStorage.getItem('sahara_token');
        const socket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'],
            auth: { token }
        });

        socket.on('connect', () => setIsConnected(true));
        socket.on('disconnect', () => setIsConnected(false));

        socket.on('farmUpdate', (newData) => {
            if (newData && Array.isArray(newData.farms)) {
                let currentAlarmsCount = 0;
                let newEntries = [];

                // 3. Proactive Welcome Logic (REMOVED: Now triggered by user in Assistant)

                newData.farms.forEach(farm => {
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

        return () => socket.disconnect();
    }, [voiceAlertsEnabled, voiceLanguage, volume]);

    const playTestSound = (type = 'general') => {
        if (isMuted) {
            alert(language === 'ar' ? 'يرجى تفعيل الصوت أولاً من زر السماعة' : 'Please unmute first');
            return;
        }

        // Add a test message to the queue
        notificationQueue.current.push({
            type: type === 'outage' ? 'outage' : 'alarm',
            message: voiceLanguage === 'ar'
                ? 'هذا اختبار لجرس التنبيه والتعليق الصوتي لنظام صحارى الذكي'
                : 'This is a test of the alarm bell and voice alert for Sahara Smart System'
        });
        processQueue();
    };

    return (
        <AppContext.Provider value={{
            isDark, toggleTheme, activeAlarmsCount,
            isMuted, setIsMuted, playTestSound, isConnected,
            volume, setVolume, selectedTone, setSelectedTone,
            outageTone, setOutageTone,
            language, setLanguage,
            voiceAlertsEnabled, setVoiceAlertsEnabled,
            voiceLanguage, setVoiceLanguage,
            isMissionControl, setIsMissionControl,
            broadcast, setBroadcast
        }}>
            {children}
        </AppContext.Provider>
    );
};
export const useApp = () => useContext(AppContext);
