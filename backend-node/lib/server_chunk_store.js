
import { Convert_Block_List_To_Block_Record } from './convert_block_list_to_block_record.js';
import { Append_Storage_Array, Clear_Storage_Array, Clear_Storage_Object, Load_Storage_Array, Load_Storage_Object, Write_Storage_Object } from './primitives/storage_object_store.js';


/**
 * @template T
 * @param {string} id
 * @param {T | undefined | null} fallback
 * @returns {Promise<T&{id: string}>}
 */
export async function Load_Server_Chunk_State(id = '', fallback = undefined) {
    if (!id.startsWith('c')) {
        throw new Error(`Invalid chunk id, must start with "c", got ${JSON.stringify(id)}`);
    }
    /** @type {any} */
    const record = await Load_Storage_Object('chunks', id, null, fallback);
    if (!record.blocks||Object.keys(record.blocks).length===0&&(record.blockList && (typeof record.blockList === 'string' || (typeof record.blockList === 'object' && Array.isArray(record.blockList))))) {
        record.blocks = Convert_Block_List_To_Block_Record(record.blockList);
    }
    // @ts-ignore
    record.id = id;
    if (record.entities||record.inside) {
        delete record.entities;
        delete record.inside;
        await Write_Server_Chunk_State(id, record);
    }
    return record;
}

/**
 * @param {string} id
 * @returns {Promise<Array>}
 */
export async function Load_Server_Chunk_Changes(id = '') {
    if (!id.startsWith('c')) {
        throw new Error(`Invalid chunk id, must start with "c", got ${JSON.stringify(id)}`);
    }
    return await Load_Storage_Array('chunks', id, null);
}

/**
 * @param {string} id
 * @param {any} state
 * @returns {Promise<number>} Total number of bytes written on file
 */
export async function Write_Server_Chunk_State(id = '', state = {}) {
    if (!id.startsWith('c')) {
        throw new Error(`Invalid chunk id, must start with "c", got ${JSON.stringify(id)}`);
    }
    return await Write_Storage_Object('chunks', id, null, state);
}

/**
 * @param {string} id
 * @param {any | any[]} changes
 * @returns {Promise<number>} Total number of changes saved to file
 */
export async function Append_Server_Chunk_Changes(id = '', changes = []) {
    if (!id.startsWith('c')) {
        throw new Error(`Invalid chunk id, must start with "c", got ${JSON.stringify(id)}`);
    }
    return await Append_Storage_Array('chunks', id, null, changes);
}

/**
 * @param {string} id
 * @returns {Promise<boolean>} Whether the file existed before the operation.
 */
export async function Clear_Server_Chunk_State(id = '') {
    if (!id.startsWith('c')) {
        throw new Error(`Invalid chunk id, must start with "c", got ${JSON.stringify(id)}`);
    }
    return await Clear_Storage_Object('chunks', id, null);
}

/**
 * @param {string} id
 * @returns {Promise<boolean>} Whether the file existed before the operation.
 */
export async function Clear_Server_Chunk_Changes(id = '') {
    if (!id.startsWith('c')) {
        throw new Error(`Invalid chunk id, must start with "c", got ${JSON.stringify(id)}`);
    }
    return await Clear_Storage_Array('chunks', id, null);
}
