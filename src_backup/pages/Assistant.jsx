import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, User, Sparkles, MessageSquare, Plus, ChevronRight, HelpCircle, History, Zap, AlertCircle, ScrollText, Download, Trash2, Cpu, FileText } from 'lucide-react';
import api from '../utils/api';
import { useRealTimeData } from '../hooks/useRealTimeData';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { useApp } from '../contexts/AppContext';

const SuggestedPrompt = ({ text, onClick, language }) => (
    <motion.button
        whileHover={{ scale: 1.02, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
        whileTap={{ scale: 0.98 }}
        onClick={() => onClick(text)}
        className={`p-4 bg-white/5 border border-white/10 rounded-2xl ${language === 'ar' ? 'text-right' : 'text-left'} transition-all group relative overflow-hidden flex flex-col justify-between`}
    >
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <p className="text-sm font-medium text-gray-400 group-hover:text-white line-clamp-2 relative z-10">{text}</p>
        <div className={`mt-4 flex ${language === 'ar' ? 'justify-end' : 'justify-start'} relative z-10`}>
            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-lg group-hover:bg-blue-500 group-hover:text-white transition-all">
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

    // Get user info from localStorage
    const savedUser = JSON.parse(localStorage.getItem('sahara_user') || '{"name": "سجاد العنزي"}');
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
            // Sort sessions to have newest at top (usually preferred)
            const sortedSessions = res.data.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
            setSessions(sortedSessions);
        } catch (e) { console.error(e); }
    };

    useEffect(() => {
        loadSessions();
    }, []);

    // تحميل رسائل جلسة
    const loadSessionMessages = async (sid) => {
        setLoading(true);
        try {
            const res = await api.get(`/api/chat-history/${sid}`);
            setMessages(res.data);
            setCurrentSessionId(sid);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const startNewChat = () => {
        setCurrentSessionId(Date.now().toString());
        setMessages([]);
        setError(null);
    };

    const sendMessage = async (customText = null) => {
        const textToSend = customText || input;
        if (!textToSend || !textToSend.trim()) return;

        const userMsg = { role: 'user', text: textToSend.trim(), timestamp: new Date() };
        if (!customText) setInput('');
        setMessages(prev => [...prev, userMsg]);
        setLoading(true);
        setError(null);

        // Check for greetings
        const greetings = ['مرحبا', 'hello', 'hi', 'اهلا', 'صباح الخير', 'good morning', 'أهلا', 'سلام'];
        const isGreeting = greetings.some(g => textToSend.toLowerCase().includes(g));

        if (isGreeting && messages.length < 3) {
            // Trigger Proactive Briefing
            const disconnectedFarms = (data?.farms || []).filter(f => f.connectionStatus === 'disconnected').length;
            const activeAlarms = (data?.farms || []).reduce((acc, f) => acc + (f.houses?.reduce((hAcc, h) => hAcc + (h.alarms?.length || 0), 0)), 0);

            let welcomePrefix = language === 'ar'
                ? `أهلاً بك م. ${userName.split(' ')[0]}، أنا مساعدك الذكي في نظام صحارى.`
                : `Welcome Mr. ${userName.split(' ')[0]}, I am your Sahara AI assistant.`;

            let statusBrief = '';
            if (disconnectedFarms === 0 && activeAlarms === 0) {
                statusBrief = language === 'ar'
                    ? "الوضع الحالي للمزارع **مستقر جداً**. جميع الحظائر متصلة ولا توجد أي إنذارات نشطة. كيف يمكنني مساعدتك اليوم؟"
                    : "Current farm status is **highly stable**. All houses are connected and there are no active alarms. How can I help you today?";
            } else {
                statusBrief = language === 'ar'
                    ? `إليك تقرير سريع: يوجد **${disconnectedFarms}** مزرعة مقطوعة الاتصال، و **${activeAlarms}** تنبيهات نشطة تحتاج لمراجعتك. هل تريد مني تحليل هذه التنبيهات؟`
                    : `Here is a quick brief: there are **${disconnectedFarms}** disconnected farms, and **${activeAlarms}** active alerts requiring your review. Would you like me to analyze these alerts?`;
            }

            setTimeout(() => {
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: `${welcomePrefix}\n\n${statusBrief}`,
                    timestamp: new Date()
                }]);
                setLoading(false);
            }, 800);
            return;
        }

        try {
            const res = await api.post('/api/ai-assistant', {
                query: textToSend.trim(),
                userName: userName,
                sessionId: currentSessionId
            });

            if (res.data && res.data.analysis) {
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: res.data.analysis,
                    timestamp: new Date()
                }]);
                loadSessions();
            }
        } catch (e) {
            setError(t('عذراً، المحرك المركزي مشغول حالياً.', 'Sorry, the central engine is currently busy.'));
        } finally {
            setLoading(false);
        }
    };

    const clearChat = async () => {
        if (window.confirm(t("هل تريد مسح هذه المحادثة بالكامل؟", "Do you want to clear this conversation entirely?"))) {
            await api.post('/api/chat-clear');
            setMessages([]);
            loadSessions();
        }
    };

    return (
        <div className={`flex bg-[#020617] h-[calc(100vh-96px)] text-gray-100 font-['Noto_Sans_Arabic'] overflow-hidden relative rounded-t-[40px] border-x border-t border-white/5 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
            {/* Ambient Background Effects */}
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-600/5 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/5 rounded-full blur-[120px]" />
            </div>

            {/* Sidebar - Redesigned for better history visibility */}
            <aside className={`w-[280px] ${language === 'ar' ? 'border-l' : 'border-r'} border-white/10 flex flex-col hidden lg:flex relative z-10 bg-slate-900/40 backdrop-blur-xl`}>
                <div className="p-6">
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={startNewChat}
                        className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 text-sm transition-all"
                    >
                        <Plus size={18} />
                        {t('محادثة جديدة', 'New Chat')}
                    </motion.button>
                </div>

                <div className="flex-1 overflow-y-auto px-4 space-y-2 scrollbar-hide">
                    <div className={`px-4 py-2 text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] mb-2 flex items-center gap-2 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                        <History size={12} />
                        {t('سجل المحادثات', 'Chat History')}
                    </div>
                    {sessions.map((session) => (
                        <button
                            key={session._id}
                            onClick={() => loadSessionMessages(session._id)}
                            className={`w-full p-3.5 flex items-center gap-3 rounded-xl transition-all group border ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'} ${currentSessionId === session._id ? 'bg-blue-500/10 border-blue-500/30 text-white' : 'border-transparent text-gray-400 hover:bg-white/5 hover:text-white'}`}
                        >
                            <MessageSquare size={16} className={currentSessionId === session._id ? 'text-blue-400' : 'text-gray-500'} />
                            <span className={`text-xs font-bold truncate flex-1 ${language === 'ar' ? 'text-right' : 'text-left'}`}>{session.title || t('محادثة سابقة', 'Previous Chat')}</span>
                        </button>
                    ))}
                    {sessions.length === 0 && (
                        <div className="flex flex-col items-center justify-center p-8 opacity-20 grayscale">
                            <Bot size={40} className="mb-2" />
                            <p className="text-[10px] text-center font-bold">{t('لا يوجد تاريخ حالياً', 'No history yet')}</p>
                        </div>
                    )}
                </div>

                {/* Assistant Info Pin */}
                <div className="p-6">
                    <div className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                                <span className="text-[9px] text-emerald-400 font-black uppercase">Online</span>
                            </div>
                            <span className="text-[9px] text-gray-500 font-black">SAHARA GPT 4</span>
                        </div>
                        <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: '100%' }} className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]" />
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Chat Area */}
            <main className="flex-1 flex flex-col relative z-10">
                {/* Header - Improved alignment and harmony */}
                <header className={`h-20 flex items-center justify-between px-8 border-b border-white/5 bg-slate-900/20 backdrop-blur-md ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                    <div className={`flex items-center gap-5 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                            <Sparkles className="text-white" size={22} />
                        </div>

                        {/* Vertical Indicator Block */}
                        <div className="h-8 w-[2px] bg-gradient-to-b from-blue-500/50 to-transparent rounded-full" />

                        <div className="flex flex-col justify-center">
                            <h2 className={`text-xl font-extrabold text-white leading-tight ${language === 'ar' ? 'text-right' : 'text-left'}`}>{t('المساعد الذكي', 'AI Assistant')}</h2>
                            <p className={`text-[10px] text-blue-400 font-bold uppercase tracking-widest ${language === 'ar' ? 'text-right' : 'text-left'} mt-[-2px] opacity-80`}>Intelligence Hub</p>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button onClick={clearChat} className="p-2.5 rounded-xl bg-white/5 border border-white/5 hover:bg-rose-500/10 hover:text-rose-400 hover:border-rose-500/20 transition-all text-gray-400">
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
                                        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white relative">
                                            {t('أهلاً يا', 'Welcome,')} <span className="text-blue-400">{userName}</span>
                                        </h1>
                                    </div>
                                    <p className="text-gray-400 text-sm md:text-base max-w-lg mx-auto leading-relaxed font-bold">
                                        {t('أنا هنا لمساعدتك في تحليل بيانات مزارعك واتخاذ أفضل القرارات التقنية.', 'I am here to help you analyze your farm data and make the best technical decisions.')}
                                    </p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl px-4">
                                    <SuggestedPrompt language={language} text={t("أعطني تقريراً شاملاً عن أداء المزارع", "Give me a comprehensive report on farm performance")} onClick={sendMessage} />
                                    <SuggestedPrompt language={language} text={t("هل هناك مشاكل في جودة الهواء أو التبريد؟", "Are there issues with air quality or cooling?")} onClick={sendMessage} />
                                </div>
                            </motion.div>
                        ) : (
                            <div className="space-y-8 max-w-3xl mx-auto">
                                {messages.map((msg, idx) => (
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={`flex items-start gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                                    >
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-all ${msg.role === 'user' ? 'bg-blue-600 border-blue-400 text-white' : 'bg-slate-800 border-white/10 text-blue-400'}`}>
                                            {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
                                        </div>
                                        <div className={`p-5 rounded-2xl relative group ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-800/50 border border-white/5 text-gray-200 rounded-tl-none backdrop-blur-xl'}`}>
                                            <div className={`prose prose-invert prose-sm max-w-none ${language === 'ar' ? 'text-right' : 'text-left'} font-bold leading-relaxed`}>
                                                <ReactMarkdown>{msg.text}</ReactMarkdown>
                                            </div>
                                            <p className={`mt-3 text-[8px] font-black uppercase opacity-40 ${msg.role === 'user' ? (language === 'ar' ? 'text-left' : 'text-right') : (language === 'ar' ? 'text-right' : 'text-left')}`}>
                                                {new Date(msg.timestamp).toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                    </motion.div>
                                ))}
                                {loading && (
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center">
                                            <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                                        </div>
                                        <div className="flex gap-1.5 p-4 bg-slate-800/30 rounded-2xl border border-white/5">
                                            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" />
                                            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                                            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                                        </div>
                                    </div>
                                )}
                                <div ref={messagesEndRef} className="h-4" />
                            </div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Input Area - Redesigned as a glowing 'Khanah' */}
                <div className="p-6 lg:p-10 bg-gradient-to-t from-[#020617] to-transparent">
                    <div className="max-w-3xl mx-auto relative group">
                        {/* Subtle Outer Neon Glow */}
                        <div className="absolute -inset-1 bg-blue-500/10 rounded-[28px] blur-md opacity-0 group-focus-within:opacity-100 transition-opacity duration-500" />

                        <div className="relative flex items-center bg-slate-900/80 backdrop-blur-2xl border border-blue-500/30 rounded-[24px] p-2 shadow-[0_0_25px_rgba(0,122,255,0.1)] focus-within:shadow-[0_0_35px_rgba(0,122,255,0.2)] focus-within:border-blue-400 transition-all duration-300">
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
                                placeholder={t(`اكتب سؤالك هنا يا ${userName.split(' ')[0]}...`, `Write your question here, ${userName.split(' ')[0]}...`)}
                                className={`flex-1 bg-transparent border-none focus:ring-0 focus:outline-none outline-none text-white placeholder-gray-500/60 text-sm py-4 px-6 resize-none max-h-32 ${language === 'ar' ? 'text-right' : 'text-left'} font-bold transition-all`}
                            />

                            {/* Spacing Gap */}
                            <div className="w-4" />

                            <motion.button
                                whileHover={{ scale: 1.05, boxShadow: '0 0 20px rgba(59, 130, 246, 0.4)' }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => sendMessage()}
                                disabled={loading || !input.trim()}
                                className="w-12 h-12 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:grayscale transition-all flex items-center justify-center shrink-0"
                            >
                                <Send size={20} className={language === 'ar' ? 'rotate-180' : ''} />
                            </motion.button>
                        </div>

                        <div className="mt-4 flex items-center justify-center gap-6">
                            <div className="h-[1px] w-12 bg-gradient-to-r from-transparent to-blue-500/30" />
                            <span className="text-[9px] font-black text-blue-500/40 uppercase tracking-[0.4em]">Sahara GPT v4</span>
                            <div className="h-[1px] w-12 bg-gradient-to-l from-transparent to-blue-500/30" />
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Assistant;
