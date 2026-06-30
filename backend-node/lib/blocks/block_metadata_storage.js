
import fs from 'fs';
import { Get_Storage_Object_File_Path, Load_Storage_Object, Write_Storage_Object } from '../primitives/storage_object_store.js';
import { block_naming_record, Load_Block_Name_Data } from './block_shared_storage.js';

const metadata_cache = {};

export function Normalize_Block_Identifier(id_or_key_or_obj) {
    if (!id_or_key_or_obj) {
        throw new Error('Block metadata identifier is required');
    }
    let id;
    let key;
    if (id_or_key_or_obj && typeof id_or_key_or_obj === 'object' && metadata_cache[id_or_key_or_obj.key] === id_or_key_or_obj) {
        id = id_or_key_or_obj.id;
        key = id_or_key_or_obj.key;
        return { id, key };
    }
    let ident = typeof id_or_key_or_obj === 'string' || typeof id_or_key_or_obj === 'number' ? id_or_key_or_obj : typeof id_or_key_or_obj === 'object' ? (id_or_key_or_obj.key || id_or_key_or_obj.id) : null;
    if (ident && typeof ident === 'string' && ident.length && ident.split('').every(c => c.charCodeAt(0) >= 48 && c.charCodeAt(0) <= 57)) {
        id = ident = parseInt(ident);
    } else if (ident && typeof ident === 'string' && ident.length) {
        key = ident = ident.trim().toUpperCase();
    }
    id_or_key_or_obj = block_naming_record.get(String(ident));
    if (!id_or_key_or_obj && !block_naming_record.size) {
        throw new Error('Block naming record is not loaded. Call Load_Block_Name_Data() first.');
    }
    id = id_or_key_or_obj.id;
    key = id_or_key_or_obj.key;
    return { id, key };
}

export async function Load_Block_Metadata(id_or_key_or_obj, resetCache = false) {
    const { id, key } = Normalize_Block_Identifier(id_or_key_or_obj);
    if (metadata_cache[key] && !resetCache) {
        return metadata_cache[key];
    }
    const name = key.replace(/\W/g, ' ').replace(/\s\s+/g, ' ').trim().replace(/\s/g, '_').toLowerCase();
    if (!name || name.length <= 2 || /^\d+$/.test(name) || !/^[a-z_]+$/.test(name)) {
        throw new Error(`Invalid block metadata identifier: ${JSON.stringify(name)}`);
    }
    let data = await Load_Storage_Object('blocks', name, null, null);
    if (!data) {
        if (!block_naming_record.size) {
            await Load_Block_Name_Data(true);
        }
        const obj = block_naming_record.get(key) || block_naming_record.get(String(id));
        if (!obj) {
            console.log(`Block metadata for key "${key}" and id "${id}" not found in naming record.`);
            return null;
        }
        data = { id: obj.id, key: obj.key, textures: [] };
    }
    data.loaded = Math.floor(Date.now());
    const target = Get_Storage_Object_File_Path('blocks', name, null, false);
    try {
        const stat = await fs.promises.stat(target);
        data.updated = Math.floor(stat.mtimeMs);
        data.fileSize = stat.size;
    } catch (err) {
        data.updated = Math.floor(Date.now());
    }
    if (data.type === 'block') {
        delete data.type;
    }
    metadata_cache[key] = data;
    return metadata_cache[key];
}

/**
 * Check if the str has an ending dot (an extension)
 * @param {any} str
 */
export async function Save_Block_Metadata(data) {
    if (!data.key || typeof data.key !== 'string') {
        throw new Error('Block metadata must have a "key" property');
    }
    if (/^\d+$/.test(data.key)) {
        throw new Error('Block metadata "key" property cannot contain only digits');
    }
    const name = data.key.replace(/\W/g, ' ').replace(/\s\s+/g, ' ').trim().replace(/\s/g, '_').toLowerCase();
    if (data.data) {
        throw new Error('Block metadata "data" property is reserved and cannot be used');
    }
    const existing = await Load_Storage_Object('blocks', data.key, null);
    if (!existing || typeof existing !== 'object') {
        throw new Error(`Block metadata with key "${data.key}" does not exist`);
    }
    if (data.id && !existing.id) {
        existing.id = data.id;
    }
    if (data.id && existing.id && data.id !== existing.id) {
        throw new Error(`Block metadata "id" property cannot be changed once set (existing: ${existing.id}, new: ${data.id})`);
    }
    if (data.key && !existing.key) {
        existing.key = data.key;
    }
    if (data.key && existing.key && data.key !== existing.key) {
        throw new Error(`Block metadata "key" property cannot be changed once set (existing: ${existing.id}, new: ${data.id})`);
    }
    console.log(`Saving block metadata for "${data.key}" (id: ${data.id})`);
    delete data.updated;
    delete data.loaded;
    data.saved = Math.floor(Date.now());
    const obj = {
        id: existing.id || data.id,
        key: existing.key || data.key,
        textures: data.textures || existing.textures || [],
        ...data,
    };
    await Write_Storage_Object('blocks', name, null, obj);
    return data;
}
