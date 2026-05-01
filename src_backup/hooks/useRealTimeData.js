import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import api from '../utils/api';

const SOCKET_URL = window.location.origin;

export const useRealTimeData = () => {
    const [data, setData] = useState(null);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        const token = localStorage.getItem('sahara_token');
        const socket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'], // Prioritize websocket
            auth: { token },
            reconnection: true,
            reconnectionAttempts: 10,
            reconnectionDelay: 1000,
            timeout: 20000
        });

        socket.on('connect', () => {
            setConnected(true);
            console.log('Connected to WebSocket');
        });

        socket.on('farmUpdate', (newData) => {
            if (newData && newData.farms) {
                setData(newData);
            }
        });

        socket.on('disconnect', () => {
            setConnected(false);
        });

        // Fallback Polling if WebSocket is stuck or no data
        const pollInterval = setInterval(async () => {
            // Use local check or functional update to avoid dependency on 'data'
            setData(currentData => {
                if (!currentData) {
                    api.get('/api/farms').then(res => {
                        const farms = res.data;
                        if (farms && farms.length > 0) {
                            setData({ farms });
                        }
                    }).catch(e => console.error("Polling fallback failed", e));
                }
                return currentData;
            });
        }, 5000);

        return () => {
            socket.disconnect();
            clearInterval(pollInterval);
        };
    }, []); // Empty dependency array means this runs once on mount

    return { data, connected };
};
