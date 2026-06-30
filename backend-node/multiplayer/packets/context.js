

import { Get_Block_Definitions } from '../../lib/blocks/block_shared_storage.js';
import { Server_Chunk } from '../../lib/server_chunk.js';
import { Server_Region } from '../../lib/server_region.js';
import { Get_Player_Context_Pose, player_cache } from '../../lib/player_storage.js';
import { sleep } from '../../utils/sleep.js';


/**
 * Initializes a context.
 *
 * The "setup" is the first client packet and is responsible for setting up a player session.
 */

function Get_Surrounding_Offsets() {
    return [
        [0, 0, 0], [-1, 0, 0],
        [0, -1, 0], [0, 0, -1],
        [0, 0, 1], [0, 1, 0],
        [1, 0, 0], [-1, -1, 0],
        [-1, 0, -1], [-1, 0, 1],
        [-1, 1, 0], [0, -1, -1],
        [0, -1, 1], [0, 1, -1],
        [0, 1, 1], [1, -1, 0],
        [1, 0, -1], [1, 0, 1],
        [1, 1, 0], [-1, -1, -1],
        [-1, -1, 1], [-1, 1, -1],
        [-1, 1, 1], [1, -1, -1],
        [1, -1, 1], [1, 1, -1],
        [1, 1, 1],
    ];
}

export default async function context(payload, ctx) {
    if (!ctx.player?.id) {
        throw new Error('Missing player context: Send setup first.');
    }
    const offsets = await Get_Surrounding_Offsets();
    ctx.pose = Get_Player_Context_Pose(payload, ctx);

    if (ctx.pose === null || ctx.pose === undefined || ctx.pose[0] === null || ctx.pose[0] === undefined) {
        throw new Error(`Invalid player pose: ${JSON.stringify(ctx.pose)}`);
    }

    const regions_pos = offsets.map((offs) => offs.map((off, j) => off * 64 + ctx.pose[j]));
    const chunks_pos = offsets.map((offs) => offs.map((off, j) => off * 16 + ctx.pose[j]));

    const regions = regions_pos.map((pos) => Server_Region.fromAbsolute(pos));
    const chunks = chunks_pos.map((pos) => Server_Chunk.fromAbsolute(pos));

    await sleep(50);

    for (let i = regions.length - 1; i > 0; i--) {
        if (!regions[i].existsSync()) {
            regions.splice(i, 1);
        }
    }
    for (let i = chunks.length - 1; i > 0; i--) {
        if (!chunks[i].existsSync()) {
            chunks.splice(i, 1);
        }
    }

    if (chunks.length) {
        await chunks[0].load();
    } else {
    // If no chunks exist, load the first from the original list
        const fallback = Server_Chunk.fromAbsolute(chunks_pos[0]);
        await fallback.load();
        chunks.push(fallback);
    }

    if (regions.length) {
        await regions[0].load();
        if (player_cache.size === 0 && Object.keys(regions[0].state?.entities || {}).length) {
            console.warn('Empty player cache but player cache from first region:', regions[0].id);
            for (const e of regions[0].state.entities) {
                console.log('Entity in region:', e);
            }
        }
    }

    if (payload.blockTypeTimes) {
        ctx.blockTypeTimes = payload.blockTypeTimes;
    }

    const blocks = await Get_Block_Definitions();

    for (const id in blocks) {
        if (ctx.blockTypeTimes && ctx.blockTypeTimes[id] && blocks[id].data && blocks[id].data.changed && blocks[id].data.changed <= ctx.blockTypeTimes[id]) {
            console.log('Removing unchanged block type from context:', id, blocks[id].data.key);
            delete blocks[id];
        }
    }

    return {
        player: ctx.player,
        regions: regions.map((r, _i) => ({
            id: r.id,
        })),
        chunks: chunks.map((c, _i) => ({
            id: c.id,
        })),
        blocks,
    };
}
