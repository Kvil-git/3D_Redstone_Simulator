// IMPORTS

import { setDebugInfo } from '../../foreground/DebugInfo.js';
import {
    Get_Player_Id,
    Get_Cookie_Id,
    Process_Server_Packet,
    flags,
    MultiplayerHandler,
    Get_Preferred_Socket_Type,
    Set_Preferred_Socket_Type,
    Set_Player_Id,
    Set_Cookie_Id,
    Set_Session_Id,
} from './MultiplayerHandler.js';

// CONSTANTS

const debug = true;
const verbose = false;

// MODULE-LEVEL VARIABLES

/** @type {undefined | WebSocket} */
let ws;

let close_reason = null;
let last_create_socket_start_time = null;
let last_error_time = null;
let last_close_time = null;
let is_socket_closed = false;

const response_resolve_record = {};

let is_starting_socket = false;

let is_first_large = true;
let reply_id = 0;

// PRIVATE FUNCTIONS

function _On_Socket_Close() {
    flags.connected = false;
}

function _Get_Websocket_Endpoint() {
    const protocol = window.location.hostname === 'localhost' ? 'ws' : 'wss';
    const host = window.location.host;
    return `${protocol}://${host}/3D-Redstone-Simulator`;
}

async function _Create_Socket() {
    let loop_count = 0;

    let elapsed_since_last_start;
    do {
        elapsed_since_last_start = last_create_socket_start_time
            ? new Date().getTime() - last_create_socket_start_time
            : NaN;
        debug && console.log('[D]', 'Previous start time is',
            isNaN(elapsed_since_last_start) ? 'not defined' : elapsed_since_last_start, 'ms old');
        if (isNaN(elapsed_since_last_start)) {
            debug && console.log('[D]', 'No previous start time, proceeding to create socket');
            break;
        }
        if (elapsed_since_last_start > 15_000) {
            debug && console.log('[D]', 'Previous start time is old:', elapsed_since_last_start,
                'ms, proceeding to create socket');
            break;
        }
        debug && console.log('[D]',
            'Previous start time is recent, waiting before retrying to create socket (loop count '
            + loop_count + ')');
        loop_count++;
        await new Promise((resolve) => setTimeout(resolve, 1000));
    // eslint-disable-next-line no-constant-condition
    } while (true);

    last_create_socket_start_time = new Date().getTime();

    if (MultiplayerHandler.playerId) {
        debug && console.log('[D]', 'Creating socket for player id:', MultiplayerHandler.playerId);
    } else {
        debug && console.log('[D]', 'No player ID found when creating socket (sending empty player id)');
    }
    debug && console.log('[D]', 'Creating websocket');
    return await _Create_Websocket();
}

