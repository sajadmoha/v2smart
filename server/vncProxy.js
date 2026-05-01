import { WebSocketServer } from 'ws';
import net from 'net';

export function startVNCProxy(server) {
    const wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (request, socket, head) => {
        const url = new URL(request.url, `http://${request.headers.host}`);
        if (url.pathname === '/vnc-proxy') {
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, request);
            });
        }
    });

    wss.on('connection', (ws, req) => {
        const url = new URL(req.url, `http://${req.headers.host}`);
        const targetIp = url.searchParams.get('ip');
        const targetPort = parseInt(url.searchParams.get('port'), 10);

        if (!targetIp || !targetPort) {
            console.error('VNC Proxy: Missing Target IP or Port');
            ws.close();
            return;
        }

        console.log(`🔌 VNC Proxy: Web Client connected. Bridging to VNC Server -> ${targetIp}:${targetPort}`);

        const tcpSocket = new net.Socket();

        tcpSocket.connect(targetPort, targetIp, () => {
            console.log(`✅ VNC Proxy: Successfully bridged to ${targetIp}:${targetPort}`);
        });

        // Forward binary data from VNC Server to Web Client
        tcpSocket.on('data', (data) => {
            if (ws.readyState === ws.OPEN) {
                ws.send(data);
            }
        });

        // Forward binary data from Web Client to VNC Server
        ws.on('message', (msg) => {
            if (!tcpSocket.destroyed) {
                tcpSocket.write(msg);
            }
        });

        ws.on('close', () => {
            console.log(`🔌 VNC Proxy: Web client disconnected from ${targetIp}:${targetPort}`);
            tcpSocket.destroy();
        });

        ws.on('error', (err) => {
            console.error(`❌ VNC Proxy: WebSocket Error on ${targetIp}:${targetPort}:`, err.message);
            tcpSocket.destroy();
        });

        tcpSocket.on('error', (err) => {
            console.error(`❌ VNC Proxy: TCP Error on ${targetIp}:${targetPort}:`, err.message);
            if (ws.readyState === ws.OPEN) ws.close();
        });

        tcpSocket.on('close', () => {
            console.log(`🔌 VNC Proxy: VNC Server closed connection ${targetIp}:${targetPort}`);
            if (ws.readyState === ws.OPEN) ws.close();
        });
    });
    
    console.log("🖥️  VNC WebSocket Proxy Engine Built & Armed");
}
