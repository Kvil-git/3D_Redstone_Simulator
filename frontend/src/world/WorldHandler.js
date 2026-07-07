/*
 * WorldHandler
 *
 * Manages chunks, block definitions, world loading, and local world
 * persistence.
 */

import AssetLoader from '../classes/AssetLoader.js';
import Chunk from '../classes/world/Chunk.js';
import { Set_Global } from '../utils/g.js';
import { Load_World } from './loadWorld.js';
import { scene } from '../modules/GraphicsHandler.js';
import * as BlockHandler from '../modules/BlockHandler.js';
import { Get_Registry } from '../classes/blockModels/BlockModel_Registry.js';

// CONSTANTS

const STARTING_LOCAL_WORLD_BLOCK_DATA = [
    [0, 0, 0, 1],
    [1, 0, 0, 2],
    [0, 0, 1, 3],
    [1, 0, 1, 4],
];

// MODULE-LEVEL VARIABLES

export const flags = {
    locallySavedWorld: false,
};

/** @type {Record<number, Record<number, Record<number, Chunk>>>} */
const chunks    = {};
const chunk_list = [];

Set_Global('chunks', chunks);
Set_Global('chunkList', chunk_list);

export const blockDefinitions = Set_Global('blockDefinitions', {});

// PUBLIC API

/**
 * Merge external block definitions into the local store.
 * @param {object} definitions
 */
export function Add_Block_Definitions(definitions) {
    for (const [id, data] of Object.entries(definitions)) {
        const existing = blockDefinitions[id];
        if (
            existing
            && (!data.textures
                || (data.textures instanceof Array
                    && data.textures.length === 0))
            && existing.textures instanceof Array
            && existing.textures.length > 0
        ) {
            data.textures = existing.textures;
        }
        blockDefinitions[id] = data;
    }
}

/**
 * Check whether a world position is occupied by a solid block.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {boolean}
 */
export function Is_Solid_Block(x, y, z) {
    const world_block = Get(x, y, z);
    if (!world_block) {
        return false;
    }
    return world_block && world_block.data?.isSolid !== false;
}

/**
 * Get a chunk at the given world position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {Chunk | null}
 */
export function Get_Chunk_At_World_Position(x, y, z) {
    return Get_Chunk(
        World_Position_To_Chunk(x),
        World_Position_To_Chunk(y),
        World_Position_To_Chunk(z),
        false,
    );
}

/**
 * Convert a world coordinate to a chunk coordinate.
 * @param {number} v
 * @returns {number}
 */
export function World_Position_To_Chunk(v) {
    return Math.floor(v / 16);
}

/**
 * Look up (or create) a chunk by its chunk-space coordinates.
 * @param {number}  cx
 * @param {number}  cy
 * @param {number}  cz
 * @param {boolean} [createOnMissing]
 * @returns {Chunk | null}
 */
export function Get_Chunk(cx, cy, cz, createOnMissing = true) {
    if (isNaN(cx) || isNaN(cy) || isNaN(cz)) {
        console.warn('Invalid chunk coordinates:', cx, cy, cz);
        return null;
    }
    if (!chunks[cz]) {
        if (!createOnMissing) {
            return null;
        }
        chunks[cz] = {};
    }
    if (!chunks[cz][cx]) {
        if (!createOnMissing) {
            return null;
        }
        chunks[cz][cx] = {};
    }
    let chunk = chunks[cz][cx][cy];
    if (!chunk && createOnMissing) {
        chunk = new Chunk(cx, cy, cz);
        chunk_list.push(chunk);
        chunk.Assign_To(scene);
        chunks[cz][cx][cy] = chunk;
    }
    return chunk;
}

/**
 * Get the block at a world position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {object | null}
 */
export function Get(x, y, z) {
    const cx = World_Position_To_Chunk(x);
    const cy = World_Position_To_Chunk(y);
    const cz = World_Position_To_Chunk(z);
    const chunk = Get_Chunk(cx, cy, cz, false);
    if (!chunk) {
        return null;
    }
    const rx = x - cx * 16;
    const ry = y - cy * 16;
    const rz = z - cz * 16;
    return chunk.Get(rx, ry, rz);
}

