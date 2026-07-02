/*
 * Block Data API
 *
 * Handles communication with the backend block data API endpoints.
 */

// CONSTANTS

const BACKEND_URL = 'http://localhost:3000';

// PUBLIC API

/**
 * Load all block definitions from the backend.
 * @returns {Promise<object>} Block data object (empty object on failure).
 */
export async function Load_Block_Data_From_Backend() {
    try {
        const response = await fetch(`${BACKEND_URL}/api/blocks`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Failed to load block data from backend:', error);
        return {};
    }
}

/**
 * Load a single block definition by ID.
 * @param {number|string} block_id
 * @returns {Promise<object|null>} Block data or null on failure.
 */
export async function Get_Block_Data_From_Backend(block_id) {
    try {
        const response = await fetch(`${BACKEND_URL}/api/blocks/${block_id}`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error(`Failed to load block data for ID ${block_id}:`, error);
        return null;
    }
}

/**
 * Load the texture path for a block by ID.
 * @param {number|string} block_id
 * @returns {Promise<string|null>} Texture path or null on failure.
 */
export async function Load_Block_Texture(block_id) {
    try {
        const response = await fetch(
            `${BACKEND_URL}/api/blocks/${block_id}/texture`,
        );
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        return data.texture;
    } catch (error) {
        console.error(
            `Failed to load texture for block ID ${block_id}:`, error,
        );
        return null;
    }
}
