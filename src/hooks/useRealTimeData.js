import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import api from '../utils/api';

const SOCKET_URL = window.location.origin;

// Singleton pattern variables
let globalSocket = null;
let subscribers = new Set();
let sharedData = null;
let isConnected = false;
let pollingInterval = null;

const notifySubscribers = () => {
    subscribers.forEach(callback => callback(sharedData, isConnected));
};

const initializeGlobalConnection = () => {
    if (globalSocket) return;

    const token = localStorage.getItem('sahara_token');
    globalSocket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'], // Prioritize websocket
        auth: { token },
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        timeout: 20000
    });

    globalSocket.on('connect', () => {
        isConnected = true;
        console.log('Connected to WebSocket (Singleton)');
        notifySubscribers();
    });

    globalSocket.on('farmUpdate', (newData) => {
        if (newData && newData.farms) {
            sharedData = newData;
            notifySubscribers();
        }
    });

    globalSocket.on('disconnect', () => {
        isConnected = false;
        notifySubscribers();
    });

    // Fallback Polling if WebSocket is stuck or no data arrived initially
    pollingInterval = setInterval(async () => {
        if (!sharedData) {
            api.get('/api/farms').then(res => {
                const farms = res.data;
                if (farms && farms.length > 0) {
                    sharedData = { farms };
                    notifySubscribers();
                }
            }).catch(e => console.error("Polling fallback failed", e));
        }
    }, 15000); // 15 seconds instead of 5 to reduce server load
};

export const useRealTimeData = () => {
    const [data, setData] = useState(sharedData);
    const [connected, setConnected] = useState(isConnected);

    useEffect(() => {
        if (!globalSocket) {
            initializeGlobalConnection();
        }

        const callback = (newData, newConnected) => {
            setData(newData);
            setConnected(newConnected);
        };

        subscribers.add(callback);

        // Ensure state is updated after connecting
        callback(sharedData, isConnected);

        return () => {
            subscribers.delete(callback);
            // We intentionally do not destroy the shared globalSocket when a component unmounts
        };
    }, []);

    return { data, connected };
};

// Export raw globals for things like AppContext that just want socket events
export const getGlobalSocket = () => {
    if (!globalSocket) initializeGlobalConnection();
    return globalSocket;
};