async function _Create_Websocket() {
    return await new Promise((resolve, reject) => {
        const base = _Get_Websocket_Endpoint();
        const player_id = Get_Player_Id();
        const cookie_id = Get_Cookie_Id();
        if (player_id.startsWith('/')) {
            throw new Error('Cannot use player id for websocket');
        }
        debug && console.log('[D]', 'Using player id:', player_id);

        const url = `${base}/ws/${player_id}/${cookie_id ? cookie_id + '/' : ''}`;
        debug && console.log('[D]', 'Creating websocket to', url);
        ws = new WebSocket(url);
        ws.onerror = (err) => {
            if (err.target !== ws) {return;}
            is_socket_closed = true;
            console.log('Websocket error:', err);
            console.log('[D] WS readyState at error:', ws.readyState,
                '(0=CONNECTING, 1=OPEN, 2=CLOSING, 3=CLOSED)');
            console.log('[D] Error time:', new Date().getTime() - last_create_socket_start_time,
                'ms since start');
            _On_Socket_Close();
            reject(new Error('Failed to connect to websocket, switched to PHP socket'));
        };

        // @ts-ignore
        window['socket'] = window['ws'] = ws;
        window['messages'] = [];

        let resolved = false;
        const timeout_timer = setTimeout(() => {
            if (!resolved) {
                resolved = true;
                const message = 'Timeout while waiting for socket to initialize';
                debug && console.log('[D]', message);
                close_reason = new Error(message);
                reject(close_reason);
            }
        }, 7000);

        ws.addEventListener('timeout', (evt) => {
            is_socket_closed = true;
            _On_Socket_Close();
            clearTimeout(timeout_timer);
            const message = `Timeout event emitted for websocket ${
                evt && typeof evt['message'] === 'string'
                    ? evt['message']
                    : 'without message'
            } at phase ${evt.eventPhase} (${
                resolved ? 'after resolving' : 'before resolving'
            })`;
            debug && console.log('[D]', message);
            if (!resolved) {
                resolved = true;
                close_reason = new Error(message);
                reject(close_reason);
            }
        });

        ws.addEventListener('error', (evt) => {
            if (evt.target !== ws) {return;}
            if (evt?.eventPhase === 2) {
                console.log(
                    'Websocket was received by the listener but the communication failed',
                );
                // @ts-ignore
                console.log('Event',
                    ...([evt?.reason, evt?.cause, evt?.message].filter(Boolean)), evt);
            } else {
                console.log('Websocket error event:', evt);
            }
            is_socket_closed = true;
            _On_Socket_Close();
            clearTimeout(timeout_timer);
            const now = new Date().getTime();
            const message = `Error event emitted for websocket ${
                evt && typeof evt['message'] === 'string'
                    ? evt['message']
                    : 'without message'
            } at phase ${evt.eventPhase} (${
                resolved ? 'after resolving' : 'before resolving'
            }),  ${now - last_create_socket_start_time} ms since begining connection and ${
                now - last_error_time
            } ms since last error event`;
            last_error_time = new Date().getTime();
            debug && console.log('[D]', message);
            debug && console.log('[D]', 'Error event object:', evt);

            if (!resolved) {
                resolved = true;
                close_reason = new Error(message);
                reject(close_reason);
            }
        });

        ws.addEventListener('close', (evt) => {
            if (evt.target !== ws) {return;}
            console.log('Socket closed');
            console.log('[D] CloseEvent code:', evt.code,
                '(1005=no code, 1006=abnormal), reason:', evt.reason);
            setDebugInfo('Multiplayer', 'Disconnected');
            is_socket_closed = true;
            _On_Socket_Close();
            clearTimeout(timeout_timer);
            const now = new Date().getTime();
            const message = `Socket close event emitted ${
                now - last_create_socket_start_time
            } ms since begining connection, ${
                now - last_create_socket_start_time
            } ms since last connection start, ${
                now - last_close_time
            } ms since last connection close`;
            debug && console.log('[D]', message);
            close_reason = new Error(message);
            last_close_time = now;
            if (!resolved && reject) {
                debug && console.log('[D]', 'Resolving socket close event');
                resolved = true;
                reject(close_reason);
            }
        });

        ws.addEventListener('open', (evt) => {
            if (evt.target !== ws) {return;}
            debug && console.log('Web socket opened');
            clearTimeout(timeout_timer);
            if (resolved) {
                debug && console.log(
                    '[D]',
                    'Socket open event emitted but socket function has resolved already. Attempting to close socket.',
                );
                try {
                    is_socket_closed = true;
                    _On_Socket_Close && _On_Socket_Close();
                    ws.close();
                } catch (err) {
                    // Ignore
                }
                return;
            }
            is_socket_closed = false;
            // Delay to confirm nothing will fail
            setTimeout(() => {
                if (resolved) {
                    debug && console.log(
                        '[D]',
                        'Socket open timeout after open event emitted but socket function has resolved already. Attempting to close socket.',
                    );
                    try {
                        is_socket_closed = true;
                        _On_Socket_Close();
                        ws.close();
                    } catch (err) {
                        // Ignore
                    }
                    return;
                }
                resolved = true;
                resolve(ws);
            }, 250);
        });

        ws.addEventListener('message', (event) => {
            let obj;
            try {
                obj =
                    typeof event.data === 'string' && event.data[0] === '{'
                        ? JSON.parse(event.data)
                        : event.data;
            } catch (err) {
                debug && console.log('[D]', 'Failed to parse data from socket:', err.message);
                debug && console.log('[D]', 'Event data:', { data: event.data });
                ws.close();
                return;
            }
            window['messages'].push(obj);
            if (window['messages'].length > 32) {
                window['messages'].shift();
            }
            verbose && console.log('[V]', 'Received message:', obj);
            if (response_resolve_record[obj.responseId]) {
                verbose && console.log('[D]', 'Routed server packet to response');
                response_resolve_record[obj.responseId].resolve(obj);
                delete response_resolve_record[obj.responseId];
                return;
            }
            verbose && console.log('[D]', 'Routed server packet to process server event');
            Process_Server_Packet(obj);
        });
    });
}

