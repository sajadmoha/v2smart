import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, User, Sparkles, MessageSquare, Plus, ChevronRight, HelpCircle, History, Zap, AlertCircle, ScrollText, Download, Trash2, Cpu, FileText, Mic, MicOff, ArrowUp } from 'lucide-react';
import api from '../utils/api';
import { useRealTimeData } from '../hooks/useRealTimeData';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { useApp } from '../contexts/AppContext';

const SuggestedPrompt = ({ text, onClick, language }) => (
    <motion.button
        whileHover={{ scale: 1.02, backgroundColor: 'rgba(59, 130, 246, 0.05)' }}
        whileTap={{ scale: 0.98 }}
        onClick={() => onClick(text)}
        className={`p-4 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl ${language === 'ar' ? 'text-right' : 'text-left'} transition-all group relative overflow-hidden flex flex-col justify-between`}
    >
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <p className="text-sm font-medium text-gray-600 dark:text-gray-400 group-hover:text-blue-600 dark:group-hover:text-white line-clamp-2 relative z-10">{text}</p>
        <div className={`mt-4 flex ${language === 'ar' ? 'justify-end' : 'justify-start'} relative z-10`}>
            <div className="p-2 bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg group-hover:bg-blue-600 dark:group-hover:bg-blue-500 group-hover:text-white transition-all">
                <Zap size={14} />
            </div>
        </div>
    </motion.button>
);

