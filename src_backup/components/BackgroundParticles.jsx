import React from 'react';

const BackgroundParticles = () => (
    <div className="fixed top-0 left-0 w-full h-full z-[-1] pointer-events-none overflow-hidden bg-white dark:bg-[#0f172a] !bg-white dark:!bg-[#0f172a]">
        {/* Nebula/Glow Effects */}
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[120px] animate-pulse delay-1000"></div>

        {/* Floating Particles */}
        <div
            className="absolute rounded-full opacity-20 animate-float"
            style={{
                width: '300px',
                height: '300px',
                top: '10%',
                left: '10%',
                background: 'radial-gradient(circle, rgba(59, 130, 246, 0.15) 0%, transparent 70%)',
                animationDuration: '25s'
            }}
        />
        <div
            className="absolute rounded-full opacity-20 animate-float"
            style={{
                width: '250px',
                height: '250px',
                top: '60%',
                left: '70%',
                background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, transparent 70%)',
                animationDuration: '20s',
                animationDelay: '-5s'
            }}
        />
        <div
            className="absolute rounded-full opacity-20 animate-float"
            style={{
                width: '280px',
                height: '280px',
                top: '30%',
                left: '80%',
                background: 'radial-gradient(circle, rgba(59, 130, 246, 0.15) 0%, transparent 70%)',
                animationDuration: '30s',
                animationDelay: '-10s'
            }}
        />
        <div
            className="absolute rounded-full opacity-20 animate-float"
            style={{
                width: '220px',
                height: '220px',
                top: '70%',
                left: '20%',
                background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, transparent 70%)',
                animationDuration: '22s',
                animationDelay: '-15s'
            }}
        />
    </div>
);

export default BackgroundParticles;
