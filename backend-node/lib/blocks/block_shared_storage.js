
import fs from 'fs';
import { Get_Project_Folder_Path } from '../../utils/get_project_folder_path.js';
import { Append_Storage_Array, Load_Storage_Array } from '../primitives/storage_object_store.js';
import { Load_Block_Metadata } from './block_metadata_storage.js';

/** @type {{id: number, key: string; loaded: number, created: number, data?: any, textures?: string[]}[]} */
export let block_naming_list = [];
export const block_naming_record = new Map();

let highest_id = 0;

/**
 * Finds paths on a object recursively and add to a Set.
 * @param {any} node
 * @param {Set<string>} pathSet
 * @param {number} maxDepth
 */
function Recursively_Search_For_Texture(node, pathSet = new Set(), maxDepth = 3) {
    if (node && typeof node === 'string' && /\.(png|jpg|jpeg|gif|webp|bmp)$/i.test(node.trim())) {
        pathSet.add(node);
        return pathSet;
    }
    if (!node || maxDepth < 0) {
        return pathSet;
    }
    if (typeof node === 'object') {
        for (const key in node) {
            Recursively_Search_For_Texture(node[key], pathSet, maxDepth - 1);
        }
    }
    return pathSet;
}

/**
    * Asynchronously attempts to execute a promise and returns the result.
    * If an error is thrown with a code of 'ENOENT', null is returned instead.
    * @template ResponseType
    * @param {Promise<ResponseType>} promise
    * @returns {Promise<ResponseType | null | Error>}
    */
async function Async_Try_Catch_Null(promise) {
    try {
        return await promise;
    } catch (err) {
        if (err && err.code === 'ENOENT') {
            return null;
        }
        return err;
    }
}

async function Initialize_Textures(obj, resetCache = false) {
    const name = obj.key.replace(/\W/g, ' ').replace(/\s\s+/g, ' ').trim().replace(/\s/g, '_').toLowerCase();
    if (!name || name.length <= 2 || /^\d+$/.test(name) || !/^[a-z_]+$/.test(name)) {
        throw new Error(`Invalid block metadata identifier: ${JSON.stringify(name)}`);
    }
    if (resetCache || obj.textures === null || obj.textures === undefined) {
        obj.textures = [];
    }
    if (!(obj.textures instanceof Array)) {
        console.warn(`Block shared object "textures" property must be an array if defined: ${JSON.stringify(obj)}`);
        obj.textures = typeof obj.textures === 'string' ? [obj.textures] : [];
    }
    if (!obj.textures.length) {
        let arr = Recursively_Search_For_Texture(obj);
        if (!arr || !arr.size) {
            arr = new Set();
            const possibilities = [`${name.replace(/_/g, '-')}.png`, `${name.replace(/-/g, '_')}.png`].flatMap(name => [['backend', 'data', 'images', name], ['frontend', 'assets', 'textures', name]]);
            for (const parts of possibilities) {
                const possible_path = Get_Project_Folder_Path(...parts);
                const stat = await Async_Try_Catch_Null(fs.promises.stat(possible_path));
                if (stat?.['size']) {
                    arr.add(parts[parts.length - 1]);
                }
            }
        }
        obj.textures = Array.from(arr ? arr : []);
    }
    return obj;
}
let last_texture_write_time = 0;
export async function Get_Block_Definitions(resetCache = false) {
    const started_empty = block_naming_list.length === 0;
    if (started_empty) {
        await Load_Block_Name_Data();
    }
    const blocks = {};
    let now = Math.floor(Date.now());
    for (const obj of block_naming_list) {
        if (!obj) {continue;}
        if (!obj.key) {throw new Error(`Block type item is missing key: ${JSON.stringify(obj)}`);}
        if (!obj.data || !obj.data.loaded || Math.abs(now - obj.data.loaded) > 60_000) {
            obj.data = await Load_Block_Metadata(obj.key, true);
            if (!obj.data) {throw new Error(`Block type item is missing metadata: ${JSON.stringify(obj)}`);}
            delete obj.data.id;
            delete obj.data.key;
            obj.data.loaded = now;
        }
        blocks[obj.id] = await Initialize_Textures(obj, resetCache);
    }
    if (!blocks || Object.keys(blocks).length === 0) {
        throw new Error('No block definitions found or loaded.');
    }
    now = Math.floor(Date.now());
    if (Math.abs(now - last_texture_write_time) > 60_000) {
        last_texture_write_time = now;
        {
            const target = Get_Project_Folder_Path('frontend', 'assets', 'blocks', 'textures.jsonl');
            // console.log(`Writing block textures to ${JSON.stringify(target.substring(process.cwd().length))}`);
            const entries = Object.values(blocks).map(b => ({ id: b.id, key: b.key, textures: b.textures }));
            // @ts-ignore
            entries.unshift({ file: 'textures.jsonl', date: new Date().toISOString(), generator: 'backend/lib/blocks/BlockSharedStorage.js' });
            fs.writeFileSync(target, JSON.stringify(entries).replace(/^\[|\]$/g, '').split('},').join('},\n') + '\n', 'utf-8');
        }
        {
            const target = Get_Project_Folder_Path('frontend', 'assets', 'blocks', 'ids.jsonl');
            // console.log(`Writing id data to ${JSON.stringify(target.substring(process.cwd().length))}`);
            const entries = Object.values(blocks).map(b => ({ id: b.id, key: b.key }));
            // @ts-ignore
            entries.unshift({ file: 'ids.jsonl', date: new Date().toISOString(), generator: 'backend/lib/blocks/BlockSharedStorage.js' });
            fs.writeFileSync(target, JSON.stringify(entries).replace(/^\[|\]$/g, '').split('},').join('},\n') + '\n', 'utf-8');
        }
    }
    return blocks;
}