/**
 * Place or remove a block at a world position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} id
 * @returns {number | undefined}
 */
export function Set(x, y, z, id) {
    if (flags.locallySavedWorld) {
        _Update_Local_World_Data(x, y, z, id);
    }

    const cx = World_Position_To_Chunk(x);
    const cy = World_Position_To_Chunk(y);
    const cz = World_Position_To_Chunk(z);
    const create_on_missing = id !== 0;
    const chunk = Get_Chunk(cx, cy, cz, create_on_missing);

    if (!chunk) {
        return;
    }

    const rx = x - cx * 16;
    const ry = y - cy * 16;
    const rz = z - cz * 16;

    const result = chunk.Set(rx, ry, rz, id);

    if (result === 1) {
        let neighbor_chunk;

        if (rx === 0 || rx === 15) {
            neighbor_chunk = Get_Chunk(
                cx + (rx === 0 ? -1 : 1), cy, cz, false,
            );
            if (neighbor_chunk) {
                neighbor_chunk.Request_Mesh_Update();
            }
        }
        if (ry === 0 || ry === 15) {
            neighbor_chunk = Get_Chunk(
                cx, cy + (ry === 0 ? -1 : 1), cz, false,
            );
            if (neighbor_chunk) {
                neighbor_chunk.Request_Mesh_Update();
            }
        }
        if (rz === 0 || rz === 15) {
            neighbor_chunk = Get_Chunk(
                cx, cy, cz + (rz === 0 ? -1 : 1), false,
            );
            if (neighbor_chunk) {
                neighbor_chunk.Request_Mesh_Update();
            }
        }

        if (rx === ry && (rx === 0 || rx === 15)) {
            const step = rx === 0 ? -1 : 1;
            neighbor_chunk = Get_Chunk(
                cx + step, cy + step, cz, false,
            );
            if (neighbor_chunk) {
                neighbor_chunk.Request_Mesh_Update();
            }
        }
        if (ry === rz && (ry === 0 || ry === 15)) {
            const step = ry === 0 ? -1 : 1;
            neighbor_chunk = Get_Chunk(
                cx, cy + step, cz + step, false,
            );
            if (neighbor_chunk) {
                neighbor_chunk.Request_Mesh_Update();
            }
        }
        if (rx === rz && (rz === 0 || rz === 15)) {
            const step = rz === 0 ? -1 : 1;
            neighbor_chunk = Get_Chunk(
                cx + step, cy, cz + step, false,
            );
            if (neighbor_chunk) {
                neighbor_chunk.Request_Mesh_Update();
            }
        }

        if (
            (rx === 0 || rx === 15)
            && (ry === 0 || ry === 15)
            && (rz === 0 || rz === 15)
        ) {
            neighbor_chunk = Get_Chunk(
                cx + (rx === 0 ? -1 : 1),
                cy + (ry === 0 ? -1 : 1),
                cz + (rx === 0 ? -1 : 1),
                false,
            );
            if (neighbor_chunk) {
                neighbor_chunk.Request_Mesh_Update();
            }
        }
    }

    return result;
}

function _Get_Prefix() {
    const p = window.location.pathname;
    return `${p.substring(
        0, p.indexOf('/3D-Redstone-Simulator/'),
    )}/3D-Redstone-Simulator/frontend/`;
}

/**
 * Load block definitions from the server-side JSONL file.
 */
export async function _Load_Block_Data() {
    const prefix = _Get_Prefix();
    const url  = `${prefix}assets/init-block-types.jsonl`;
    const list = AssetLoader.Parse_JSONL(
        await AssetLoader.Load_Text(url),
    ).filter(b => b.id);

    for (const block of list) {
        if (block.id) {
            blockDefinitions[block.id] = block;
        }
    }
    console.log(
        `Loaded ${Object.keys(blockDefinitions).length} `
        + 'block definitions',
    );

    setTimeout(() => {
        _Load_Block_Type_List_From_Local();
    }, 250);

    Set_Global('blockDefinitions', blockDefinitions);
}

