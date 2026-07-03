/*
 * Redstone Component Types
 *
 * Registry mapping block type IDs to their redstone component type.
 */

// CONSTANTS

export const COMPONENT_WIRE           = 'wire';
export const COMPONENT_TORCH          = 'torch';
export const COMPONENT_REPEATER       = 'repeater';
export const COMPONENT_COMPARATOR     = 'comparator';
export const COMPONENT_LAMP           = 'lamp';
export const COMPONENT_LEVER          = 'lever';
export const COMPONENT_SOURCE_BLOCK   = 'source_block';

// Block IDs
export const BLOCK_ID_WIRE           = 24;
export const BLOCK_ID_TORCH          = 25;
export const BLOCK_ID_REPEATER       = 26;
export const BLOCK_ID_COMPARATOR     = 27;
export const BLOCK_ID_SOURCE_BLOCK   = 28;
export const BLOCK_ID_LAMP           = 29;
export const BLOCK_ID_LEVER          = 30;

const COMPONENT_BY_ID = {
    24: COMPONENT_WIRE,
    25: COMPONENT_TORCH,
    26: COMPONENT_REPEATER,
    27: COMPONENT_COMPARATOR,
    28: COMPONENT_SOURCE_BLOCK,
    29: COMPONENT_LAMP,
    30: COMPONENT_LEVER,
};

const POWER_SOURCE_IDS = new Set([
    25, // torch (when emitting)
    28, // redstone block
    30, // lever (when powered on)
]);

const DIRECTIONAL_IDS = new Set([
    26, // repeater
    27, // comparator
]);

// PUBLIC API

/**
 * Get the component type for a block ID.
 * @param {number|null|undefined} block_id
 * @returns {string|null}
 */
export function Get_Component_Type(block_id) {
    if (block_id == null || typeof block_id !== 'number') {
        return null;
    }
    return COMPONENT_BY_ID[block_id] || null;
}

/**
 * Check whether a block ID is a redstone component.
 * @param {number|null|undefined} block_id
 * @returns {boolean}
 */
export function Is_Redstone_Component(block_id) {
    if (block_id == null || typeof block_id !== 'number') {
        return false;
    }
    return block_id in COMPONENT_BY_ID;
}

/**
 * Check whether a block ID can act as a power source.
 * @param {number|null|undefined} block_id
 * @returns {boolean}
 */
export function Is_Power_Source(block_id) {
    if (block_id == null || typeof block_id !== 'number') {
        return false;
    }
    return POWER_SOURCE_IDS.has(block_id);
}

/**
 * Check whether a block ID is directional (repeater, comparator).
 * @param {number|null|undefined} block_id
 * @returns {boolean}
 */
export function Is_Directional(block_id) {
    if (block_id == null || typeof block_id !== 'number') {
        return false;
    }
    return DIRECTIONAL_IDS.has(block_id);
}
