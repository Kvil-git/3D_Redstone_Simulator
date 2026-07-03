/*
 * Legacy Block Data
 *
 * Hardcoded block definitions for fallback/reference, plus helper
 * functions to access the network-loaded BlockData object.
 */

import { noise4d } from '../libs/SimplexNoise.js';

// PRIVATE FUNCTIONS

/**
 * Select a pseudo-random texture from the block's textureList.
 * @param {number} side_number
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {string}
 */
function Get_Reproducibly_Random_Available_Texture(side_number, x, y, z) {
    const texture_list = this.textureList;
    const random_index = Math.abs(
        Math.floor((noise4d(x, y, z, side_number) * 1000)),
    ) % texture_list.length;

    return texture_list[random_index];
}

window['Get_Reproducibly_Random_Available_Texture']
    = Get_Reproducibly_Random_Available_Texture;

// DATA

const legacy_block_data = [{
    name: 'Air',
}, {
    name:                  'Stone',
    texture:               Get_Reproducibly_Random_Available_Texture,
    textureList: [
        'stone0.png', 'stone1.png', 'stone2.png', 'stone3.png',
        'stone4.png', 'stone5.png', 'stone6.png', 'stone7.png',
    ],
}, {
    name:    'Wooden Planks',
    texture: 'plank.png',
}, {
    name:    'Stone Brick',
    texture: 'stonebrick.png',
}, {
    name:    'Smooth Standstone',
    texture: Get_Reproducibly_Random_Available_Texture,
    textureList: [
        'sandstone0.png', 'sandstone1.png',
        'sandstone2.png', 'sandstone3.png',
    ],
}, {
    name:       'Redstone Dust',
    faceCount:  1,
    isSolid:    false,
    isRedstone: true,
    texture:    'redstone-full-off.png',
    textureList: [
        'redstone-full-off.png',
        'redstone-line-off.png',
        'redstone-intersection-off.png',
        'redstone-corner-off.png',
    ],
}, {
    name:       'Redstone Dust',
    faceCount:  1,
    isSolid:    false,
    isRedstone: true,
    texture:    'redstone-full-on.png',
    textureList: [
        'redstone-full-on.png',
        'redstone-line-on.png',
        'redstone-intersection-on.png',
        'redstone-corner-on.png',
    ],
}, {
    name:     'Redstone Torch Off',
    isTorch:  true,
    isSolid:  false,
    texture:  {
        top:    'redstone-torch-top-off.png',
        bottom: 'redstone-torch-bottom.png',
        left:   'redstone-torch-off.png',
        right:  'redstone-torch-off.png',
        front:  'redstone-torch-off.png',
        back:   'redstone-torch-off.png',
    },
}, {
    name:     'Redstone Torch On',
    faceCount: 5,
    isTorch:  true,
    isSolid:  false,
    texture:  {
        top:    'redstone-torch-top-on.png',
        bottom: 'redstone-torch-bottom.png',
        left:   'redstone-torch-on.png',
        right:  'redstone-torch-on.png',
        front:  'redstone-torch-on.png',
        back:   'redstone-torch-on.png',
    },
}];

// MODULE-LEVEL VARIABLES

