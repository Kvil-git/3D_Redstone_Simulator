import {
    Create_Player,
    Get_Player_Id_List,
    Load_Player,
    Load_Player_By_Cookie_Id,
    Save_Player,
    player_cache,
} from '../../lib/player_storage.js';
import { Create_Player_Id } from '../../utils/create_player_id.js';


/**
 * Initializes a player.
 *
 * The "setup" is the first client packet and is responsible for setting up a player session.
 */

function Create_Cookie_Id(player_id) {
    if (!player_id) {
        player_id = Math.random().toString(36).substring(2);
    }
    const year_digit = new Date().getFullYear().toString()[3];
    const month_pair = (new Date().getMonth() + 1).toString().padStart(2, '0');
    const date_pair = new Date().getDate().toString().padStart(2, '0');
    return (
        player_id[player_id.length - 1] +
    month_pair +
    year_digit +
    Math.floor(Math.random() * 8999999 + 1000000).toString() +
    date_pair +
    player_id[0]
    );
}

export default async function setup(payload, ctx) {
    if (payload.type !== 'setup') {
        throw new Error('Invalid setup packet type');
    }
    ctx.player_id = payload.player_id || payload.selfLoginCode || ctx.selfLoginCodes || ctx.player_id;
    ctx.player_id = ctx.player_id ? ctx.player_id : Create_Player_Id();
    if (ctx.player_id && ctx.player_id.startsWith('p')) {
        ctx.player_id = ctx.player_id.substring(1);
    }
    if (payload.cookieId) {
        ctx.cookieId = payload.cookieId;
    } else {
        console.log('Creating a new cookie id for user', [ctx.player_id]);
        ctx.cookieId = Create_Cookie_Id(ctx.player_id);
    }
    let player = await Load_Player(ctx.player_id);
    if (!player) {
        console.log('Could not find an existing player with id', [ctx.player_id]);
        if (!ctx.player_id.startsWith('p')) {
            player = await Load_Player(`p${ctx.player_id}`);
            if (!player) {
                player = await Load_Player(`p${ctx.player_id.substring(1)}`);
                if (player && player.id) {
                    console.log('Info: Merging player id to', [player.id]);
                    ctx.player_id = player.id;
                }
            }
        }
        if (player && player.id) {
            ctx.player_id = player.id;
        }
    }
    if (!player && ctx.cookieId) {
        try {
            if (ctx.cookieId) {
                player = await Load_Player_By_Cookie_Id(ctx.cookieId);
                if (player && player.id && player.id !== ctx.player_id && 'p'+ctx.player_id === player.id) {
                    console.log('Info: Merging player id to', [player.id]);
                    ctx.player_id = player.id;
                } else if (player && player.id && player.id !== ctx.player_id && 'p'+ctx.player_id.substring(1) === player.id) {
                    console.log('Info: Merging player id to', [player.id]);
                    ctx.player_id = player.id;
                }
                if (player && player.id && player.id !== ctx.player_id) {
                    console.log('Warning:',
                        `Mismatching player id: ${JSON.stringify(
                            player.id,
                        )} != ${JSON.stringify(ctx.player_id)}`,
                    );
                    player = null;
                    ctx.cookieId = null; // Reset cookieId if player id does not match
                }
                if (!player) {
                    console.log('Could not find a existing player by cookie id');
                }
            }
        } catch (err) {
            console.error('Error loading player by cookie id:', err);
        }
    }
    if (!ctx.player_id.startsWith('p')) {
        ctx.player_id = player && player.id && player.id.startsWith('p') ? player.id : `p${ctx.player_id.substring(0)}`;
    }
    let updated = false;
    if (player && player.id && player.id !== ctx.player_id && 'p'+ctx.player_id !== player.id && player.id.startsWith('p')) {
        ctx.player_id = player.id;
    }
    if (!player||!ctx.player_id) {
        console.log('Creating a new player with id', [ctx.player_id]);
        ctx.player_id = `p${Math.random().toString(36).substring(2, 10)}`;
        const list = await Get_Player_Id_List(true);
        const player_obj = {
            id: ctx.player_id,
            cookieId: payload.cookieId || ctx.cookieId,
            created: Date.now(),
            name: `Player${list.length}`,
            entities: [],
        };
        if (list.includes(ctx.player_id)) {
            console.log('Player exist but not saved:', ctx.player_id);
            player = await Save_Player(player_obj);
        } else {
            player = await Create_Player(player_obj);
            console.log('Created player', [player.name]);
        }
    }
    if (!player) {
        throw new Error('Failed to create or load player');
    }
    if (!player.cookieId && (payload.cookieId || ctx.cookieId)) {
        player.cookieId = payload.cookieId || ctx.cookieId;
        updated = true;
    }
    if (!player.cookieId) {
        player.cookieId = Create_Cookie_Id(ctx.player_id || player.player_id);
        ctx.cookieId = player.cookieId;
        updated = true;
    }
    if (!player_cache.get(ctx.player_id)) {player_cache.set(ctx.player_id, []);}
    player_cache.get(ctx.player_id).push(ctx);
    ctx.player = player;
    ctx.cookieId = player.cookieId;
    console.log('Finished setup for player', [player.name], 'id', [player.id]);
    if (ctx.player.entity) {
        console.log('Player already has an entity:', ctx.player.entity);
    }
    if (!ctx.player.entities || !(ctx.player.entities instanceof Array)) {
        ctx.player.entities = [];
        updated = true;
    }
    const player_id_list = await Get_Player_Id_List();
    if (!player_id_list.includes(ctx.player_id)) {
        player_id_list.push(ctx.player_id);
        updated = true;
    }
    if (updated) {
        await Save_Player(player);
    }
    return {
        status: 'success',
        success: true,
        player_id: ctx.player_id,
        cookieId: ctx.cookieId,
        player,
    //session: payload.session || ctx.session || null,
    };
}
