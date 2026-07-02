/*
 * WorldBlock
 *
 * Represents a single block instance at a position in the world.
 */

import BlockData from '../../data/LegacyBlockData.js';

// CLASS DEFINITIONS

export default class WorldBlock {
    /**
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} id
     * @param {string | string[] | string[][]} texture
     */
    constructor(x, y, z, id, texture) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.id = id;
        /** @type {any} */
        this.data = BlockData[id];
        this.texture = texture;
    }
}
