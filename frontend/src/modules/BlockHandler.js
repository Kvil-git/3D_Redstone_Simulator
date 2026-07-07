/*
 * BlockHandler
 *
 * Texture resolution and block-data lookup utilities.
 */

import { Set_Global } from '../utils/g.js';
import { noise4d } from '../libs/SimplexNoise.js';
import { Get_Registry } from '../classes/blockModels/BlockModel_Registry.js';
import { Get_Model_For_Block } from '../classes/blockModels/BlockModel_Resolver.js';

// CONSTANTS

export const FALLBACK_TEXTURE = 'unknown.png';

// SIDE NUMBER → FACE NAME mapping (MC convention):
//   0 = Front (+z) → south
//   1 = Back  (-z) → north
//   2 = Right (+x) → east
//   3 = Left  (-x) → west
//   4 = Top   (+y) → up
//   5 = Bottom(-y) → down
const SIDE_TO_FACE = ['south', 'north', 'east', 'west', 'up', 'down'];

// MODULE-LEVEL VARIABLES

const WARN_MISSING = {};

// PRIVATE FUNCTIONS

/**
 * Convert a numeric side ID to a side name string.
 * @param {number} side
 * @returns {string|undefined}
 */
function Get_Side_Name(side) {
    return ({
        '0': 'left',
        '1': 'right',
        '2': 'front',
        '3': 'back',
        '4': 'top',
        '5': 'bottom',
    }[side]);
}

// PUBLIC API

/**
 * Resolve the best texture for a block on a given side.
 * @param {any}    block_data
 * @param {number} side_number
 * @param {number} [x]
 * @param {number} [y]
 * @param {number} [z]
 * @returns {string}
 */
