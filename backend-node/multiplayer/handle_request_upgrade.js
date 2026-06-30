import fs from 'fs';
import crypto from 'node:crypto';
import { index as index2 } from './packets/index.js';
import Get_Date_Time_String from '../utils/get_date_time_string.js';
import path from 'node:path';
import { Get_Project_Folder_Path } from '../utils/get_project_folder_path.js';

const debug = true;
const write_packet_log = false;
write_packet_log && fs.writeFileSync('packet.log', '', 'utf8');
async function index(input, ctx, count, pings) {
    if (typeof input !== 'object' || input === null) {
        console.log('Invalid input to index:', input);
        process.exit(155);
    }
    const output = await index2(input, ctx, count, pings);
    if (output && !output.type) {
        output.type = input.type;
    }
    const [a, b] = [input, output || {}].map(o => {
        const keys = Object.keys(o || {}).sort().filter(k => !k.startsWith('_') && !['time', 'responseId', 'replyId', 'type'].includes(k));
        keys.unshift('replyId');
        keys.unshift('type');
        return keys.map((k) => `${k}=${JSON.stringify(o[k])}`).join('\t');
    });
    write_packet_log && fs.appendFileSync('packet.log', count + ' < ' + a + '\n', 'utf8');
    write_packet_log && fs.appendFileSync('packet.log', count + ' > ' + b + '\n', 'utf8');
    return output;
}


// Generate the Sec-WebSocket-Accept key
function Generate_Accept_Key(key) {
    const magic_string = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
    return crypto
        .createHash('sha1')
        .update(key + magic_string)
        .digest('base64');
}
let autoload_count = 0;
const autoload_delay = 100;
let autoload_tmr;
let context_list = [];
const autoload_data = {};
async function Autoload_Tick() {
    try {
        autoload_count++;
        const targets = ['frontend/autoload.js'];
        let changed = false;
        for (const target of targets) {
            const target_path = Get_Project_Folder_Path(target);
            const stat = await fs.promises.stat(target_path);
            const mtime = Get_Date_Time_String((Math.floor(stat.mtime.getTime() / 1000)) * 1000);
            const etag = `${target}|${mtime}|${stat.size}`;
            if (!autoload_data[target]) {
                autoload_data[target] = {};
            }
            if (autoload_data[target] && autoload_data[target].etag === etag) {
                autoload_data[target].changed = false;
                continue;
            }
            autoload_data[target].etag = etag;
            autoload_data[target].changed = true;
            autoload_data[target].mtime = mtime;
            autoload_data[target].text = await fs.promises.readFile(target_path, 'utf-8');
            changed = true;
        }
        const now = Math.floor(new Date().getTime() / 1000);
        if (!autoload_data.time) {
            autoload_data.time = now;
            changed = true;
        }
        if (!changed) {
            return;
        }
        autoload_data.time = now;
        const all = targets.map(target => [target, autoload_data[target].text, autoload_data[target].changed]);
        const data = Object.fromEntries(all);
        const etag = all.map(a => autoload_data[a[0]].etag).join(',');
        for (const context of context_list) {
            if (!context.autoloadStart) {
                context.autoloadStart = now;
            }
            if (now - context.autoloadStart < 2000) {
                continue;
            }
            if (context.autoloadEtag === etag) {
                continue;
            }
            context.autoloadEtag = etag;
            context.send({
                type: 'autoload',
                prefix: '/3D-Redstone-Simulator/',
                data,
                etag,
            });
        }
        if (autoload_count > 20) {
            autoload_count = 0;
            clearInterval(autoload_tmr);
            autoload_tmr = null;
            if (!context_list.length) {
                return;
            }
            if (!autoload_tmr) {
                console.log('Restarting autoload timer');
                autoload_tmr = setInterval(Autoload_Tick, 500);
            }
        }
    } catch (err) {
        console.error('Autoload tick error:', err);
    }
}

/**
 * @param {http.IncomingMessage} req
 * @param {stream.Duplex} socket
 * @param {buffer.Buffer} head
 * @param {(err: Error | Event | string | boolean | any[]) => void} error
 * @returns {Promise<void>}
 */