export async function Load_Block_Name_Data(resetCache = false) {
    if (block_naming_list.length > 0 && !resetCache) {
        return block_naming_record;
    }
    const list = await Load_Storage_Array('blocks', 'ids', null);
    block_naming_list = [];
    block_naming_record.clear();
    const now = Math.floor(Date.now());
    for (const item of list) {
        if (!item.id || typeof item.id !== 'number' || isNaN(item.id)) {
            throw new Error(`Block type item has invalid id: ${JSON.stringify(item)}`);
        }
        if (!item.key || typeof item.key !== 'string' || !item.key.length || /^\d+$/.test(item.key) || (item.key.charCodeAt(0) >= 48 && item.key.charCodeAt(0) <= 57)) {
            throw new Error(`Block type item has invalid key: ${JSON.stringify(item)}`);
        }
        if (block_naming_record.has(String(item.id))) {
            throw new Error(`Duplicate block type item found by id ${JSON.stringify(String(item.id))}. Original: ${JSON.stringify(block_naming_record.get(String(item.id)))}, Duplicate: ${JSON.stringify(item)}`);
        }
        if (block_naming_record.has(String(item.key))) {
            throw new Error(`Duplicate block type item found by key ${JSON.stringify(String(item.key))}. Original: ${JSON.stringify(block_naming_record.get(String(item.key)))}, Duplicate: ${JSON.stringify(item)}`);
        }
        if (item.data || item.textures) {
            console.warn(`Block id type item cannot have "data" or "textures" property pre-defined: ${JSON.stringify(item)}`);
        }
        const obj = {
            id: item.id,
            key: item.key,
            created: item.created,
            loaded: now,
            data: {},
            textures: [],
        };
        block_naming_list.push(obj);
        block_naming_record.set(String(obj.id), obj);
        block_naming_record.set(String(obj.key), obj);
    }
    block_naming_list = block_naming_list.sort((a, b) => a.id - b.id);
    return block_naming_record;
}