const Assistant = () => {
    const { language } = useApp();
    const t = (ar, en) => language === 'ar' ? ar : en;

    const { data } = useRealTimeData();
    const [sessions, setSessions] = useState([]);
    const [currentSessionId, setCurrentSessionId] = useState(Date.now().toString());
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const messagesEndRef = useRef(null);
    const [isListening, setIsListening] = useState(false);
    const recognitionRef = useRef(null);
    const [isSpeaking, setIsSpeaking] = useState(false);

    useEffect(() => {
        if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = false;
            recognitionRef.current.interimResults = false;
            recognitionRef.current.lang = language === 'ar' ? 'ar-SA' : 'en-US';

            recognitionRef.current.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                setIsListening(false);
                setTimeout(() => {
                    sendMessage(transcript, true);
                }, 100);
            };

            recognitionRef.current.onerror = (event) => {
                console.error('Speech recognition error', event.error);
                setIsListening(false);
            };

            recognitionRef.current.onend = () => {
                setIsListening(false);
            };
        }
        
        return () => {
            if (recognitionRef.current) recognitionRef.current.stop();
            window.speechSynthesis.cancel();
        };
    }, [language]);

    const toggleListen = () => {
        if (isListening) {
            recognitionRef.current?.stop();
            setIsListening(false);
        } else {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
            try {
                recognitionRef.current?.start();
                setIsListening(true);
            } catch (e) { console.error(e); }
        }
    };

    // Get user info from localStorage
    const savedUser = JSON.parse(localStorage.getItem('sahara_user') || '{"name": "Admin"}');
    const userName = savedUser.name;

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, loading]);

    // جلب قائمة الجلسات الحقيقية
    const loadSessions = async () => {
        try {
            const res = await api.get('/api/chat-sessions');
            // _id هو sessionId، timestamp للترتيب
            const sorted = (res.data || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setSessions(sorted);
        } catch (e) { console.error('loadSessions error:', e); }
    };

    useEffect(() => {
        loadSessions();
    }, []);

    // تحميل رسائل جلسة
    const loadSessionMessages = async (sid) => {
        setLoading(true);
        setMessages([]);
        try {
            const res = await api.get(`/api/chat-history/${sid}`);
            // تحويل صيغة الرسائل من الباكنة
            const mapped = (res.data || []).map(m => ({
                role: m.role,
                text: m.text,
                timestamp: m.timestamp
            }));
            setMessages(mapped);
            setCurrentSessionId(sid);
        } catch (e) { console.error('loadSessionMessages error:', e); }
        finally { setLoading(false); }
    };

    const startNewChat = () => {
        setCurrentSessionId(Date.now().toString());
        setMessages([]);
        setError(null);
    };

    const sendMessage = async (customText = null, isVoice = false) => {
        const textToSend = customText || input;
        if (!textToSend || !textToSend.trim()) return;

        const userMsg = { role: 'user', text: textToSend.trim(), timestamp: new Date(), isVoice };
        setInput('');
        setMessages(prev => [...prev, userMsg]);
        setLoading(true);
        setError(null);

        try {
            const catalog = JSON.parse(localStorage.getItem('sahara_ai_catalog') || '[]');
            const res = await api.post('/api/chat', {
                query: textToSend.trim(),
                userName: userName,
                sessionId: currentSessionId,
                catalogRules: catalog
            });

            if (res.data && res.data.analysis) {
                const aiMessage = {
                    role: 'assistant',
                    text: res.data.analysis,
                    timestamp: new Date()
                };
                setMessages(prev => [...prev, aiMessage]);
                loadSessions();
                playAudio(res.data.analysis); // Auto-play the AI response
            } else {
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: '⚠️ استلمت رداً، لكنه كان فارغاً أو بتنسيق غير متوقع.',
                    timestamp: new Date()
                }]);
            }
        } catch (e) {
            console.error("API Error:", e);
            setMessages(prev => [...prev, {
                role: 'assistant',
                text: '⚠️ عذراً، لا يمكنني الاتصال بالخادم الآن. (تأكد من أن مفتاح Gemini صالح وأن السيرفر يعمل).',
                timestamp: new Date()
            }]);
        } finally {
            setLoading(false);
        }
    };

    const playAudio = (text) => {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        
        const cleanText = text.replace(/[*#>`]/g, '').trim(); 
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = language === 'ar' ? 'ar-SA' : 'en-US';
        
        const tryPlay = () => {
            const voices = window.speechSynthesis.getVoices();
            if (voices.length === 0) {
                setTimeout(tryPlay, 100);
                return;
            }
            const preferredVoices = voices.filter(v => v.lang.toLowerCase().startsWith(language === 'ar' ? 'ar' : 'en'));
            const bestVoice = preferredVoices.find(v => /laila|zeina|hoda|amira|aisha|noor|safa|mariam|noura|shaimaa|rana|reem|salma|mira|female|woman/i.test(v.name)) || preferredVoices[0];
            
            if (bestVoice) utterance.voice = bestVoice;
            utterance.rate = 1.8; // Increased speed from 1.3 to 1.8 for even faster speech
            
            setIsSpeaking(true);
            utterance.onend = () => setIsSpeaking(false);
            utterance.onerror = () => setIsSpeaking(false);
            
            window.speechSynthesis.speak(utterance);
        };
        
        tryPlay();
    };

    const clearChat = async () => {
        if (window.confirm(t("هل تريد مسح هذه المحادثة؟", "Clear this conversation?"))) {
            await api.post('/api/chat-clear', { sessionId: currentSessionId });
            setMessages([]);
            setCurrentSessionId(Date.now().toString());
            loadSessions();
        }
    };

    return (
        <div className={`flex bg-white dark:bg-[#020617] h-[calc(100vh-96px)] text-gray-900 dark:text-gray-100 font-['Noto_Sans_Arabic'] overflow-hidden relative rounded-t-[40px] border-x border-t border-gray-200 dark:border-white/5 flex-row`}>
            {/* Ambient Background Effects */}
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-100 dark:bg-blue-600/5 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-100 dark:bg-indigo-600/5 rounded-full blur-[120px]" />
            </div>

            {/* Sidebar - Redesigned for better history visibility */}
            <aside className={`w-[280px] border-gray-200 dark:border-white/10 flex flex-col hidden lg:flex relative z-10 bg-gray-50/80 dark:bg-slate-900/40 backdrop-blur-xl ${language === 'ar' ? 'border-l' : 'border-r'}`}>
                <div className="p-6">
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={startNewChat}
                        className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 !text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 text-sm transition-all"
                    >
                        <Plus size={18} />
                        {t('محادثة جديدة', 'New Chat')}
                    </motion.button>
                </div>

                <div className="flex-1 overflow-y-auto px-4 space-y-2 scrollbar-hide">
                    <div className={`px-4 py-2 text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] mb-2 flex items-center gap-2 flex-row`}>
                        <History size={12} />
                        {t('سجل المحادثات', 'Chat History')}
                    </div>
                    {sessions.map((session) => {
                        const sid = session._id; // _id is the sessionId string
                        const isActive = currentSessionId === sid;
                        return (
                            <button
                                key={sid}
                                onClick={() => loadSessionMessages(sid)}
                                className={`w-full p-3.5 flex items-center gap-3 rounded-xl transition-all group border flex-row ${isActive ? 'bg-blue-100 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-white' : 'border-transparent text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-white'}`}
                            >
                                <MessageSquare size={16} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'} />
                                <span className={`text-xs font-bold truncate flex-1 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{session.title || t('محادثة سابقة', 'Previous Chat')}</span>
                            </button>
                        );
                    })}
                    {sessions.length === 0 && (
                        <div className="flex flex-col items-center justify-center p-8 opacity-40 dark:opacity-20 grayscale">
                            <Bot size={40} className="mb-2" />
                            <p className="text-[10px] text-center font-bold">{t('لا يوجد تاريخ حالياً', 'No history yet')}</p>
                        </div>
                    )}
                </div>

                {/* Assistant Info Pin */}
                <div className="p-6">
                    <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/5 rounded-2xl p-4 space-y-3 shadow-sm dark:shadow-none">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                                <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-black uppercase">Online</span>
                            </div>
                            <span className="text-[9px] text-gray-400 dark:text-gray-500 font-black tracking-wider">Sahara.AI</span>
                        </div>
                        <div className="w-full h-1 bg-gray-200 dark:bg-white/5 rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: '100%' }} className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]" />
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Chat Area */}
            <main className="flex-1 flex flex-col relative z-10">
                {/* Header - Improved alignment and harmony */}
                <header className={`h-20 flex items-center justify-between px-8 border-b border-gray-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/20 backdrop-blur-md flex-row`}>
                    <div className={`flex items-center gap-5 flex-row`}>
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                            <Sparkles className="text-white" size={22} />
                        </div>

                        {/* Vertical Indicator Block */}
                        <div className="h-8 w-[2px] bg-gradient-to-b from-blue-500/50 to-transparent rounded-full" />

                        <div className="flex flex-col justify-center">
                            <h2 className={`text-xl font-extrabold text-gray-900 dark:text-white leading-tight ${language === 'ar' ? 'text-right' : 'text-left'}`}>Sahara.AI</h2>
                            <p className={`text-[10px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-widest ${language === 'ar' ? 'text-right' : 'text-left'} mt-[-2px] opacity-80`}>Intelligence Hub</p>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button onClick={clearChat} className="p-2.5 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-500/20 transition-all text-gray-500 dark:text-gray-400">
                            <Trash2 size={18} />
                        </button>
                    </div>
                </header>

                {/* Chat Display */}
                <div className="flex-1 overflow-y-auto px-6 lg:px-12 py-8 scroll-smooth custom-scrollbar">
                    <AnimatePresence mode='wait'>
                        {messages.length === 0 ? (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="h-full flex flex-col items-center justify-center text-center space-y-8"
                            >
                                <div className="space-y-4">
                                    <div className="relative inline-block">
                                        <div className="absolute inset-0 blur-2xl bg-blue-500/20 rounded-full" />
                                        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-gray-900 dark:text-white relative">
                                            {t('أهلاً يا', 'Welcome,')} <span className="text-blue-600 dark:text-blue-400">{userName}</span>
                                        </h1>
                                    </div>
                                    <p className="text-gray-600 dark:text-gray-400 text-sm md:text-base max-w-lg mx-auto leading-relaxed font-bold">
                                        {t('أنا هنا لمساعدتك في تحليل بيانات مزارعك واتخاذ أفضل القرارات التقنية.', 'I am here to help you analyze your farm data and make the best technical decisions.')}
                                    </p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl px-4">
                                    <SuggestedPrompt language={language} text={t("أعطني تقريراً شاملاً عن أداء المزارع", "Give me a comprehensive report on farm performance")} onClick={sendMessage} />
                                    <SuggestedPrompt language={language} text={t("اعطني تقرير عن فصلات المزارع", "Give me a report on farm disconnections")} onClick={sendMessage} />
                                </div>
                            </motion.div>
                        ) : (
                                <div className="flex flex-col space-y-10 max-w-4xl mx-auto pb-10">
                                {messages.map((msg, idx) => (
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={`flex flex-col w-full ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                                    >
                                        <div className={`flex gap-4 max-w-[90%] md:max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                                            {/* Avatar */}
                                            {msg.role !== 'user' && (
                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1 ${'bg-transparent text-blue-500'}`}>
                                                    <Sparkles size={24} />
                                                </div>
                                            )}

                                            {/* Message Content */}
                                            <div className={`relative px-6 py-4 ${msg.role === 'user' ? 'bg-blue-600/20 text-blue-50 dark:text-gray-100 rounded-3xl rounded-tr-sm border border-blue-500/20 shadow-sm' : 'bg-transparent text-gray-900 dark:text-gray-200'}`}>
                                                <div className={`prose dark:prose-invert max-w-none ${language === 'ar' ? 'text-right' : 'text-left'} font-medium leading-relaxed prose-p:leading-loose prose-pre:bg-slate-900 prose-pre:border prose-pre:border-gray-700 prose-pre:rounded-2xl`}>
                                                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                                                </div>
                                                <div className={`mt-2 flex items-center gap-1.5 opacity-40 ${language === 'ar' ? 'justify-start' : 'justify-end'}`}>
                                                    <p className="text-[10px] font-bold">
                                                        {new Date(msg.timestamp).toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                                                    </p>
                                                    {msg.isVoice && <Mic size={12} />}
                                                </div>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                                {loading && (
                                    <div className="flex w-full items-start gap-4">
                                        <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1 bg-transparent text-blue-500">
                                            <Sparkles size={24} className="animate-pulse" />
                                        </div>
                                        <div className="px-6 py-4">
                                            <div className="flex gap-1.5 items-center h-full">
                                                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse blur-[1px]" />
                                                <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse blur-[1px] [animation-delay:0.2s]" />
                                                <div className="w-2 h-2 bg-blue-300 rounded-full animate-pulse blur-[1px] [animation-delay:0.4s]" />
                                            </div>
                                        </div>
                                    </div>
                                )}
                                <div ref={messagesEndRef} className="h-4" />
                            </div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Listening Overlay */}
                <AnimatePresence>
                    {isListening && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/90 dark:bg-[#020617]/90 backdrop-blur-xl"
                        >
                            <div className="relative flex items-center justify-center">
                                {/* Pulsing rings */}
                                <div className="absolute w-32 h-32 bg-blue-500/20 rounded-full animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]" />
                                <div className="absolute w-40 h-40 bg-blue-500/10 rounded-full animate-[ping_2.5s_cubic-bezier(0,0,0.2,1)_infinite]" />
                                
                                {/* Center Mic */}
                                <button
                                    onClick={toggleListen}
                                    className="relative w-20 h-20 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-105 transition-transform"
                                >
                                    <Mic size={40} className="animate-pulse" />
                                </button>
                            </div>
                            <h3 className="mt-10 text-xl font-black text-gray-800 dark:text-gray-100">
                                {t('جاري الاستماع...', 'Listening...')}
                            </h3>
                            <p className="mt-2 text-sm font-bold text-gray-500 dark:text-gray-400">
                                {t('تحدث الآن، المساعد الذكي يستمع إليك', 'Speak now, Sahara.AI is listening')}
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Input Area - Redesigned to look like Gemini Search Mechanism */}
                <div className="p-4 lg:p-8 bg-gradient-to-t from-white dark:from-[#020617] via-white/95 dark:via-[#020617]/95 to-transparent sticky bottom-0">
                    <div className="max-w-4xl mx-auto relative group">
                        
                        {/* Gemini-like pill shape input */}
                        <div className="relative flex items-center bg-gray-100 dark:bg-slate-800/80 backdrop-blur-2xl rounded-full px-4 py-1 shadow-sm focus-within:shadow-[0_4px_30px_rgba(59,130,246,0.15)] ring-1 ring-gray-200 dark:ring-white/10 focus-within:ring-blue-500/50 transition-all duration-300">
                            
                            <button 
                                onClick={toggleListen}
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isListening ? 'bg-red-500 text-white animate-pulse' : 'text-gray-400 hover:bg-gray-200 dark:hover:bg-slate-700'}`}>
                                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                            </button>

                            <textarea
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        sendMessage();
                                    }
                                }}
                                rows={1}
                                placeholder={t(`اكتب سؤالك هنا يا ${userName.split(' ')[0]}...`, `Ask anything, ${userName.split(' ')[0]}...`)}
                                className={`flex-1 bg-transparent border-none focus:ring-0 focus:outline-none outline-none text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 text-base py-4 px-4 resize-none max-h-32 ${language === 'ar' ? 'text-right' : 'text-left'} font-medium transition-all`}
                            />

                            <motion.button
                                id="ai-send-btn"
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => sendMessage()}
                                disabled={loading || !input.trim()}
                                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${input.trim() ? 'bg-blue-600 text-white shadow-md cursor-pointer' : 'bg-transparent text-gray-400 cursor-default'}`}
                            >
                                <ArrowUp size={20} strokeWidth={2.5} />
                            </motion.button>
                        </div>

                        <div className="mt-4 flex items-center justify-center gap-6">
                            <div className="h-[1px] w-12 bg-gradient-to-r from-transparent to-blue-500/30" />
                            <span className="text-[10px] font-black text-blue-500/40 uppercase tracking-[0.4em]">Sahara.AI</span>
                            <div className="h-[1px] w-12 bg-gradient-to-l from-transparent to-blue-500/30" />
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Assistant;