const BlockData = {
    '1':  { data: { texture: ['stone0.png'],             hardness: 1.5, blast_resistance: 6,               loaded: 1752231148543 }, key: 'STONE',       id: 1 },
    '2':  { data: { texture: 'copper_ore.png',                                                                     loaded: 1752231148544 }, key: 'COPPER_ORE',  id: 2 },
    '3':  { data: { texture: 'water_still.png',                                                                     loaded: 1752231148544 }, key: 'WATER',       id: 3 },
    '4':  { data: { texture: 'granite.png',                                                                         loaded: 1752231148545 }, key: 'GRANITE',     id: 4 },
    '5':  { data: { texture: ['grass_path_top.png', 'grass_path_side.png', 'dirt.png'], hardness: 0.6, name: 'Grass Block', is_solid: true, loaded: 1752231148545 }, key: 'GRASS_BLOCK', id: 5 },
    '6':  { data: { texture: 'oak_log.png',                                                                         loaded: 1752231148546 }, key: 'OAK_LOG',     id: 6 },
    '7':  { data: { texture: 'unknown.png',                                                                         loaded: 1752231148547 }, key: 'SHORT_GRASS', id: 7 },
    '8':  { data: { texture: 'oak_leaves.png',                                                                      loaded: 1752231148548 }, key: 'OAK_LEAVES',  id: 8 },
    '9':  { data: { texture: 'birch_log.png',                                                                       loaded: 1752231148548 }, key: 'BIRCH_LOG',   id: 9 },
    '10': { data: { texture: 'unknown.png',                                                                         loaded: 1752231148548 }, key: 'BIRCH_LEAVES', id: 10 },
    '11': { data: { texture: 'dirt.png',                                                                            loaded: 1752231148549 }, key: 'DIRT',        id: 11 },
    '12': { data: { texture: 'acacia_leaves.png',                                                                   loaded: 1752231148549 }, key: 'ACACIA_LEAVES', id: 12 },
    '13': { data: { texture: 'andesite.png',                                                                        loaded: 1752231148549 }, key: 'ANDESITE',    id: 13 },
    '14': { data: { texture: 'unknown.png',                                                                         loaded: 1752231148549 }, key: 'GLOW_LICHEN', id: 14 },
    '15': { data: { texture: 'unknown.png',                                                                         loaded: 1752231148549 }, key: 'DIORITE',     id: 15 },
    '16': { data: { texture: 'gravel.png',                                                                          loaded: 1752231148550 }, key: 'GRAVEL',      id: 16 },
    '17': { data: { texture: 'jungle_leaves.png',                                                                   loaded: 1752231148551 }, key: 'JUNGLE_LEAVES', id: 17 },
    '18': { data: { texture: 'vine.png',                                                                            loaded: 1752231148551 }, key: 'VINE',        id: 18 },
    '19': { data: { texture: 'unknown.png',                                                                         loaded: 1752231148551 }, key: 'COAL_ORE',    id: 19 },
    '20': { data: { texture: ['jungle_log.png', 'jungle_log_top.png'], hardness: 2, solid: true,                   loaded: 1752231148552 }, key: 'JUNGLE_LOG',  id: 20 },
    '21': { data: { texture: 'fern.png',                                                                            loaded: 1752231148552 }, key: 'FERN',        id: 21 },
    '22': { data: { texture: 'iron_ore.png',                                                                        loaded: 1752231148552 }, key: 'IRON_ORE',    id: 22 },
    '23': { data: { texture: 'dandelion.png',                                                                       loaded: 1752231148552 }, key: 'DANDELION',   id: 23 },
    '24': { data: { texture: 'redstone-line-off.png', is_solid: false,                                             loaded: 1752231148552 }, key: 'REDSTONE_WIRE', id: 24 },
    '25': { data: { texture: 'redstone-torch-on.png', is_solid: false,                                             loaded: 1752231148552 }, key: 'REDSTONE_TORCH', id: 25 },
    '26': { data: { texture: 'repeater-off.png', is_solid: false,                                                  loaded: 1752231148552 }, key: 'REPEATER', id: 26 },
    '27': { data: { texture: 'comparator-off.png', is_solid: false,                                                loaded: 1752231148552 }, key: 'COMPARATOR', id: 27 },
    '28': { data: { texture: 'redstone_block.png',                                                                  loaded: 1752231148552 }, key: 'REDSTONE_BLOCK', id: 28 },
    '29': { data: { texture: 'redstone-lamp-off.png', is_solid: true,                                              loaded: 1752231148552 }, key: 'REDSTONE_LAMP', id: 29 },
    '30': { data: { texture: 'lever.png', is_solid: false,                                                          loaded: 1752231148552 }, key: 'LEVER', id: 30 },
};

// PUBLIC API

/**
 * Get the block data object for a given ID.
 * @param {number|string} block_id
 * @returns {object|undefined}
 */
export function Get_Block_Data(block_id) {
    return BlockData[String(block_id)];
}

/**
 * Get the texture string or array for a block ID.
 * @param {number|string} block_id
 * @returns {string|string[]|null}
 */
export function Get_Block_Texture(block_id) {
    const block = Get_Block_Data(block_id);
    if (!block || !block.data) {
        return null;
    }
    return block.data.texture;
}

/**
 * Get the human-readable name for a block ID.
 * @param {number|string} block_id
 * @returns {string}
 */
export function Get_Block_Name(block_id) {
    const block = Get_Block_Data(block_id);
    if (!block) {
        return 'Unknown';
    }
    return block.data?.name || block.key || 'Unknown';
}

/**
 * Check whether a block is solid.
 * @param {number|string} block_id
 * @returns {boolean}
 */
export function Is_Block_Solid(block_id) {
    const block = Get_Block_Data(block_id);
    if (!block || !block.data) {
        return true;
    }
    const solid = block.data.is_solid;
    return solid !== false && block.data.solid !== false;
}

/**
 * Create a legacy-compatible adapter object for a block ID.
 * @param {number|string} block_id
 * @returns {object}
 */
export function Create_Legacy_Adapter(block_id) {
    const block_data = Get_Block_Data(block_id);
    if (!block_data) {
        return { name: 'Air' };
    }

    const texture_val  = Get_Block_Texture(block_id);
    const texture_list = Array.isArray(texture_val)
        ? texture_val
        : [texture_val].filter(Boolean);

    return {
        name:       Get_Block_Name(block_id),
        texture:    texture_val,
        isSolid:    Is_Block_Solid(block_id),
        faceCount:  block_data.data?.faceCount,
        isRedstone: block_data.data?.isRedstone,
        isTorch:    block_data.data?.isTorch,
        textureList: texture_list,
    };
}

/**
 * Log a migration-help message to the console.
 */
export function Migrate_To_New_Format() {
    console.log(
        'BlockData has been migrated to new network-based format',
    );
    console.log(
        'Use Get_Block_Data(id), Get_Block_Texture(id), '
        + 'Get_Block_Name(id), Is_Block_Solid(id) functions',
    );
}

// CLASS DEFINITIONS

/**
 * Proxy to handle legacy array-like access on the BlockData object.
 */
export const BlockDataLegacyProxy = new Proxy(BlockData, {
    get(target, prop) {
        if (
            typeof prop === 'string'
            && !isNaN(Number(prop))
            && prop !== 'length'
        ) {
            return Create_Legacy_Adapter(parseInt(prop, 10));
        }
        return target[prop];
    },
    has(target, prop) {
        if (typeof prop === 'string' && !isNaN(Number(prop))) {
            return target[prop] !== undefined;
        }
        return prop in target;
    },
});

export { legacy_block_data };
export default BlockData;
