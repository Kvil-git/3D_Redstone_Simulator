
import { Append_Storage_Array, Clear_Storage_Array, Clear_Storage_Object, Load_Storage_Array, Load_Storage_Object, Write_Storage_Object } from './primitives/storage_object_store.js';

/**
 * @template T
 * @param {string} id
 * @param {T | undefined | null} fallback
 * @returns {Promise<T>}
 */
export async function Load_Server_Region_State(id = '', fallback = undefined) {
    const obj = await Load_Storage_Object('region', id, null, fallback);
    for (const key of ['players', 'entities']) {
        if (!obj[key] || typeof obj[key] !== 'object' || Array.isArray(obj[key])) {
            obj[key] = {};
        }
    }
    /** @type {any} */
    const any = obj;
    if (any.id && any.id !== id) {
        throw new Error(`Region id mismatch, file id ${JSON.stringify(any.id)} vs requested id ${JSON.stringify(id)}`);
    }
    delete any.rx;
    delete any.ry;
    delete any.rz;
    return obj;
}

/**
 * @param {string} id
 * @returns {Promise<Array>}
 */
export async function Load_Server_Region_Changes(id = '') {
    return await Load_Storage_Array('region', id, null);
}

/**
 * @param {string} id
 * @param {any} obj
 * @returns {Promise<number>} Total number of bytes written on file
 */
export async function Write_Server_Region_State(id = '', obj = {}) {
    for (const key of ['players', 'entities']) {
        if (!obj[key] || typeof obj[key] !== 'object' || Array.isArray(obj[key])) {
            obj[key] = {};
        }
    }
    return await Write_Storage_Object('region', id, null, obj);
}

/**
 * @param {string} id
 * @param {any | any[]} changes
 * @returns {Promise<number>} Total number of changes saved to file
 */
export async function Append_Server_Region_Changes(id = '', changes = []) {
    return await Append_Storage_Array('region', id, null, changes);
}

/**
 * @param {string} id
 * @returns {Promise<boolean>} Whether the file existed before the operation.
 */
export async function Clear_Server_Region_State(id = '') {
    return await Clear_Storage_Object('region', id, null);
}

/**
 * @param {string} id
 * @returns {Promise<boolean>} Whether the file existed before the operation.
 */
export async function Clear_Server_Region_Changes(id = '') {
    return await Clear_Storage_Array('region', id, null);
}
