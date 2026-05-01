import React from 'react';

const BackgroundParticles = () => (
    <div className="fixed top-0 left-0 w-full h-full z-[-1] pointer-events-none overflow-hidden bg-slate-50 dark:bg-[#020617] transition-colors duration-700">
        {/* Dynamic Aurora Gradients */}
        <div className="absolute -top-[20%] -left-[10%] w-[70%] h-[70%] bg-blue-400/20 dark:bg-blue-600/25 rounded-[100%] blur-[100px] animate-pulse dark:mix-blend-screen" style={{ animationDuration: '8s' }}></div>
        <div className="absolute top-[10%] -right-[20%] w-[60%] h-[60%] bg-teal-400/20 dark:bg-cyan-600/15 rounded-[100%] blur-[120px] animate-pulse dark:mix-blend-screen" style={{ animationDuration: '12s', animationDelay: '2s' }}></div>
        <div className="absolute -bottom-[20%] left-[20%] w-[80%] h-[80%] bg-blue-500/20 dark:bg-sky-600/25 rounded-[100%] blur-[150px] animate-pulse dark:mix-blend-screen" style={{ animationDuration: '10s', animationDelay: '4s' }}></div>

        {/* Subtle Cyber Grid (Only Dark Mode) */}
        <div className="absolute inset-0 hidden dark:block opacity-[0.15]"
            style={{
                backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px)',
                backgroundSize: '40px 40px',
                maskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)',
                WebkitMaskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)'
            }}
        ></div>

        {/* Ascending Particles */}
        {Array.from({ length: 15 }).map((_, i) => (
            <div
                key={i}
                className="absolute rounded-full bg-slate-400/30 dark:bg-cyan-400/40 animate-float"
                style={{
                    width: `${Math.random() * 4 + 2}px`,
                    height: `${Math.random() * 4 + 2}px`,
                    left: `${Math.random() * 100}%`,
                    top: `${Math.random() * 100}%`,
                    animationDuration: `${Math.random() * 10 + 15}s`,
                    animationDelay: `-${Math.random() * 20}s`,
                    boxShadow: '0 0 10px rgba(56, 189, 248, 0.3)'
                }}
            />
        ))}
    </div>
);

export default BackgroundParticles;
