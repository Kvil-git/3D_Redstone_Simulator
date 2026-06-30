import path from 'path';
import fs from 'fs';
import process from 'process';
import child_process from 'child_process';

const log_starts = true;
const log_errors = true;
const log_reads = false;
const log_writes = true;

const print_before_fs_operations = '';
const print_after_fs_operations = '';
const create_parent_folder_on_file_write_enoent = true;
const return_undefined_on_enoent_read = true;
const return_undefined_on_enoent_stat = true;

const Format_Log = (prefix = '', path = '', ...args) =>
    console.log(`\x1b[92m${prefix}\x1b[0m \x1b[36m${path}\x1b[0m`, ...args);

const start_log = !log_starts
    ? () => {}
    : (prefix = '', path = '', ...args) => Format_Log(prefix, path, ...args);

const error_log = !log_errors
    ? () => {}
    : (prefix = '', path = '', ...args) =>
        Format_Log(
            prefix,
            path,
            typeof args[0] === 'string' ? `\x1b[31m${args[0]}\x1b[0m` : args[0],
            ...args.slice(1),
        );

/**
 * @param {any} file_path
 * @param {boolean} asRelative
 * @returns {string}
 */
function Local_Normalize_File_Path(file_path, asRelative = true) {
    if (file_path === null || file_path === undefined) {
        throw new Error(
            `Unexpected file system path argument: ${JSON.stringify(file_path)}`,
        );
    }
    if (typeof file_path !== 'string') {
        throw new Error(
            `Unexpected file system path argument type: ${JSON.stringify(
                typeof file_path,
            )}`,
        );
    }
    if (file_path.length === 0) {
        throw new Error(`Invalid empty file system path (0 characters)`);
    }
    const disallowed_chars = file_path
        .split('')
        .filter((f) => '\\*?"<>|'.includes(f))
        .join('');
    if (disallowed_chars) {
        throw new Error(
            `Invalid file system path with disallowed characters ${JSON.stringify(
                disallowed_chars,
            )} at ${JSON.stringify(file_path)}`,
        );
    }
    file_path = path.resolve(file_path).replace(/\//g, '/');
    const disallowed_substr = ['undefined', 'null', 'NaN'].find(
        (bad) =>
            file_path.includes(`/${bad}/`) ||
      file_path.includes(`/${bad}.`) ||
      file_path.includes(`/${bad}-`) ||
      file_path.endsWith(`.${bad}`) ||
      file_path.endsWith(`/${bad}`),
    );
    if (disallowed_substr) {
        throw new Error(
            `Path contains disallowed substring ${JSON.stringify(
                disallowed_substr,
            )} at ${JSON.stringify(file_path)}`,
        );
    }
    if (!asRelative) {
        return file_path;
    }
    const cwd = process.cwd().replace(/\//g, '/');
    if (file_path.startsWith(`${cwd}/`)) {
        return `.${file_path.substring(cwd.length)}`;
    }
    if (
        [`${cwd}`, `${cwd}/`, `${cwd}/.`, `${cwd}/./`, `${cwd}/./.`].includes(
            file_path,
        )
    ) {
        return file_path.endsWith('/') ? './' : '.';
    }
    return file_path;
}

export default function Replace_Fs() {
    // @ts-ignore
    globalThis.fs = fs;
    // @ts-ignore
    globalThis.path = path;
    // @ts-ignore
    globalThis.child_process = child_process;

    /** @type {any} */
    const cache = Replace_Fs;

    if (cache['_init']) {
        return;
    }

    const methods = {
        _ws: fs.writeFileSync,
        _as: fs.appendFileSync,
        _rs: fs.readFileSync,
        _ss: fs.statSync,

        _w: fs.promises.writeFile,
        _a: fs.promises.appendFile,
        _r: fs.promises.readFile,
        _s: fs.promises.stat,
    };

    cache['_init'] = methods;

    fs.writeFileSync = Wrap_Sync_Fs_Op.bind(fs, methods._ws);
    fs.appendFileSync = Wrap_Sync_Fs_Op.bind(fs, methods._as);
    fs.readFileSync = Wrap_Sync_Fs_Op.bind(fs, methods._rs);

    fs.promises.writeFile = Wrap_Async_Fs_Op.bind(fs.promises, methods._w);
    fs.promises.appendFile = Wrap_Async_Fs_Op.bind(fs.promises, methods._a);
    fs.promises.readFile = Wrap_Async_Fs_Op.bind(fs.promises, methods._r);

    try {
    // @ts-ignore
        fs.statSync = Wrap_Sync_Fs_Op.bind(fs, methods._ss);
    } catch (err) { /* ignore */ }
    try {
    // @ts-ignore
        fs.promises.stat = Wrap_Async_Fs_Op.bind(fs.promises, methods._s);
    } catch (err) { /* ignore */ }

    const ls = log_starts;
    const le = log_errors;

    function Parse_Fs_Op(method, file_path, ...args) {
        const self = method.name.includes('Sync') ? fs : fs.promises;
        const id = `[fs.${self === fs.promises ? 'promises.' : ''}${method.name}]`;
        const is_read = method === methods._rs || method === methods._r;
        const is_write = method === methods._ws || method === methods._w;
        const is_append = method === methods._as || method === methods._a;
        const is_stat = method === methods._s || method === methods._ss;
        file_path = Local_Normalize_File_Path(file_path);
        const exists = fs.existsSync(file_path);
        const parent_exists = fs.existsSync(path.dirname(file_path));
        print_before_fs_operations && process.stdout.write(print_before_fs_operations);

        if (args[0] && (ls || le) && (is_write || is_append)) {
            if (typeof args[0] !== 'string' && !(args[0] instanceof Buffer)) {
                throw new Error(
                    `Unexpected ${is_write ? 'write' : 'append'} argument of type "${typeof args[0]}"`,
                );
            }
        }

        if ((!is_read || log_reads) && (!is_write || log_writes) && log_starts) {
            start_log(
                id,
                file_path,
                exists && is_append
                    ? '(appending)'
                    : exists && is_write
                        ? '(overwritting)'
                        : exists
                            ? '(exists)'
                            : (is_write || is_append) && parent_exists
                                ? '(will be created)'
                                : parent_exists
                                    ? '(does not exist)'
                                    : '(parent does not exist)',
                is_read && typeof args[0] === 'string'
                    ? `(${args[0]})`
                    : !is_write && !is_append ? '' : typeof args[0] === 'string'
                        ? args[0].length
                        : args[0] instanceof Buffer
                            ? args[0].byteLength
                            : NaN,
                is_write || is_append
                    ? typeof args[0] === 'string'
                        ? 'chars'
                        : args[0] instanceof Buffer
                            ? 'bytes'
                            : '?'
                    : '',
            );
        }
        return {
            self,
            id,
            file_path,
            is_read,
            is_write,
            is_append,
            is_stat,
            exists,
            parent_exists,
        };
    }

    function Wrap_Sync_Fs_Op(method, rawFilePath, ...args) {
        const {
            self,
            id,
            is_write,
            is_append,
            is_read,
            is_stat,
            parent_exists,
            file_path,
        } = Parse_Fs_Op(method, rawFilePath, ...args);
        try {
            if (
                create_parent_folder_on_file_write_enoent &&
        !parent_exists &&
        (is_write || is_append)
            ) {
                ls && console.log('[fs] Creating parent folder of', [file_path], '...');
                fs.mkdirSync(path.dirname(path.resolve(file_path)));
            }
            const r = method.call(self, file_path, ...args);
            print_after_fs_operations && process.stdout.write(print_after_fs_operations);
            return r;
        } catch (err) {
            print_after_fs_operations && process.stdout.write(print_after_fs_operations);
            const is_not_found = err.code === 'ENOENT';
            if (is_not_found && return_undefined_on_enoent_read && is_read) {
                return undefined;
            }
            if (is_not_found && return_undefined_on_enoent_stat && is_stat) {
                return undefined;
            }
            if (
                is_not_found &&
        create_parent_folder_on_file_write_enoent &&
        (is_write || is_append)
            ) {
                ls && console.log('[fs] Creating parent folder of', [file_path], '...');
                fs.mkdirSync(path.dirname(path.resolve(file_path)), { recursive: true });
                print_before_fs_operations &&
          process.stdout.write(print_before_fs_operations);
                const r = method.call(self, file_path, ...args);
                print_after_fs_operations && process.stdout.write(print_after_fs_operations);
                return r;
            }
            le && error_log(id, file_path, err.code, 'Error:', err.message);
            throw err;
        }
    }

    async function Wrap_Async_Fs_Op(method, rawFilePath, ...args) {
        const {
            self,
            id,
            is_write,
            is_append,
            is_read,
            is_stat,
            parent_exists,
            file_path,
        } = Parse_Fs_Op(method, rawFilePath, args);
        try {
            if (
                create_parent_folder_on_file_write_enoent &&
        !parent_exists &&
        (is_write || is_append)
            ) {
                ls && console.log('[fs] Creating parent folder of', [file_path], '...');
                await fs.promises.mkdir(path.dirname(path.resolve(file_path)));
            }
            const r = await method.call(self, file_path, ...args);
            print_after_fs_operations && process.stdout.write(print_after_fs_operations);
            return r;
        } catch (err) {
            le && error_log(id, file_path, 'Failed with code', [err.code]);
            if (err.code === 'ENOENT') {
                if (
                    (return_undefined_on_enoent_read && is_read) ||
          (return_undefined_on_enoent_stat && is_stat)
                ) {
                    return undefined;
                }
                if (
                    create_parent_folder_on_file_write_enoent &&
          (method === methods._ws || method === methods._as)
                ) {
                    fs.promises.mkdir(path.dirname(path.resolve(file_path)));
                    print_before_fs_operations &&
            process.stdout.write(print_before_fs_operations);
                    const r = await method.call(fs.promises, file_path, ...args);
                    print_after_fs_operations &&
            process.stdout.write(print_after_fs_operations);
                    return r;
                }
            }
            throw err;
        }
    }
}