export async function Get_Block_Naming_Id(key) {
    if (typeof key !== 'string' || !key.length) {
        throw new Error('Block type key must be a non-empty string.');
    }
    if (/^\d+$/.test(key)) {
        return parseInt(key);
    }
    if (block_naming_record.size === 0) {
        await Load_Block_Name_Data();
    }
    const item = block_naming_record.get(key);
    if (item) {
        return item.id;
    }
    return null;
}

export async function Get_Block_Naming_Key(id) {
    if (typeof id !== 'number' || id <= 0 || Math.floor(id) !== id || isNaN(id)) {
        throw new Error('Block type id must be a positive integer.');
    }
    if (block_naming_record.size === 0) {
        await Load_Block_Name_Data();
    }
    const item = block_naming_record.get(id);
    if (item) {
        return item.key;
    }
    return null;
}

export async function Register_Block_Naming_Data(data) {
    if (!data.key || typeof data.key !== 'string') {
        throw new Error('Block type data must have a "key" property');
    }
    if (/^\d+$/.test(data.key)) {
        throw new Error('Block type "key" property cannot contain only digits.');
    }
    if (block_naming_record.size === 0) {
        await Load_Block_Name_Data();
    }
    if (!data.id) {
        data.id = block_naming_record.get(data.key)?.id;
    }
    if (data.id) {
        if (typeof data.id === 'string' && data.id.length && /^\d+$/.test(data.id)) {
            data.id = parseInt(data.id, 10);
        }
        if (typeof data.id !== 'number' || data.id <= 0 || Math.floor(data.id) !== data.id) {
            throw new Error('Block type data must have "id" integer property.');
        }
        if (!block_naming_record.has(data.id)) {
            throw new Error(`Block type with id "${data.id}" does not exist.`);
        }
        if (block_naming_record.get(data.id).key !== data.key) {
            throw new Error(`Block type with id "${data.id}" has mismatching key: ${JSON.stringify(data.key)} !== ${JSON.stringify(block_naming_record.get(data.id).key)}.`);
        }
        const list = await Load_Storage_Array('blocks', 'ids', null);
        const state = { id: data.id, key: data.key };
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (item.id && typeof item.id === 'number' && item.id > highest_id) {
                highest_id = item.id;
            }
            if (item.id === data.id || item.key === data.key) {
                for (const key in state) {
                    if (!Object.prototype.hasOwnProperty.call(data, key) || ['key', 'id', 'updated', 'created'].includes(key) || key.startsWith('_')) {
                        continue;
                    }
                    state[key] = data[key];
                }
            }
        }
        const changed = { id: data.id, key: data.key };
        for (const key in data) {
            if (!state[key] || typeof state[key] !== typeof data[key] || JSON.stringify(state[key]) !== JSON.stringify(data[key])) {
                changed[key] = data[key];
            }
        }
        if (Object.keys(changed).length <= 2) {
            return changed;
        }
        await Append_Storage_Array('blocks', 'ids', null, [changed]);
        return data;
    }
    if (block_naming_record.has(data.key)) {
        throw new Error(`Block type with key "${data.key}" already exists.`);
    }
    console.log('Creating new block type:', data.key);
    data.id = highest_id + 1;
    if (block_naming_record.has(data.id)) {
        console.log(`Warning: Block type with id "${data.id}" caused a conflict.`);
        data.id++;
        if (block_naming_record.has(data.id)) {
            data.id = (Object.keys(block_naming_record).length / 2) + 1;
        }
        if (block_naming_record.has(data.id)) {
            data.id++;
        }
        if (block_naming_record.has(data.id)) {
            throw new Error(`Block type with id "${data.id}" caused a conflict.`);
        }
    }
    block_naming_record.set(data.id, data);
    block_naming_record.set(data.key, data);
    highest_id = Math.max(highest_id, data.id);
    data.created = Date.now();
    await Append_Storage_Array('blocks', 'ids', null, [data]);
    return data;
}
