import fs from 'fs';
import { Get_Current_Stack_List } from './get_current_stack_list.js';

const reset_output = true;
const remove_color = true;

/** @type {Record<string, any>} */
const methods_record = {};

/** @type {Record<string, any>} */
const output_record = {};

/** @type {Record<string, Record<string, number>>} */
const count_record = {};

const write0 = process.stdout.write;
const write1 = process.stderr.write;

let s;
let f;
let write_array;

function Augment_Process_Write(output_file_path, ...args) {
    let text =
    typeof args[0] === 'string'
        ? args[0]
        : args[0] instanceof Buffer
            ? args[0].toString('utf-8')
            : '?';
    if (write_array instanceof Array) {
        write_array.push(text);
    }
    if (output_file_path) {
        const list =
      output_file_path instanceof Array
          ? output_file_path
          : output_file_path.split(',');
        for (const output_file_path of list) {
            if (output_file_path.endsWith('.json')) {
                continue;
            }
            if (['source', 'src', 'self'].includes(output_file_path)) {
                if (s.endsWith('index.js')) { /* skip self */ }
                continue;
            }
            if (!output_record[output_file_path]) {
                output_record[output_file_path] = true;
                if (reset_output) {
                    fs.writeFileSync(output_file_path, '', 'utf-8');
                }
            }
            const save = remove_color ? text.replace(new RegExp(String.fromCharCode(27) + '\\[\\d+m', 'g'), '') : text;
            fs.appendFileSync(
                output_file_path,
                output_file_path.endsWith('.json') || output_file_path.endsWith('.jsonl')
                    ? `${JSON.stringify(save)},\n`
                    : save,
                'utf-8',
            );
        }
    }
    text = text
        .split('\n')
        .map((line, i, arr) =>
            i === 0 || i + 1 === arr.length ? line : f + '+' + line,
        )
        .join('\n');
    write0.call(process.stdout, text);
}

function Augment_Console_Argument_List(method, relativePath, args, stack_list) {
    const now = new Date().getTime();
    let aux;
    for (let i = 0; i < args.length; i++) {
        if (typeof args[i] === 'number' && Math.floor(args[i]) !== args[i]) {
            args[i] = parseFloat(args[i].toFixed(args[i] < 60 ? 2 : 1));
        } else if (
            typeof args[i] === 'object' &&
      args[i] instanceof Date &&
      !isNaN((aux = args[i].getTime()))
        ) {
            const date_str = new Date(args[i].getTime() - 3 * 60 * 60 * 1000)
                .toISOString()
                .replace('T', ' ')
                .replace('Z', '')
                .substring(0, 19);
            const parts = [
                date_str.endsWith('.000') ? date_str.substring(0, 19) : date_str,
            ];
            const d = Math.abs(now - aux);
            if (!(d < 10 || d > 24 * 60 * 60 * 1_000)) {
                const [n, m, u] =
          d <= 6_000
              ? [d < 1000 ? 2 : 1, 1_000, 's']
              : d <= 60 * 60 * 1_000
                  ? [1, 60 * 1_000, 'm']
                  : [1, 60 * 60 * 1_000, 'h'];
                const t = `${(d / m).toFixed(d % m === 0 ? 0 : n)} ${u}`;
                parts.push(now < aux ? `(in ${t})` : `(${t} ago)`);
            }
            args[i] = parts.join(' ');
            continue;
        }
    }
    s = stack_list[0].path;
    let p = stack_list[0].path.replace(/\\/g, '/');
    if (p.replace(/\\/g, '/').startsWith(relativePath)) {
        p = `./${p.substring(relativePath.length + 1)}`;
    }
    p += `:${stack_list[0].line}`;
    args.unshift(p);
    if (method === 'debug') {
        args.unshift('[D]');
    } else if (method === 'info') {
        args.unshift('[I]');
    } else if (method === 'warn') {
        args.unshift('[W]');
    }
    return args;
}

