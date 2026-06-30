import { Load_Player, player_cache, Save_Player } from '../../lib/player_storage.js';
import { connected_player_entities, Server_Region } from '../../lib/server_region.js';
const debug = false;
export default async function close(packet, ctx) {
    const player_id = packet.player_id || ctx?.player_id || ctx?.player?.id;
    const entity_id = packet.entity_id || ctx?.entity_id || ctx?.entity?.id;

    debug && console.log('Received close packet:', {player_id, entity_id}, packet, ctx);

    if (entity_id && connected_player_entities[entity_id]) {
        debug && console.log('Found connected player entity:', entity_id, connected_player_entities[entity_id]);
        if (connected_player_entities[entity_id].pose instanceof Array && connected_player_entities[entity_id].pose.length > 3) {
            debug && console.log('Connected player entity pose:', connected_player_entities[entity_id].pose);
            const region = Server_Region.fromAbsolute(connected_player_entities[entity_id].pose);
            if (region && region.loaded && region.state?.entities) {
                ctx.region = region;
                debug && console.log('Connected player entity region found and loaded:', region.id);
            } else {
                debug && console.log('Connected player entity region is not loaded or not found for pose:', connected_player_entities[entity_id].pose);
            }
        } else {
            debug && console.log('Connected player entity pose is not an array:', connected_player_entities[entity_id].pose);
        }
    }

    if (entity_id) {
        if (connected_player_entities[entity_id]) {
            console.log('Player entity will be removed from connected record');
            delete connected_player_entities[entity_id];
        } else {
            console.log('Player not found in connectedPlayers:', entity_id);
        }
    } else {
        console.warn('No entity found in context of', player_id,'(cannot remove from connectedPlayers)');
    }

    if (!ctx.region && ctx.pose) {
        const region = Server_Region.fromAbsolute(ctx.pose);
        if (region.existsSync()) {
            ctx.region = region;
        }
    }
    if (ctx.region&&entity_id) {
        if (!ctx.region?.state?.entities?.[entity_id]) {
            console.warn('Warning: Closing player entity', entity_id, 'is not present on region', ctx.region.id, 'before despawn');
        }
        console.log('Sending despawn event to region:', ctx.region.id);
        await ctx.region.add({
            type: 'despawn',
            id: entity_id,
            player: ctx?.player_id || player_id || player_id,
            pose: ctx?.pose || [],
        });
        if (ctx.region?.state?.entities?.[entity_id]) {
            console.warn('Warning: Closing player entity', entity_id, 'is still present on region', ctx.region.id, 'after despawn');
        }
    }

    if (!player_id) {
        return { type: 'close', success: false, reason: 'Player not found' };
    }

    const ctx_list = player_cache.get(player_id);
    const cached = ctx_list ? ctx_list.findIndex((c) => c === ctx) : -1;
    if (cached !== -1) {
        console.log('Player will be removed from player cache record at index', cached);
        ctx_list.splice(cached, 1);
    } else {
        console.log('Player not found in cache record');
    }
    const player = await Load_Player(player_id);
    if (!player || !player.id) {
        return { type: 'close', success: false, reason: 'Player not found in database' };
    }
    const match = (player.entities || []).find((e) => e && e.id === entity_id);
    const entry = { id: entity_id, region: ctx?.region?.id, pose: ctx.pose, health: ctx.health, max_health: ctx.max_health, spawned: 0, despawned: Date.now() };
    if (match) {
        Object.assign(match, entry);
    } else if (player.entities) {
        player.entities.unshift(entry);
    }
    if (player.entities.length > 5) {
        player.entities = player.entities.slice(0, 5);
    }
    delete player.entity;
    delete player.region;
    delete player.pose;
    delete player.spawned;
    player.despawned = Date.now();
    await Save_Player(player);
    return {
        type: 'close',
        success: true,
    };
}
