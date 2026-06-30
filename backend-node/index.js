import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import process from 'node:process';
import child_process from 'node:child_process';
import { Get_Project_Folder_Path } from './utils/get_project_folder_path.js';

const detached = Extract_Args([
    '--detach',
    '--detached',
    '--daemon',
    '--async',
    '--background',
    '--bg',
    '-bg',
]).length;

const log_file_path = Get_Project_Folder_Path('backend-data', detached ? 'detached.log' : 'server.log');

// Replace_Process_Output(log_file_path);

console.log('Writing logs to:', log_file_path);

if (detached) {
    console.log('Spawning detached process');
    console.log(' > node', ...process.argv.slice(1));
    await new Promise((resolve) => setTimeout(resolve, 200));
    const c = child_process.spawn(process.argv[0], process.argv.slice(1), {
        stdio: 'ignore',
        detached: true,
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    console.log(
        'Detached process',
        c?.pid ? 'spawned' : 'failed to spawn',
        c?.pid === undefined ? '' : c.pid,
    );
    c?.unref?.();
    await new Promise((resolve) => setTimeout(resolve, 150));
    process.exit(0);
}

import { host, port, url } from './lib/init.js';
import Get_Mime_Lookup_Record from './utils/get_mime_lookup_record.js';
import { once } from './utils/once.js';
import { Extract_Args } from './utils/extract_args.js';
import { Handle_Request_Upgrade } from './multiplayer/handle_request_upgrade.js';
// import { Replace_Process_Output } from './utils/replace_process_output.js';
import Get_Date_Time_String from './utils/get_date_time_string.js';

process.on('unhandledRejection', (reason, _promise) => {
    console.error('[FATAL] Unhandled promise rejection:', reason);
    if (reason instanceof Error) {
        console.error('[FATAL] Stack:', reason.stack);
    }
    process.exit(1);
});

process.on('uncaughtException', (err) => {
    console.error('[FATAL] Uncaught exception:', err);
    console.error('[FATAL] Stack:', err.stack);
    process.exit(1);
});

const stop_file_extension = process.platform === 'win32' ? '.bat' : '';
const stop_file_path = `${Get_Project_Folder_Path('backend-data', `stop${stop_file_extension}`)}`;
const stop_file_content = process.platform === 'win32'
    ? `taskkill /PID ${process.pid} /F\n`
    : `kill ${process.pid}\n`;

fs.mkdirSync(Get_Project_Folder_Path('backend-data'), { recursive: true });
fs.writeFileSync(stop_file_path, stop_file_content, 'utf-8');

const blocks_data_dir = Get_Project_Folder_Path('backend-data', 'blocks');
const blocks_data_file = Get_Project_Folder_Path('backend-data', 'blocks', 'ids.jsonl');
if (!fs.existsSync(blocks_data_file)) {
    const seed_blocks_file = Get_Project_Folder_Path('frontend', 'static', 'block-types', 'ids.jsonl');
    if (fs.existsSync(seed_blocks_file)) {
        fs.mkdirSync(blocks_data_dir, { recursive: true });
        fs.copyFileSync(seed_blocks_file, blocks_data_file);
        console.log('Seeded block data from', seed_blocks_file);
    }
}
fs.mkdirSync(Get_Project_Folder_Path('frontend', 'assets', 'blocks'), { recursive: true });

if (!host || !port) {
    console.log(
        'No host or port provided. The url param must be formatted like <host>:[port]',
    );
    process.exit(6);
}

console.log('Process', process.pid, 'binding to:', `http://${url}`, '...');

const mime_lookup = Get_Mime_Lookup_Record();
const project_root_path = Get_Project_Folder_Path();

async function Handle_Request(req, res) {
    const url = req.url.toLowerCase().startsWith('/3d-redstone-simulator')
        ? req.url.substring('/3d-redstone-simulator'.length) || '/'
        : req.url;
    if (
        req.method === 'GET' &&
    ['/', '/index.html'].includes(url)
    ) {
        return {
            path: 'index.html',
        };
    }
    if (req.method === 'GET' && url.includes('/favicon.ico')) {
        return {
            path: 'frontend/favicon.ico',
        };
    }
    if (req.method === 'GET' && (url.startsWith('/frontend/') || url.startsWith('/backend/data/'))) {
        return {
            path: url.substring(1),
        };
    }
    if (req.method === 'POST' && url === '/api/logs') {
        const body = [];
        req
            .on('data', (chunk) => {
                body.push(chunk);
            })
            .on('end', () => {
                const buffer = Buffer.concat(body);
                const client_log_file_path = Get_Project_Folder_Path('backend-data', 'client.log');
                fs.promises
                    .appendFile(client_log_file_path, buffer)
                    .then(() => {
                        once(48, () => [
                            '[W]',
                            'Written',
                            buffer.byteLength,
                            'bytes of log from client to',
                            client_log_file_path,
                        ]);
                    })
                    .catch((err) => {
                        once(50, () => [
                            '[W]',
                            'Failed writing',
                            buffer.byteLength,
                            'bytes to',
                            client_log_file_path,
                            err.stack,
                        ]);
                    });
                const text = buffer.toString('utf-8');

                text
                    .trim()
                    .split('\n')
                    .forEach((line) => {
                        console.log('[C]', line);
                    });
                res.writeHead(200);
                res.end();
            });
        return;
    }

    res.writeHead(200, {
        'Content-Type': 'text/plain',
    });
    res.end('Hello from the server!');
}

function Exec_Safe(...args) {
    for (const arg of args) {
        try {
            arg();
        } catch (_err) {
            /* ignore */
        }
    }
}

function OnRequest(req, res) {
    Handle_Request(req, res)
        .then((data) => {
            if (
                data &&
        typeof data === 'object' &&
        Object.keys(data).join(',') === 'path' &&
        typeof data.path === 'string' &&
        !data.path.includes('/../')
            ) {
                const q = data.path.indexOf('?');
                const target = path.join(project_root_path, data.path.substring(0, q === -1 ? data.path.length : q));
                if (!fs.existsSync(target)) {
                    console.log(
                        req.method,
                        req.url,
                        'Cannot serve file (not found):',
                        target,
                    );
                    return Exec_Safe(
                        () => res.writeHead(404, { 'Content-Type': 'text/plain' }),
                        () => res.end('Error: Could not find file'),
                    );
                }
                const dot = target.lastIndexOf('.');
                const type = mime_lookup[dot >= target.length - 6 ? target.substring(dot + 1) : ''] || 'text/plain';
                const stat = fs.statSync(target);
                const modified_time = Get_Date_Time_String(stat.mtimeMs);
                const etag = `${modified_time}|${stat.size}`;
                const if_none_match = req.headers['if-none-match'];
                const if_modified_since = req.headers['if-modified-since'];
                const headers = {
                    'Content-Type': type,
                    'Last-Modified': String(modified_time),
                    'ETag': etag,
                    'Cache-Control': 'public, max-age=3600, stale-while-revalidate=3600',
                };
                try {
                    const unmodified = if_none_match === etag || (if_modified_since && Math.floor(new Date(if_modified_since).getTime() / 1000) >= Math.floor(stat.mtime.getTime() / 1000));
                    if (req.method === 'HEAD' || !unmodified) {
                        headers['Content-Length'] = String(stat.size);
                    }
                    if (req.method === 'HEAD' || unmodified) {
                        console.log(unmodified ? 'Unmodified' : 'HEAD', `response for file: ${JSON.stringify(target)}`);
                        res.writeHead(unmodified ? 304 : 200, headers);
                        return res.end();
                    }
                } catch (error) {
                    console.log('Ignoring error in ETag or Last-Modified check:', error);
                }
                fs.promises
                    .readFile(target)
                    .then((buffer) => {
                        headers['Content-Length'] = String(buffer.byteLength);
                        return Exec_Safe(
                            () =>
                                res.writeHead(200, headers),
                            () => res.end(buffer),
                        );
                    })
                    .catch((err) => {
                        console.log(req.method, req.url, 'Failed');
                        console.error('Static request handling failed:', err);
                        Exec_Safe(
                            () => res.writeHead(500, { 'Content-Type': 'text/plain' }),
                            () => res.end(`${err.name}: ${err.message}`),
                        );
                    });
                return;
            }
            if (data !== undefined) {
                console.log('Handle request response:', data);
                throw new Error(
                    `Unexpected handle request response of type "${typeof data}"`,
                );
            }
            console.log(req.method, req.url, 'Finished');
            console.log('Request handled successfully');
        }).catch((err) => {
            console.log(req.method, req.url, 'Failed');
            console.error('Request handling failed:', err);
            Exec_Safe(
                () => res.writeHead(500, { 'Content-Type': 'text/plain' }),
                () => res.end(`${err.name}: ${err.message}`),
            );
        });
}

const server = http.createServer(OnRequest);

function OnUpgrade(request, socket, head) {
    const On_Error = (err) => {
        if (err === 'Socket from request ended') {
            console.log('[Noop] Socket from request ended', socket.writable ? '(still writable)' : socket.readable ? '(still readable)' : '');
            return;
        }
        if (!err) {
            console.log('Empty error argument on upgrade request error handler');
            return;
        }
        const arr = err instanceof Array ? err : [err];
        if (
            (arr.length === 1 || arr.length === 5) &&
      (arr[0] === 'Socket closed for service' ||
        arr[0] === 'Socket ended for service')
        ) {
            console.log('[Noop] Socket ended for service', socket.writable ? '(still writable)' : socket.readable ? '(still readable)' : '');
            return;
        }
        if (
            (arr.length === 1 || arr.length === 5) &&
      arr[0] instanceof Error &&
      arr[0].message === 'write after end'
        ) {
            console.log('Socket ended on write');
            return;
        }
        console.log('Received error on upgrade request error handler:', ...arr);
        try {
            const response = [
                'HTTP/1.1 400 Bad Request',
                'Content-Type: text/plain',
                'Connection: close',
                '',
                `400 Bad Request: ${arr
                    .map((err) =>
                        err instanceof Array
                            ? JSON.stringify(err.map((v, i) => ({ i, v })))
                            : err instanceof Error
                                ? err.stack
                                : typeof err === 'string'
                                    ? `Error message: ${err.length === 0 ? 'empty' : err}`
                                    : JSON.stringify(err),
                    )
                    .join(' ')}`,
            ].join('\r\n');
            socket.end(response);
        } catch (err) {
            console.error('Error sending upgrade error response:', err);
        }
    };
    Handle_Request_Upgrade(request, socket, head, On_Error)
        .then(() => {
            console.log('WebSocket upgrade succeeded');
        })
        .catch((err) => {
            if (err.handled) {
                console.log('WebSocket upgrade denied:', err.message);
                return;
            }
            console.log('Error in upgrade handler:', err);
            try {
                const response = [
                    'HTTP/1.1 500 Internal Server Error',
                    'Content-Type: text/plain',
                    'Connection: close',
                    '',
                    '500 Internal Server Error: Upgrade handler error:',
                    '',
                    err.stack,
                ].join('\r\n');
                socket.end(response);
            } catch (err) {
                console.error('Error sending upgrade response:', err);
            }
        });
}

server.on('upgrade', OnUpgrade);

server.on('error', (err) => {
    console.log('Failed to listen to host', host, 'on port', port, 'with error:');
    if (err['code'] === 'EADDRINUSE') {
        console.error(
            `Port ${port} is already in use (host: ${JSON.stringify(host)}).`,
        );
        process.exit(2);
    } else {
        console.error(err);
        process.exit(3);
    }
});

const portNum = parseInt(String(port));

function startServer(address) {
    server.listen(portNum, address, async () => {
        console.log(`Started listening successfully on ${address}:${port}`);
        const backend_files = await fs.promises.readdir(Get_Project_Folder_Path('backend-data'));
        for (const file of backend_files) {
            if (file === 'pid.txt' || file === 'server.pid' || /^pid-\d+-port-\d+\.log$/.test(file)) {
                try {
                    await fs.promises.unlink(Get_Project_Folder_Path('backend-data', file));
                    console.log('Removed file:', file);
                } catch (err) {
                    console.error('Failed to remove file:', file, err);
                }
            }
        }
        await fs.promises.writeFile(Get_Project_Folder_Path('backend-data', 'pid.txt'), `${process.pid} ${host}:${port}`, 'utf-8');
        const file_path = Get_Project_Folder_Path('backend-data', `pid-${process.pid}-port-${port}.log`);
        await fs.promises.writeFile(file_path, `Process ${process.pid} started listening to http://${host}:${port}/ on ${Get_Date_Time_String()} running from ${process.cwd()} with the following program arguments:\n${process.argv.join(' ')}\n`, 'utf-8');
    });
}

if (host === 'localhost') {
    startServer('127.0.0.1');
    const ipv6Server = http.createServer(OnRequest);
    ipv6Server.on('upgrade', OnUpgrade);
    ipv6Server.on('error', (err) => {
        if (err.code === 'EADDRINUSE' || err.code === 'EAFNOSUPPORT') {
            console.log('Could not start IPv6 listener (non-fatal):', err.code);
        } else {
            console.error('IPv6 listener error:', err);
        }
    });
    ipv6Server.listen(portNum, '::1');
} else {
    startServer(host);
}