export async function Handle_Request_Upgrade(req, socket, head, error) {
    if (!autoload_tmr) {
        autoload_tmr = setInterval(Autoload_Tick, autoload_delay);
    }
    let watch_dog = null;
    debug && console.log('Upgrade request received');
    debug && console.log('Upgrade request headers:', req.headers);
    debug && console.log('Upgrade request head:', head);

    const context = {
        player_id: '',
        entity_id: '',
        player: null,
        entity: null,
        send: async () => { console.log('Context send function called, but not implemented'); },
    };
    const Cleanup_Context = () => {
        const keys = ['player', 'entity', 'player_id', 'entity_id', 'send'].filter(key => {
            if (!context[key]) {
                return false;
            }
            delete context[key];
            return true;
        });
        debug && keys.length && console.log('Cleaned up context keys:', keys);
        return keys;
    };

    context_list.push(context);

    let _processing = 0;
    let packets = 0;
    let pings = 0;

    globalThis.socket = socket;

    let has_processed_close = null;

    socket.on('close', (evt) => {
        context_list = context_list.filter(c => c !== context);
        debug && console.log('Socket close event', evt?.code || '(no code)', evt?.reason || '(no reason)');
        if (has_processed_close === false) {
            console.log('[Socket] Sending close packet at 159');
            has_processed_close = true;
            const result = index(
                { type: 'close', variant: 'socket', player_id: context.player_id, entity_id: context.entity_id },
                context,
                packets,
                pings,
            );
            if (result instanceof Promise) {
                result.catch((err) => console.log('Failed to process close event:', err));
            }
            Cleanup_Context();
        }
        error([
            `Socket closed for service`,
            evt?.reason,
            evt?.message,
            evt?.cause,
            evt,
        ]);
    });

    socket.on('error', (err) => {
        context_list = context_list.filter(c => c !== context);
        if (has_processed_close === false) {
            console.log('[Socket] Sending close packet at 184');
            has_processed_close = true;
            const result = index(
                { type: 'close', variant: 'error', error: err, player_id: context.player_id, entity_id: context.entity_id },
                context,
                packets,
                pings,
            );
            if (result instanceof Promise) {
                result.catch((err) => console.log('Failed to process close event:', err));
            }
            Cleanup_Context();
        }
        debug && console.log('Socket error event:', err);
        error(err);
    });

    socket.on('end', () => {
        debug && console.log('Socket end event, writable:', socket.writable, 'readable:', socket.readable);
        context_list = context_list.filter(c => c !== context);
        if (has_processed_close === false) {
            //console.log("[Socket] Sending close packet");
            has_processed_close = true;
            const result = index(
                { type: 'close', variant: 'end', player_id: context.player_id, entity_id: context.entity_id },
                context,
                packets,
                pings,
            );
            if (result instanceof Promise) {
                result.catch((err) => console.log('Failed to process close event:', err));
            }
            error(`Socket from request ended`);
        }
    });

    if (req.headers['upgrade'] !== 'websocket') {
        debug && console.log('Socket invalid header:', req.headers['upgrade']);
        const err = new Error('WebSocket connection failed: Upgrade header invalid');
        error(err);
        err.handled = true;
        throw err;
    }

    const accept = req.headers['sec-websocket-key'];
    if (!accept) {
        debug && console.log('Socket missing accept header:', accept);
        const err = new Error(
            'WebSocket connection failed: Sec-WebSocket-Key header missing',
        );
        error(err);
        err.handled = true;
        throw err;
    }

    const Watch_Dog_Handler = () => {
        debug && console.log('WebSocket watch_dog timeout, checking socket health');
        if (watch_dog) {
            clearTimeout(watch_dog);
            watch_dog = null;
        }
        if (!socket || socket.destroyed) {
            debug && console.log('Socket is destroyed, closing connection');
            socket.end();
            return;
        }
        // Send a ping frame to check socket health
        debug && console.log('Sending WebSocket ping to check health');
        const ping_frame = Buffer.from([0b10001001, 0x00]); // FIN + Ping opcode, no payload
        socket.write(ping_frame);

        watch_dog = setTimeout(Watch_Dog_Handler, 8000);
        return;
    };

    let last_send_buffer;
    const Send_Socket = (output) => {
        if (watch_dog) {
            clearTimeout(watch_dog);
            watch_dog = null;
        }
        // socket.write(ping_frame);
        watch_dog = setTimeout(Watch_Dog_Handler, 8000);
        debug && console.log('Sending WebSocket data:', output);
        try {
            if (typeof output === 'string') {
                debug && console.log('Socket send invalid output type:', JSON.stringify(typeof output));
                throw new Error(`Invalid output type: ${JSON.stringify(typeof output)}`);
            }
            if (typeof output === 'function') {
                debug && console.log('Socket invalid output');
                throw new Error(`Invalid output type: ${typeof output}`);
            }
            if (typeof output.time !== 'number' && output.time !== undefined) {
                debug && console.log('Socket send invalid output time:', JSON.stringify(typeof output));
                throw new Error(`Invalid output type: ${JSON.stringify(typeof output)}`);
            }
            debug && console.log('Sending to client:', output);
            if (output && typeof output === 'object') {
                Debug_Add_Write(output, 'server');
                const parts = [];
                const list = Object.keys(output).filter(k => !k.startsWith('_') && k !== 'time');
                list.unshift('time');
                for (let i = 0; i < list.length; i++) {
                    const key = list[i];
                    if (output[key] === undefined) {
                        continue;
                    }
                    try {
                        parts.push(`${JSON.stringify(key)}:${JSON.stringify(output[key])}`);
                    } catch (err) {
                        console.log(
                            'Failed to stringify event key:',
                            key,
                            'of event:',
                            output,
                        );
                        console.log('Error:', err);
                        try {
                            parts.push(
                                `${JSON.stringify(`_${key}`)}:${JSON.stringify({
                                    error: err.message,
                                    stack: err.stack,
                                })}`,
                            );
                        } catch (_ignored) {
                            // ignore
                        }
                    }
                }
                output = `{${parts.join(',')}}`;
            }
            const plain_text = output && typeof output === 'object'
                ? JSON.stringify(output)
                : typeof output === 'string'
                    ? output
                    : String(output);

            const response_buffer = Buffer.from(
                plain_text,
                'utf8',
            );

            const payload_length = response_buffer.byteLength;
            if (last_send_buffer && last_send_buffer.byteLength === payload_length) {
                let i;
                for (i = 0; i < last_send_buffer.byteLength; i++) {
                    if (last_send_buffer[i] !== response_buffer[i]) {
                        break;
                    }
                }
                if (i === last_send_buffer.byteLength) {
                    throw new Error(`WebSocket data not changed, not sending: ${JSON.stringify(response_buffer.toString('utf8'))}`); // Prevent sending identical data
                }
            }
            last_send_buffer = response_buffer;
            let header;
            if (payload_length <= 125) {
                header = Buffer.from([0b10000001, payload_length]);
            } else if (payload_length <= 65535) {
                header = Buffer.alloc(4);
                header[0] = 0b10000001;
                header[1] = 126;
                header.writeUInt16BE(payload_length, 2);
            } else {
                header = Buffer.alloc(10);
                header[0] = 0b10000001;
                header[1] = 127;
                header.writeBigUInt64BE(BigInt(payload_length), 2);
            }

            const buffer = Buffer.concat([header, response_buffer]);

            //debug && console.log("WebSocket payload has", payload_length, "bytes and frame has", buffer.byteLength, "bytes");

            //debug && payload_length < 64 && console.log("WebSocket sending:", buffer);

            // console.log("Sending buffer:", buffer);
            socket.write(buffer);
        } catch (err) {
            console.error('Error sending WebSocket data:', err);
            console.log('Payload:', output);
            return error('WebSocket data send failed');
        }
    };

    // @ts-ignore
    context.send = Send_Socket;

    const pending = {
        size: 0,
        received: 0,
        length: 0,
        parts: [],
        mask: Buffer.alloc(4),
    };

    const dataid = 'aa'; // Math.floor(Math.random() * 0xFFFFFFFF).toString(16).padStart(8, '0').substring(3, 3 + 4);
    const data_ws_folder = Get_Project_Folder_Path('backend-data', `ws-${dataid}`);
    fs.mkdirSync(data_ws_folder, { recursive: true });

    let last_debug_object;
    const Debug_Add_Write = (debugInput, direction) => {
        if (last_debug_object === debugInput) {
            return;
        }
        // last_debug_object = debugInput;
        if (typeof debugInput === 'string') {
            console.log('WebSocket', direction, 'data:', debugInput.length);
        } else if (typeof debugInput === 'object') {
            console.log('WebSocket', direction, 'object:', debugInput);
        }
        data_ws_folder && fs.appendFileSync(path.join(data_ws_folder, `ws.log`), `${Get_Date_Time_String(Date.now(), NaN, false, true)} ${direction} ${typeof debugInput === 'string' ? debugInput : JSON.stringify(debugInput)}\n`);
    };

    socket.on('data', (buffer) => {
        if (watch_dog) {
            clearTimeout(watch_dog);
            watch_dog = null;
        }
        let input;
        let output;
        let message;
        debug &&
      console.log('Received websocket data with', buffer.byteLength, 'bytes');

        try {
            if (pending?.size) {
                const payload = buffer.slice(0, Math.min(buffer.byteLength, pending.size));
                // Unmask the payload
                for (let i = 0; i < payload.byteLength; i++) {
                    payload[i] = payload[i] ^ pending.mask[(pending.received + i) % 4];
                }
                pending.received += payload.byteLength;
                pending.parts.push(payload.toString('utf8'));
                pending.size -= payload.byteLength;
                if (pending.size > 0) {
                    console.log('Unfinished partial message');
                    return;
                }
                // console.log('Finished partial message', pending.parts);
                message = pending.parts.join('');
            } else {
                if (packets === 0 || packets === 1) {
                    const masked = (buffer[1] & 0b10000000) >> 7;
                    if (masked !== 1) {
                        debug && console.log("Warning: Client didn't mask data");
                    } else {
                        debug && console.log('WebSocket client masked data as expected');
                    }
                }

                const opcode = buffer[0] & 0b00001111;

                debug && console.log('Op code:', opcode, `(${opcode.toString(16)})`);

                if (opcode === 0x9) {
                    // Ping frame received, respond with Pong
                    pings++;
                    debug && console.log('Ping frame received, sending Pong');
                    const pong_frame = Buffer.from([0b10001010, 0x00]); // FIN + Pong opcode, no payload
                    socket.write(pong_frame);
                    return;
                }
                if (opcode === 0x8) {
                    // Close frame received
                    console.log('Close frame received, closing connection');
                    socket.end();
                    input = { type: 'close', player_id: context.player_id, entity_id: context.entity_id };
                } else {
                    packets++;

                    // Basic WebSocket frame parsing (text only)
                    const _fin = (buffer[0] & 0b10000000) >> 7;
                    let payload_length = buffer[1] & 0b01111111;

                    let masking_key_start = 2;
                    if (payload_length === 126) {
                        payload_length = buffer.readUInt16BE(2);
                        masking_key_start = 4;
                    } else if (payload_length === 127) {
                        console.log('Payload too long (might fail to connect)');
                        payload_length = buffer.readBigUInt64BE(2);
                        masking_key_start = 10;
                    }
                    const masking_key = buffer.slice(masking_key_start, masking_key_start + 4);
                    const payload_start = masking_key_start + 4;
                    const payload = buffer.slice(
                        payload_start,
                        payload_start + Number(payload_length),
                    );
                    if (pending.size <= 0) {
                        const missing = payload_length - payload.byteLength;
                        if (missing > 0) {
                            pending.size = missing;
                            // console.log("Payload too long:",pending.size," bytes pending (partial request)");
                        }
                    }
                    // Unmask the payload
                    for (let i = 0; i < payload.length; i++) {
                        payload[i] = payload[i] ^ masking_key[i % 4];
                    }
                    message = payload.toString('utf8');
                    if (pending.size) {
                        pending.mask[0] = masking_key[0];
                        pending.mask[1] = masking_key[1];
                        pending.mask[2] = masking_key[2];
                        pending.mask[3] = masking_key[3];
                        pending.received = payload.length;
                        pending.length = payload_length;
                        pending.parts = [message];
                        pending.size = pending.length - pending.received;
                        return;
                    }
                }
            }
            if (!input && message) {
                const json_type = { '{}': 'object', '[]': 'array', '""': 'string' }[
                    message[0] + message[message.length - 1]
                ];
                if (json_type) {
                    try {
                        input = JSON.parse(message);
                        debug && console.log('Parsed JSON:', input);
                        if (
                            !input.type &&
              typeof input?.t === 'string' &&
              input?.t[0] !== '2'
                        ) {
                            input.type = input.t;
                            delete input.t;
                        }
                    } catch (err) {
                        console.error('Failed to parse JSON:', err);
                        output = { type: 'error', message: 'Invalid JSON format' };
                    }
                } else {
                    input = message.trim().substring(0, 16).includes('Error')
                        ? { type: 'error', message }
                        : { type: 'string', text: message };
                }
                if (!input.type || input.type === 'string') {
                    if (input?.type === 'string' && input?.text?.includes('AAAAAA')) {
                        console.log('Ignoring special string packet:', input);
                        return;
                    }
                    console.error('Ignoring invalid packet type:', input);
                    output = {
                        type: 'error',
                        message: 'Invalid packet type',
                        responseId: input?.replyId,
                    };
                }
            }
            if (!message && !input) {
                debug && console.log('No message or input received');
                return;
            }
            if (output) {
                debug && console.log('Skipping _processing due to prior error');
            } else {
                _processing++;
                try {
                    debug && console.log('Processing packet:', input);
                    if (input?.type === 'setup' && has_processed_close === null) {
                        has_processed_close = false;
                    }
                    output = index(input, context, packets, pings);
                    if (input?.type === 'close' && has_processed_close === false) {
                        has_processed_close = true;
                        context_list = context_list.filter(c => c !== context);
                        Cleanup_Context();
                    }
                    if (input.type === 'setup' && context?.player?.id) {
                        context.player_id = context.player.id;
                        // @ts-ignore
                        context.send = Send_Socket;
                    }
                } catch (err) {
                    console.log('Request handler error:', err);
                    console.log('        input:', input);
                    console.log('        context:', context);
                    output = {
                        type: 'error',
                        message: err.message,
                        stack: err.stack,
                        cause: err.cause,
                        code: err.code,
                    };
                }
            }
            if (output && output instanceof Promise) {
                output
                    .then((result) => {
                        if (input.type === 'setup' && context?.player?.id && context.player_id !== context?.player?.id) {
                            context.player_id = context.player.id;
                            // @ts-ignore
                            context.send = Send_Socket;
                        }
                        _processing--;
                        output = result;
                        if (
                            output &&
              typeof output === 'object' &&
              typeof input?.replyId === 'number' &&
              output.responseId === undefined
                        ) {
                            output.responseId = input.replyId;
                        }
                        if (output === undefined && !input.replyId) {
                            return;
                        }
                        return Send_Socket(output);
                    }).catch((err) => {
                        console.error('Failed _processing packet of type', input?.type, 'with error:', err);
                        console.log('        input:', input);
                        _processing--;
                        output = {
                            type: 'error',
                            message: err.message,
                            stack: err.stack,
                            cause: err.cause,
                            code: err.code,
                            responseId: input?.replyId,
                        };
                        return Send_Socket(output);
                    });
                return;
            }
            _processing--;
            if (
                output &&
        typeof output === 'object' &&
        input?.replyId &&
        !output.responseId
            ) {
                output.responseId = input.replyId;
            }
            if (output === undefined && !input.replyId) {
                return;
            }
            return Send_Socket(output);
        } catch (err) {
            console.error('Error _processing WebSocket data:', err);
            return error('WebSocket data _processing failed');
        }
    });

    try {
        const accept_key = Generate_Accept_Key(accept);
        debug && console.log('Generated accept key:', accept_key);
        const response = 'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept_key + '\r\n\r\n';
        debug && console.log('Response bytes (hex):', Buffer.from(response, 'utf-8').toString('hex'));

        socket.write(response);

        debug && console.log('WebSocket switching protocol header sent');
    } catch (err) {
        console.error('Error during WebSocket handshake:', err);
        const e = new Error('WebSocket handshake failed');
        e.handled = true;
        error(e);
        throw e;
    }
}