export function Get_Texture_From_Block(
    block_data, side_number, x = 0, y = 0, z = 0,
) {
    // Model-based texture resolution (when model is cached).
    const block_def = block_data?.data || block_data;
    if (block_def?.model) {
        const model_info = Get_Model_For_Block(block_def, Get_Registry());
        if (model_info) {
            const face = SIDE_TO_FACE[side_number];
            const tex  = model_info.face_textures[face];
            if (tex && tex !== FALLBACK_TEXTURE) {
                return tex;
            }
        }
    }

    // Direct string texture (fast path)
    if (
        block_data?.texture
        && typeof block_data?.texture === 'string'
        && block_data.texture !== FALLBACK_TEXTURE
    ) {
        return block_data.texture;
    }

    const options = ['texture', 'textures', 'textureList'];
    const entries = [];

    for (const opt of options) {
        if (Object.prototype.hasOwnProperty.call(block_data, opt)) {
            entries.push([1, block_data, opt]);
            if (typeof block_data[opt] === 'function') {
                entries[entries.length - 1][0] += 10;
            }
        }
        if (block_data?.data && Object.prototype.hasOwnProperty.call(block_data.data, opt)) {
            entries.push([2, block_data?.data, opt]);
            if (typeof block_data[opt] === 'function') {
                entries[entries.length - 1][0] += 10;
            }
        }
        if (
            block_data?.data?.data
            && Object.prototype.hasOwnProperty.call(
                block_data.data.data, opt,
            )
        ) {
            entries.push([3, block_data?.data?.data, opt]);
            if (typeof block_data[opt] === 'function') {
                entries[entries.length - 1][0] += 10;
            }
        }
    }

    const sorted = entries
        .sort((a, b) => a[0] - b[0])
        .map(([, obj, key]) => obj[key]);

    const filtered = sorted.flatMap(
        a => (
            typeof a === 'string' && a && a !== FALLBACK_TEXTURE
                ? [a]
                : a instanceof Array
                    ? a
                    : []
        ),
    );

    if (filtered.length === 0) {
        if (!WARN_MISSING[block_data?.id]) {
            WARN_MISSING[block_data?.id] = true;
            console.warn(
                'Block data is missing texture information entirely:',
                block_data,
            );
        }
        return FALLBACK_TEXTURE;
    }

    const candidates = [];

    for (const value of filtered) {
        if (value && typeof value === 'string') {
            candidates.push(value);
            continue;
        }
        if (!value || (value instanceof Array && !value.length)) {
            continue;
        }
        if (
            value instanceof Array
            && value.length === 1
            && value[0]
            && typeof value[0] === 'string'
        ) {
            candidates.push(value[0]);
            continue;
        }
        if (
            value instanceof Array
            && value.length === 2
            && value[0]
            && value[1]
        ) {
            candidates.push(
                value[side_number === 4 || side_number === 5 ? 0 : 1],
            );
            continue;
        }
        if (
            value instanceof Array
            && value.length === 3
            && value[0]
            && value[1]
            && value[2]
        ) {
            candidates.push(
                value[
                    side_number < 4
                        ? 1
                        : side_number === 4
                            ? 0
                            : 2
                ],
            );
            continue;
        }
        if (value instanceof Array && value.length === 6 && value[side_number]) {
            candidates.push(value[side_number]);
            continue;
        }
        if (value instanceof Array && value.length > 0) {
            const random_index = Math.abs(
                Math.floor(noise4d(x, y, z, side_number) * 1000),
            ) % value.length;
            candidates.push(value[random_index]);
            continue;
        }
        if (!(value instanceof Array) && typeof value === 'object') {
            const side_name = Get_Side_Name(side_number);
            if (!value[side_name]) {
                console.warn(
                    'Missing texture for side '
                    + `"${side_name}" on block with object texture`,
                );
                if (block_data.id !== 10) {
                    continue;
                }
            }
            if (value[side_name]) {
                candidates.push(value[side_name]);
            }
        }
        if (value instanceof Function) {
            const texture = value.call(
                block_data.data, side_number, x, y, z,
            );
            if (!value.includes(texture)) {
                console.warn(
                    'Texture list for side '
                    + `"${Get_Side_Name(side_number)}" `
                    + `(${side_number}) at ${x},${y},${z} returned `
                    + 'a value out of the declared texture list options',
                );
            }
            if (value && typeof texture === 'string') {
                candidates.push(texture);
            } else {
                console.warn(
                    'Texture list for side '
                    + `"${Get_Side_Name(side_number)}" `
                    + `(${side_number}) at ${x},${y},${z} returned`,
                    texture,
                );
            }
        }
    }

    const refiltered = candidates.filter(
        a => a && a !== FALLBACK_TEXTURE,
    );

    if (refiltered.length === 0) {
        if (!WARN_MISSING[block_data?.id]) {
            WARN_MISSING[block_data?.id] = true;
            console.warn(
                'Block data texture information is empty after '
                + 'processing:',
                block_data,
            );
        }
        return;
    }

    return refiltered.find(Boolean);
}

/**
 * Get the texture list for a block.
 * @param {any} block
 * @returns {string[]}
 */
export function Get_Texture_List_From_Block(block) {
    if (block.textureList) {
        return block.textureList;
    }
    if (typeof block.texture === 'string') {
        return [block.texture];
    }
    if (typeof block.texture === 'object') {
        return [
            block.texture[Get_Side_Name(0)],
            block.texture[Get_Side_Name(1)],
            block.texture[Get_Side_Name(2)],
            block.texture[Get_Side_Name(3)],
            block.texture[Get_Side_Name(4)],
            block.texture[Get_Side_Name(5)],
        ];
    }
    console.warn('Texture list is empty and block is fully out of');
    return [];
}

/**
 * Get the texture for a specific block and side.
 * @param {any}    block
 * @param {number} side
 * @returns {string}
 */
export function Get_Block_Texture(block, side) {
    if (!block || typeof side !== 'number') {
        console.warn(
            'Invalid parameters passed to Get_Block_Texture:',
            { block, side },
        );
        return FALLBACK_TEXTURE;
    }

    const texture = Get_Texture_From_Block(block, side);
    console.log(
        'Get_Block_Texture result:',
        { blockId: block?.id, side, texture },
    );
    return texture || FALLBACK_TEXTURE;
}

Set_Global('getTextureFromBlock', Get_Texture_From_Block);
Set_Global('getTextureListFromBlock', Get_Texture_List_From_Block);
