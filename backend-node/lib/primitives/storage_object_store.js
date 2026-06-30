import fs from 'fs';
import path from 'path';
import { Get_Project_Folder_Path } from '../../utils/get_project_folder_path.js';

const data_folder_path = Get_Project_Folder_Path('backend-data');

/** @type {Record<string, number>} */
const count_record = {};

/** @type {Record<string, number>} */
const confirm_record = {};

export function Get_Storage_Object_File_Path(type, name, id, isArray = false) {
    return `${data_folder_path}/${[type, name, id]
        .filter((p) => (typeof p === 'string' && p.length) || typeof p === 'number')
        .join('/')}.json${isArray ? 'l' : ''}`;
}

async function Confirm_Path(target) {
    target = path.dirname(target);
    if (!confirm_record[target]) {
        confirm_record[target] = Date.now();
        try {
            await fs.promises.stat(target);
        } catch (err) {
            await fs.promises.mkdir(target, { recursive: true });
        }
    }
}
/**
 * @template T
 * @param {string} type
 * @param {string} [name]
 * @param {string} [id]
 * @param {T | undefined | null} fallback
 * @returns {Promise<T>}
 */
export async function Load_Storage_Object(type, name, id, fallback = undefined) {
    try {
        const file_path = Get_Storage_Object_File_Path(type, name, id, false);
        // console.log({type, file_path});
        const buffer = await fs.promises.readFile(
            file_path,
        );
        const text = buffer.toString('utf-8');
        const obj = JSON.parse(text || '{}');
        if (fallback) {
            for (const key in fallback) {
                if (obj[key] === undefined) {
                    obj[key] = fallback[key];
                }
            }
        }
        if (typeof fallback?.['fileSize'] === 'number') {
            obj.fileSize = buffer.byteLength;
        }
        return obj;
    } catch (err) {
        if (err.code !== 'ENOENT') {
            throw err;
        }
        return fallback;
    }
}

/**
 * @template T
 * @param {string} type
 * @param {string} [name]
 * @param {string} [id]
 * @param {T | undefined | null} fallback
 * @returns {Promise<T[]>}
 */
export async function Load_Storage_Array(type, name, id, fallback = undefined) {
    try {
        const text = await fs.promises.readFile(
            Get_Storage_Object_File_Path(type, name, id, true),
            'utf-8',
        );
        const list = JSON.parse(`[${text.substring(0, text.lastIndexOf(','))}]`);
        if (id || name) {
            count_record[id || name] = list.length;
        }
        return list;
    } catch (err) {
        if (err.code !== 'ENOENT') {
            throw err;
        }
        return [fallback].slice(0, 0);
    }
}

/**
 * @param {string} type
 * @param {string} [name]
 * @param {string} [id]
 * @param {any} state
 * @returns {Promise<number>} Total number of bytes written on file
 */
export async function Write_Storage_Object(type, name, id, state = {}) {
    const text = typeof state === 'string' ? state : JSON.stringify(state, null, '  ');
    const buffer = Buffer.from(text, 'utf-8');
    const target = Get_Storage_Object_File_Path(type, name, id, false);
    // console.log({type, file_path: target, state});
    await Confirm_Path(target);
    await fs.promises.writeFile(target, buffer, 'utf-8');
    return buffer.byteLength;
}

/**
 * @param {string} type
 * @param {string} [name]
 * @param {string} [id]
 * @param {any | any[]} array
 * @returns {Promise<number>} Total length of the file contents
 */
export async function Append_Storage_Array(type, name, id, array = []) {
    if ((array instanceof Array && array.length === 0) || !array) {
        return count_record[id || name] || 0;
    }
    const list = (array instanceof Array ? array : [array]);
    const text = list
        .map((e) => `${JSON.stringify(e)},`)
        .join('\n');
    const target = Get_Storage_Object_File_Path(type, name, id, true);
    await Confirm_Path(target);
    try {
        await fs.promises.appendFile(target, `${text}\n`, 'utf-8');
    } catch (err) {
        if (err.code === 'ENOENT') {
            await fs.promises.mkdir(path.dirname(target), { recursive: true });
            await fs.promises.writeFile(target, `${text}\n`, 'utf-8');
        } else {
            throw err;
        }
    }
    if (id || name) {
        if (!count_record[id || name]) {
            const text = await fs.promises.readFile(target, 'utf-8');
            count_record[id || name] = text.split('\n').filter(a => a.trim().length > 1).length;
        }
        return (count_record[id || name] = (count_record[id || name] || 0) + list.length);
    }
    return list.length;
}

/**
 * @param {string} type
 * @param {string} [name]
 * @param {string} [id]
 * @param {any[]} list
 * @returns {Promise<number>} Total number of changes on file
 */
export async function Write_Storage_Array(type, name, id, list = []) {
    if (!(list instanceof Array)) {
        throw new TypeError('Expected array');
    }
    const text = list.map((e) => `${JSON.stringify(e)},`).join('\n');
    const target = Get_Storage_Object_File_Path(type, name, id, true);
    await Confirm_Path(target);
    await fs.promises.writeFile(target, text ? `${text}\n` : '', 'utf-8');
    if (id || name) {
        count_record[id || name] = list.length;
    }
    return list.length;
}

/**
 * @param {string} type
 * @param {string} [name]
 * @param {string} [id]
 * @returns {Promise<boolean>} Whether the file existed before the operation.
 */
export async function Clear_Storage_Object(type, name, id) {
    try {
        await fs.promises.unlink(Get_Storage_Object_File_Path(type, name, id, false));
        return true;
    } catch (err) {
        if (err.code === 'ENOENT') {
            return false;
        }
        throw err;
    }
}

/**
 * @param {string} type
 * @param {string} [name]
 * @param {string} [id]
 * @returns {Promise<boolean>} Whether the file existed before the operation.
 */
export async function Clear_Storage_Array(type, name, id) {
    try {
        await fs.promises.unlink(Get_Storage_Object_File_Path(type, name, id, true));
        if (id || name) {
            count_record[id || name] = 0;
        }
        return true;
    } catch (err) {
        if (err.code === 'ENOENT') {
            return false;
        }
        throw err;
    }
}
