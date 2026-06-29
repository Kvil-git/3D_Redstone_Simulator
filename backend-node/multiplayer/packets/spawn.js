import { Server_Chunk } from '../../lib/server_chunk.js';
import { connected_player_entities, Server_Region } from '../../lib/server_region.js';
import { Get_Player_Context_Pose, Save_Player } from '../../lib/player_storage.js';

export default async function spawn(payload, ctx) {
    if (!ctx.player || typeof ctx.player !== 'object') {
        throw new Error('Invalid context object: Player is not initialized');
    }
    if (ctx.player.entity) {
        console.log(
            'Received spawn entity event with', payload, 'but player entity already exists:', ctx.player.entity, 'of player',
            ctx.player,
        );
    }
    if (!ctx.send) {
        throw new Error('Context does not have a send function');
    }
    if (!ctx.player) {
        throw new Error('Context does not have a player entry');
    }
    if (payload.type !== 'spawn') {
        throw new Error('Invalid spawn packet type');
    }
    if (isNaN(payload.replyId)) {
        throw new Error('Invalid spawn packet missing reply id');
    }
    const is_payload_with_offset = typeof payload.offset === 'number' && !isNaN(payload.offset);
    if (is_payload_with_offset) {
        ctx.offset = payload.offset;
    } else if (typeof ctx.offset !== 'number' || isNaN(ctx.offset)) {
        ctx.offset = 0;
    }
    ctx.pose = Get_Player_Context_Pose(payload, ctx);
    ctx.entity_id = ctx.entity_id || payload.entity_id;
    let entity;
    let closest;
    let distance = undefined;
    for (let i = 0; i < ctx.player.entities.length && ctx.entity_id; i++) {
        const e = ctx.player.entities[i];
        if (e.pose && e.pose instanceof Array && e.pose.length > 3) {
            e.region = Server_Region.fromAbsolute(e.pose).id;
        }
        if (e.region) {
            const r = Server_Region.from(e.region);
            if (r.state && r.state.entities && r.state.entities[e.id]) {
                if (e.id === ctx.entity_id) {
                    console.log('Cannot reuse entity', e.id, 'for player', ctx.player.id, 'because it is already spawned at', r.id);
                }
                continue;
            }
        }
        if (e.id === ctx.entity_id) {
            entity = e;
        }
        if (e.pose && e.pose instanceof Array && e.pose.length > 3) {
            const dx = e.pose[0] - ctx.pose[0];
            const dy = e.pose[1] - ctx.pose[1];
            const dz = e.pose[2] - ctx.pose[2];
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (isNaN(d)) {
                continue;
            }
            if (distance === undefined || distance > d) {
                distance = d;
                closest = e;
            }
        }
    }
    let health = ctx.health || ctx.player.health;
    let max_health = ctx.max_health || ctx.player.max_health;
    health = typeof health !== 'number' || isNaN(health) ? 20 : health;
    max_health = typeof max_health !== 'number' || isNaN(max_health) ? 20 : max_health;
    if (!entity && closest && distance !== undefined) {
        entity = closest;
        console.log('Using closest entity', entity.id, 'for player', ctx.player.id, 'at distance', distance.toFixed(2));
    }
    if (entity) {
        console.log('Matched entity id', entity.id, 'for player', ctx.player.id, 'at spawn:', entity);
        ctx.entity_id = entity.id;
        if (entity.pose) {
            ctx.pose = entity.pose;
        } else {
            entity.pose = ctx.pose;
        }
    }
    if (!ctx.player.entities || !(ctx.player.entities instanceof Array)) {
        ctx.player.entities = entity ? [entity] : [];
    }
    if (typeof ctx.entity_id !== 'string' || !ctx.entity_id || ctx.entity_id.length < 5) {
    // Find an unused entity id
        if (ctx.player.entities && ctx.player.entities instanceof Array && ctx.player.entities.length) {
            entity = ctx.player.entities.find(e => e.id && !connected_player_entities[e.id]);
        }
        if (entity) {
            ctx.entity_id = entity.id;
            ctx.pose = entity.pose || ctx.pose;
        }
    }
    if (entity) {
        console.log('Assigned existing entity', entity.id, 'for player', ctx.player.id);
        ctx.entity_id = entity.id;
        if (entity.pose) {
            ctx.pose = entity.pose;
        } else {
            entity.pose = ctx.pose;
        }
        if (entity.name) {
            ctx.name = entity.name;
        }
        if (typeof entity.health === 'number' && !isNaN(entity.health)) {health = entity.health;}
        if (typeof entity.max_health === 'number' && !isNaN(entity.max_health)) {max_health = entity.max_health;}
    }
    if (typeof ctx.entity_id === 'string' && !ctx.entity_id.startsWith('e')) {
        ctx.entity_id = `e${ctx.entity_id.substring(0)}`;
    }
    if (typeof ctx.entity_id !== 'string' || !ctx.entity_id || ctx.entity_id.length < 5) {
        ctx.entity_id = `e${Math.random().toString(36).substring(2, 10)}`;
    }
    if (ctx.pose === null || ctx.pose === undefined || ctx.pose[0] === null || ctx.pose[0] === undefined) {
        throw new Error(`Invalid player pose: ${JSON.stringify(ctx.pose)}`);
    }
    const region = Server_Region.fromAbsolute(ctx.pose);
    if (region?.state?.entities && ctx.entity_id && region.state.entities[ctx.entity_id]) {
        console.warn('Warning: Entity', ctx.entity_id, 'already exists on region', region.id, 'for player', ctx.player.id, 'when spawning.');
    }
    ctx.region = region;
    ctx.chunk = Server_Chunk.fromAbsolute(ctx.pose);
    if (!ctx.player.entities || !(ctx.player.entities instanceof Array)) {
        ctx.player.entities = [];
    }
    if (ctx.player.entities.length > 4) {
        ctx.player.entities = ctx.player.entities.slice(0, 4);
    }
    const match = ctx.player.entities.find((e) => e && e.id === ctx.entity_id);
    const entry = { id: ctx.entity_id, region: region.id, pose: ctx.pose, health, max_health, spawned: Date.now() };
    if (match) {
        Object.assign(match, entry);
    } else {
        ctx.player.entities.unshift(entry);
    }
    ctx.player.spawned = Date.now();

    await Save_Player(ctx.player);

    const region_entities = await Promise.all(Server_Region.getSurroundingRegions(ctx.pose, 64, true).map((region) => region.getEntities()));
    const entities = region_entities.flat().filter((e) => e && e.id && e.id !== ctx.entity_id);
    const connected = entities.filter((e) => e && e.id && connected_player_entities[e.id]);

    console.log(`Found ${entities.length} nearby entities for player`, [ctx.player.name], 'at region', region.id, 'entity', ctx.entity_id);
    if (connected_player_entities[ctx.entity_id]) {
        console.log('Note: Player entity already connected on spawn', ctx.player.id, ctx.entity_id);
    }
    connected_player_entities[ctx.entity_id] = ctx;

    // emit spawn event
    ctx.entity = await region.add({
        type: 'spawn',
        id: ctx.entity_id,
        region: region.id,
        player: ctx.player.id,
        name: payload.name || ctx.player.name,
        spawned: new Date().getTime(),
        pose: ctx.pose,
        health,
        max_health,
    }, false);

    if (!ctx.entity || !ctx.entity.id) {
        throw new Error('Failed to create entity for player spawn');
    }

    ctx.health = ctx.entity.health;
    ctx.max_health = ctx.entity.max_health;

    if (ctx.entity_id !== ctx.entity.id) {
        console.log('Warning: Entity', ctx.entity.id, 'was not added on region', region.id, 'from player', ctx.player.id);
    }
    if (!region.state.entities[ctx.entity.id]) {
        console.log('Warning: Entity', ctx.entity.id, 'was not added on region', region.id, 'from player', ctx.player.id);
    }

    if (!region.state.players[ctx.player.id]) {
        console.log('Warning: Player not connected on region', region.id, 'after spawn event');
    }

    return {
        success: true,
        chunk: ctx.chunk.id,
        player: ctx.player,
        player_id: ctx.player.id,
        entity: ctx.entity,
        entity_id: ctx.entity_id,
        entities: connected,
        playerEntityList: Object.values(connected_player_entities).filter(c => c && c.player_id && c.entity_id).map(c => `${c.player_id} ${c.entity_id}`),
    };
}