// PUBLIC API

/**
 * Initializes the WebSocket connection to the server.
 * Creates a new socket if one isn't already being started.
 * Retries once on failure.
 * @returns {Promise<void>}
 */
export async function Initialize_Socket() {
    if (is_starting_socket) {
        throw new Error(
            'Cannot initialize socket because it is already being started',
        );
    }
    console.log('Starting socket init...');
    is_starting_socket = true;

    const attemptSocketCreation = async (isFirstCreation) => {
        try {
            ws = await _Create_Socket();
            console.log(isFirstCreation ? 'Socket init successfully' : 'Socket retry succeeded');
            is_starting_socket = false;
        } catch (err) {
            console.log(isFirstCreation
                ? 'Failed while initializing socket:'
                : 'Failed while retrying socket creation:');
            console.log(err);
            is_starting_socket = false;
            if (!isFirstCreation) {throw err;}
            await attemptSocketCreation(false);
        }
    };

    try {
        await attemptSocketCreation(true);
    } catch {
        console.log('Socket connection failed after retry');
    }

    if (!ws) {
        throw new Error('Unexpectedly missing socket after creation');
    }
}

/**
 * Sends an event object over the WebSocket connection.
 * If the socket is closed, attempts to restart it.
 * Supports waiting for a reply via replyId tracking.
 * @param {object} obj - The event object to send. Must have a `type` property.
 * @param {boolean} [wait_reply=false] - If true, returns a promise that resolves with the server's reply.
 * @returns {Promise<void|object>}
 */
export async function Send_Event(obj, wait_reply = false) {
    if (!obj.type) {
        throw new Error('Missing type in object');
    }
    if (!ws) {
        throw new Error('No socket connection stabilished to send event');
    }
    if (is_socket_closed && !is_starting_socket) {
        debug && console.log('[D]', 'Restarting socket');
        is_starting_socket = true;
        try {
            ws = await _Create_Socket();
            is_starting_socket = false;
        } catch (err) {
            debug && console.log('[D]', 'Failed while restarting socket:', err.stack);
            is_starting_socket = false;
            throw err;
        }
    }
    for (let i = 0; i < 30 && is_starting_socket; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (is_starting_socket || !ws || is_socket_closed) {
        throw new Error('No socket connection stabilished after restart');
    }
    return await new Promise((resolve, reject) => {
        try {
            if (wait_reply) {
                obj.replyId = reply_id;
                response_resolve_record[reply_id] = {
                    resolve,
                    time: new Date().getTime(),
                };
                reply_id++;
            }
            const text = JSON.stringify(obj);
            const length = text.length;
            if (length > 1500) {
                if (is_first_large) {
                    is_first_large = false;
                } else {
                    console.log('Sending', length);
                }
            }
            ws.send(text, wait_reply ? resolve : undefined);
            if (!wait_reply) {
                resolve();
            }
        } catch (err) {
            reject(err);
        }
    });
}