/**
 * Pre-load block models from the server in the background.
 * Collects model names from block definitions plus their parent chains.
 */
export async function _Load_Models() {
    const registry = Get_Registry();
    const prefix   = _Get_Prefix();
    const base     = `${prefix}static/block-models/`;
    const visited  = new Set();

    // Collect all model names from block definitions
    const model_names = new Set();
    for (const block of Object.values(blockDefinitions)) {
        if (block.model) {
            model_names.add(block.model);
        }
    }

    // Load a model and its parent chain recursively
    async function load_chain(name) {
        if (visited.has(name) || registry[name]) {
            return;
        }
        visited.add(name);

        try {
            const resp = await fetch(`${base}${name}.json`);
            if (!resp.ok) {
                return;
            }
            const model = await resp.json();
            registry[name] = model;

            // Recursively load parent
            if (model.parent) {
                // Extract model name from parent ref (e.g. "minecraft:block/cube_all" → "cube_all")
                const parent_clean = model.parent
                    .replace(/^minecraft:/, '')
                    .replace(/^block\//, '');
                await load_chain(parent_clean);
            }
        } catch {
            // Silently skip models that fail to load
        }
    }

    await Promise.all(
        Array.from(model_names).map(name => load_chain(name)),
    );

    console.log(
        `Loaded ${registry.Size()} block models`
        + ` (${registry.Size() - model_names.size} parents)`,
    );
}

/**
 * Load additional block definitions from local storage.
 */
function _Load_Block_Type_List_From_Local() {
    const stored = localStorage.getItem('blockDefinitions');
    if (!stored) {
        return;
    }
    let added_count = 0;
    try {
        const stored_definitions = JSON.parse(stored);
        for (const block of stored_definitions) {
            if (block.id) {
                blockDefinitions[block.id] = block;
                added_count++;
            }
        }
        console.log(
            `Loaded ${added_count} block definitions `
            + 'from local storage',
        );
    } catch (err) {
        console.error(
            'Failed to parse stored block definitions, '
            + 'ignoring stored data',
            err,
        );
    }
}

/**
 * Full load: block definitions, block models, chunk world.
 * @returns {Promise<any>}
 */
export async function Load() {
    await _Load_Block_Data();

    // Kick off model loading in background (not awaited)
    _Load_Models();

    Set_Global('Chunk', Chunk);
    Set_Global('BlockHandler', BlockHandler);
    return await Load_World();
}

/**
 * Stub world initialisation for local-development worlds.
 */
export async function Start_Local_World() {
    flags.locallySavedWorld = true;
    let block_data = STARTING_LOCAL_WORLD_BLOCK_DATA;

    try {
        const stored = localStorage.getItem('world-data');
        if (stored) {
            block_data = JSON.parse(stored);
        }
    } catch (err) {
        console.error(err);
    }

    if (!(block_data instanceof Array)) {
        block_data = STARTING_LOCAL_WORLD_BLOCK_DATA;
    }

    for (const [x, y, z, id] of block_data) {
        Set(x, y, z, id);
    }
}

/**
 * Reset the local world and reload the page.
 */
export function Reset_Local_World() {
    localStorage.removeItem('world-data');
    window.location.reload();
}

// PRIVATE FUNCTIONS

/**
 * Persist a block change to the local world store.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} id
 */
async function _Update_Local_World_Data(x, y, z, id) {
    let block_data = STARTING_LOCAL_WORLD_BLOCK_DATA;
    try {
        const stored = localStorage.getItem('world-data');
        if (stored) {
            block_data = JSON.parse(stored);
        }
    } catch (err) {
        console.error(err);
    }

    const block = block_data.find(
        ([bx, by, bz]) => bx === x && by === y && bz === z,
    );
    if (block) {
        block[3] = id;
    } else {
        block_data.push([x, y, z, id]);
    }
    localStorage.setItem('world-data', JSON.stringify(block_data));
}

// For debug
window['WorldHandler'] = {
    Is_Solid_Block,
    Get_Chunk_At_World_Position,
    Get_Chunk,
    World_Position_To_Chunk,
    Get,
    Set,
    Load,
};
