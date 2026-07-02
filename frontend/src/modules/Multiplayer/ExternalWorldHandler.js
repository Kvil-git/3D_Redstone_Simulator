// IMPORTS

import { position } from '../InputHandler.js';
import * as WorldHandler from '../../world/WorldHandler.js';

// CONSTANTS

const chunk_update_lookup = [];
for (let cx = -3; cx <= 3; cx++) {
    for (let cy = -3; cy <= 3; cy++) {
        for (let cz = -3; cz <= 3; cz++) {
            const dist = Math.abs(cx) + Math.abs(cy) + Math.abs(cz);
            chunk_update_lookup.push({ cx, cy, cz, dist });
        }
    }
}
chunk_update_lookup.sort((a, b) => a.dist - b.dist);

// MODULE-LEVEL VARIABLES

const chunk_update_index = 0;

/** @typedef {{cx: number; cy: number; cz: number, lastModifiedAt: number, blocks: any[]}} ServerChunkData */
/** @typedef {{mesh: any; lastModifiedAt: number}} ClientChunkData */

const chunk_fetch_status = {
    inprogress: false,
};

/** @type {Record<string, ClientChunkData>} */
const chunk_data = {};

// PRIVATE FUNCTIONS

/**
 * @param {number} cx
 * @param {number} cy
 * @param {number} cz
 * @param {ServerChunkData} serverChunk
 */
function _Process_Chunk_Load(cx, cy, cz, serverChunk) {
    const key = `${cx},${cy},${cz}`;
    const data = {
        mesh: null,
        lastModifiedAt: serverChunk.lastModifiedAt,
    };
    chunk_data[key] = data;
    console.log('Loading chunk', cx, cy, cz);
    const chunk = WorldHandler.Get_Chunk(cx, cy, cz, true);
    data.mesh = chunk.mesh;
}

// PUBLIC API

/**
 * Updates the external world by fetching chunk data from the server.
 */
export function Update_External_World() {
    // disabled for now
}
