import net from 'node:net';
import crypto from 'node:crypto';

function createHandler() {
    return (socket) => {
        let buf = '';
        console.log(`[WS-TEST] Client connected from ${socket.remoteAddress}:${socket.remotePort}`);

        socket.on('data', (chunk) => {
            const text = chunk.toString('binary');
            buf += text;
            console.log(`[WS-TEST] Received ${chunk.length} bytes: ${text.substring(0, 100)}`);

            const headerEnd = buf.indexOf('\r\n\r\n');
            if (headerEnd === -1) return;

            const headerSection = buf.substring(0, headerEnd);
            console.log(`[WS-TEST] Full request headers:\n${headerSection}`);

            const lines = headerSection.split('\r\n');
            const keyLine = lines.find(h => h.toLowerCase().startsWith('sec-websocket-key:'));
            if (!keyLine) {
                console.log('[WS-TEST] No WebSocket key found, sending 400');
                socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
                socket.end();
                return;
            }

            const key = keyLine.split(':')[1].trim();
            const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
            console.log(`[WS-TEST] Key: ${key}, Accept: ${accept}`);

            const response = 'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\nServer: ws-test-server\r\nDate: ' + new Date().toUTCString() + '\r\n\r\n';
            console.log(`[WS-TEST] Sending 101 response (${response.length} bytes)`);
            socket.write(response);
            console.log('[WS-TEST] Upgrade complete, waiting for WebSocket frames...');

            socket.on('data', (frameData) => {
                console.log(`[WS-TEST] WebSocket frame: ${frameData.length} bytes, first byte: ${frameData[0].toString(2).padStart(8, '0')}`);
            });
        });

        socket.on('end', () => {
            console.log(`[WS-TEST] Client ${socket.remoteAddress}:${socket.remotePort} ended connection`);
        });

        socket.on('close', (hadError) => {
            console.log(`[WS-TEST] Client ${socket.remoteAddress}:${socket.remotePort} closed (hadError: ${hadError})`);
        });

        socket.on('error', (err) => {
            console.log(`[WS-TEST] Socket error: ${err.message}`);
        });
    };
}

const wss4 = net.createServer(createHandler());
wss4.listen(9090, '127.0.0.1', () => {
    console.log('[WS-TEST] Standalone WebSocket server listening on 127.0.0.1:9090');
});

const wss6 = net.createServer(createHandler());
wss6.listen(9090, '::1', () => {
    console.log('[WS-TEST] Standalone WebSocket server also listening on [::1]:9090');
    console.log('[WS-TEST] Ready to accept connections from Firefox!');
});