export function Replace_Console_Method(
    method = 'log',
    outputFileList = ['', ['']][0],
) {
    if (methods_record[method]) {
        return 'already-replaced';
    }
    const cl = (methods_record[method] = console[method]);

    count_record[method] = {};

    const cwd =
    typeof process === 'object' ? process.cwd().replace(/\\/g, '/') : '';

    const output_files =
    outputFileList instanceof Array
        ? outputFileList
        : outputFileList.split(',');

    const src_output_list = output_files.filter((a) =>
        ['source', 'src', 'self'].includes(a),
    );
    const json_output_list = output_files.filter(
        (a) => !src_output_list.includes(a) && a.endsWith('.json'),
    );
    const normal_output_list = output_files.filter(
        (a) => !src_output_list.includes(a) && !json_output_list.includes(a),
    );

    const writer = Augment_Process_Write.bind(cl, normal_output_list);
    const augment = Augment_Console_Argument_List.bind(cl, method, cwd);

    // @ts-ignore
    console[method] = function wrappedConsoleMethod(...args) {
        try {
            if (args.length === 1 && typeof args[0] === 'function') {
                const result = args[0]();
                if (result instanceof Promise) {
                    result
                        .then((res) => {
                            wrappedConsoleMethod(res);
                        })
                        .catch((err) => {
                            cl.call(console, '\nFailed at console method:', err, '\n');
                        });
                    return;
                }
                if (
                    result instanceof Array &&
          !(result.length === 1 && typeof result[0] === 'function')
                ) {
                    return wrappedConsoleMethod(...result);
                }
                if (typeof result !== 'function') {
                    return wrappedConsoleMethod(result);
                }
                cl.call(
                    console,
                    `[Replace_Console_Method] Error: Invalid result from method argument`,
                    {
                        args,
                        result,
                    },
                );
                throw new Error('Invalid result from method argument');
            }

            const parsed = Get_Current_Stack_List(new Error('a'));

            if (!parsed) {
                cl.call(
                    console,
                    `[Replace_Console_Method] Error: 'parsed' is undefined`,
                    {
                        parsed,
                        args,
                    },
                );
                throw new Error('Parsed data is missing');
            }

            if (!parsed.stack[0]) {
                cl.call(
                    console,
                    `[Replace_Console_Method] Error: No data found in 'parsed'`,
                    {
                        parsed,
                        args,
                    },
                );
                throw new Error('Missing first element in parsed data');
            }

            if (!parsed.stack[0].path) {
                cl.call(
                    console,
                    `[Replace_Console_Method] Error: First stack trace's 'path' is undefined`,
                    {
                        parsed,
                        args,
                    },
                );
                throw new Error('Source information is missing');
            }
            parsed.stack = parsed.stack.filter(
                (item, index) => index !== 0 && item.type !== 'node:internal',
            );
            const first_stack = parsed.stack[0];
            if (!augment(args, parsed.stack)) {
                return;
            }
            const c = count_record[method][args[0]] || 0;
            count_record[method][args[0]] = c + 1;

            for (const output_file_path of json_output_list) {
                try {
                    if (!output_record[output_file_path]) {
                        output_record[output_file_path] = true;
                        if (reset_output) {
                            fs.writeFileSync(output_file_path, '', 'utf-8');
                        }
                    }
                    const parts = [`"${args[0]}`];
                    if (c > 0) {
                        parts.push(`#${c}`);
                    }
                    parts.push(`": [`);
                    for (let i = 1; i < args.length; i++) {
                        try {
                            const arg = args[i];
                            parts.push(
                                JSON.stringify(arg instanceof Error ? arg.stack : arg),
                            );
                        } catch (err) {
                            parts.push('"Error: Failed to stringify argument"');
                        }
                        if (i < args.length - 1) {
                            parts.push(', ');
                        }
                    }
                    fs.appendFileSync(output_file_path, `${parts.join('')}],\n`, 'utf-8');
                } catch (err) {
                    cl.call(console, '\nFailed at logging:', err, '\n');
                }
            }
            f = args[0];
            try {
                if (src_output_list.length) {
                    write_array = [];
                }
                process.stdout.write = writer;
                process.stderr.write = writer;
                cl.call(console, ...args);
                process.stdout.write = write0;
                process.stderr.write = write1;
                if (
                    write_array instanceof Array &&
          write_array?.[0]?.startsWith(f) &&
          fs.existsSync(first_stack.path) &&
          first_stack.path.endsWith('.js') &&
          write_array.length
                ) {
                    const raw = fs.readFileSync(first_stack.path, 'utf-8');
                    const lines = raw.split('\n');
                    const line = lines[first_stack.line - 1];
                    const start = line.substring(0, first_stack.col - 1);
                    const slice = line.substring(first_stack.col - 1);
                    if (start.includes('console') && slice.startsWith(`${method}(`)) {
                        Update_Source_File(
                            first_stack.path,
                            raw,
                            lines.slice(0, first_stack.line - 1).join('\n').length +
                first_stack.col +
                method.length,
                            parsed.stack,
                            args.slice(1),
                            write_array.join(''),
                        );

                    }
                }
            } catch (err) {
                process.stdout.write = write0;
                process.stderr.write = write1;
                throw err;
            }
        } catch (err) {
            cl.call(console, '\nFailed at logging:', err, '\n');
        }
    };
}

function Update_Source_File(
    file_path,
    fileText,
    startIndex,
    stack,
    args,
    _text,
) {
    const b = fileText.indexOf(')', startIndex + 1);
    if (b === -1) {
        return;
    }
    let left = fileText.substring(0, startIndex + 1);
    const subject = fileText.substring(startIndex + 1, b);
    let right = fileText.substring(b);

    const skip_prefix =
    typeof args[0] === 'string' &&
    args[0].length &&
    (subject.startsWith('"' + args[0] + subject[0]) ||
      subject.startsWith("'" + args[0] + subject[0]) ||
      subject.startsWith('`' + args[0] + subject[0]));
    const filtered = skip_prefix ? args.slice(1) : args;
    const txt = JSON.stringify(
        filtered.length === 1 ? filtered[0] : filtered,
    );

    if (right.startsWith(');\n')) {
        left = left + subject + '); //';
        right = right.substring(right.indexOf(';') + 1);
    } else if (right.startsWith('); //')) {
        left = left + subject + '); //';
        right = right.substring(right.indexOf('\n'));
    } else if (right.startsWith('); /*')) {
        left = left + subject + '); /*';
        right = right.substring(right.indexOf('*/') + 2);
    } else if (right.split(' ').join('').startsWith(');\n/*')) {
        left = left + subject + '); /*';
        right = right.substring(right.indexOf('*/') + 2);
    } else {
        return;
    }
    if (left.endsWith('//')) {
        left = left + ' ' + txt;
    } else if (left.endsWith('/*')) {
        left = left + ' ' + txt + ' */';
    }
    const updated = left + right;
    const overwrite =
    Math.abs(updated.length - fileText.length) <= 11111;
    if (overwrite) {
        fs.writeFileSync(file_path, updated, 'utf-8');
    /*
    write0.call(
      process.stdout,
      "\n--\n" +
        JSON.stringify({
          file_path,
          fileText: fileText.length,
          startIndex,
          args,
          text,
        })
    );
    */
    }
}
