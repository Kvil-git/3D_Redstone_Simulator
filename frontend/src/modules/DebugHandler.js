// IMPORTS

import { Get, Set } from '../world/WorldHandler.js';

// CONSTANTS

// MODULE-LEVEL VARIABLES

// PRIVATE FUNCTIONS

/**
 * @param {number} cx
 * @param {number} cy
 * @param {number} cz
 */
async function _Get_World_Chunk_At(cx, cy, cz) {
    const response = await fetch(`/get-chunk-at/?x=${cx}&y=${cy}&z=${cz}`);
    const data = await response.text();
    return JSON.parse(data);
}

/**
 * @param {number} cx
 * @param {number} cy
 * @param {number} cz
 * @param {number} range
 * @returns {Promise<{x: number, y: number, z: number, history: {id: number, date: string, actor: string}[]}[]>}
 */
async function _Get_History_Around_Position(cx, cy, cz, range = 2) {
    if (
        typeof cx !== 'number'
        || typeof cy !== 'number'
        || typeof cz !== 'number'
        || isNaN(cx)
        || isNaN(cy)
        || isNaN(cz)
    ) {
        return null;
    }
    /** @type {{ox: number; oy: number; oz: number; chunk: ChunkObject}[]} */
    const chunk_list = [];
    for (let x = cx - range; x <= cx + range; x++) {
        for (let y = cy - range; y <= cy + range; y++) {
            for (let z = cz - range; z <= cz + range; z++) {
                const chunk = await _Get_World_Chunk_At(x, y, z);
                if (!chunk) {
                    continue;
                }
                chunk_list.push({
                    ox: x * 16,
                    oy: y * 16,
                    oz: z * 16,
                    chunk,
                });
            }
        }
    }

    const block_event_list = [];
    for (const { ox, oy, oz, chunk } of chunk_list) {
        for (const y in chunk.blocks) {
            for (const x in chunk.blocks[y]) {
                for (const z in chunk.blocks[y][x]) {
                    const ix = parseInt(x, 10);
                    const iy = parseInt(y, 10);
                    const iz = parseInt(z, 10);
                    block_event_list.push({
                        x: ox + ix,
                        y: oy + iy,
                        z: oz + iz,
                        history: chunk.blocks[y][x][z],
                    });
                }
            }
        }
    }

    return block_event_list;
}

// PUBLIC API

/**
 * @param {number} cx
 * @param {number} cy
 * @param {number} cz
 * @param {number} range
 */
export async function Relive_World(cx, cy, cz, range = 2) {
    console.log('Relive disabled');
}
