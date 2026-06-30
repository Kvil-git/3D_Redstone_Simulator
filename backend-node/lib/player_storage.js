import {
    Load_Storage_Array,
    Load_Storage_Object,
    Append_Storage_Array,
    Write_Storage_Object,
} from './primitives/storage_object_store.js';

/** @type {Record<string, string>} */
const cookie_id_record = {};
/** @type {Record<string, any>} */
const player_id_record = {};

let player_id_list = undefined;

export const player_cache = new Map();

export function Get_New_Player_Spawn_Pose(_player) {
    return [0, 2, 0, 0, 0, 0].map((v, i) =>
        i < 3 ? Math.floor(i === 1 ? v : (Math.random() - 0.5) * 3 * v) : v,
    );
}

export function Get_Player_Context_Pose(payload, ctx) {
    let pose = [payload.pose, ctx.pose, ctx.player.pose].find(p => (p instanceof Array && p.length >= 3 && typeof p[0] === 'number' && !isNaN(p[0]) && typeof p[1] === 'number' && !isNaN(p[1]) && typeof p[2] === 'number' && !isNaN(p[2])));
    if (ctx.player?.entities?.length && (!pose || !pose.length || pose.length < 3 || isNaN(pose[0]) || isNaN(pose[1]) || isNaN(pose[2]))) {
        //    pose = ctx.player.entities[0]?.pose;
    }
    if (!pose || !pose.length || pose.length < 3 || isNaN(pose[0]) || isNaN(pose[1]) || isNaN(pose[2])) {
        pose = Get_New_Player_Spawn_Pose(ctx.player.name);
    }
    while (pose.length < 6) {
        pose.push(0);
    }
    return pose;
}

export async function Load_Player_By_Cookie_Id(cookieId) {
    if (!cookieId) {
        throw new Error('Missing cookieId');
    }
    const id = cookie_id_record[cookieId];
    if (!id) {
        const known = Object.values(cookie_id_record);
        const list = player_id_list.filter((i) => !known.includes(i));
        const filtered = list.splice(Math.max(0, list.length - 50));
        for (const id of filtered) {
            const obj = await Load_Player(id);
            if (obj && obj.id && obj['cookieId'] === cookieId) {
                cookie_id_record[cookieId] = id;
                return obj;
            }
        }
    }
    return await Load_Player(id);
}

export async function Load_Player(obj_or_id) {
    if (!obj_or_id) {
        return null;
    }
    if (
        typeof obj_or_id === 'object' &&
    typeof obj_or_id.id === 'string' &&
    obj_or_id.id.length > 4
    ) {
        obj_or_id = obj_or_id.id;
    }
    if (
        typeof obj_or_id === 'string' &&
    !obj_or_id.startsWith('p') &&
    obj_or_id.length > 4
    ) {
        obj_or_id = `p${obj_or_id}`;
    }
    if (!player_id_list) {
        player_id_list = await Get_Player_Id_List(true);
    }
    if (!player_id_list.includes(obj_or_id)) {
        console.log('Ignoring player load because player id is not in list:', obj_or_id);
        return null;
    }
    const obj = await Load_Storage_Object(
        'players',
        obj_or_id.charAt(1),
        obj_or_id,
    );
    if (obj && obj['cookieId'] && cookie_id_record[obj['cookieId']] !== obj.id) {
        cookie_id_record[obj['cookieId']] = obj.id;
    }
    if (obj && obj.id && player_id_record[obj.id] !== obj) {
        player_id_record[obj.id] = obj;
    }
    return obj;
}

export async function Create_Player(obj) {
    if (!String(obj.id).startsWith('p')) {
        obj.id = `p${obj.id}`;
    }
    if (obj.id.length <= 5 || obj.id > 10) {
        throw new Error('Invalid player id');
    }
    if (!player_id_list) {
        player_id_list = await Get_Player_Id_List(true);
    }
    if (player_id_list.includes(obj.id)) {
        throw new Error(`Player already exists: ${obj.id}`);
    }
    if (obj.pose && obj.pose instanceof Array) {
        if (obj.pose.length === 3) {
            obj.pose.push(0, 0, 0);
        } else if (obj.pose.length === 5) {
            obj.pose.push(0);
        }
    }
    player_id_list.push(obj.id);
    const count = await Append_Storage_Array('players', 'created', null, [obj.id]);
    console.log('Created a player at index', count, 'with id', obj.id);
    await Write_Storage_Object('players', obj.id.charAt(1), obj.id, obj);
    if (obj['cookieId'] && cookie_id_record[obj['cookieId']] !== obj.id) {
        cookie_id_record[obj['cookieId']] = obj.id;
    }
    if (obj && obj.id && player_id_record[obj.id] !== obj) {
        player_id_record[obj.id] = obj;
    }
    return obj;
}

export async function Save_Player(obj) {
    let id = obj?.id;
    if (!player_id_list.includes(id)) {
        throw new Error('Player does not exist yet');
    }
    if (typeof id === 'string' && !id.startsWith('p') && id.length > 4) {
        if (!id.match(/^\d+$/)) {
            throw new Error('Invalid player ID: must contain digits only');
        }
        id = `p${id}`;
        obj.id = id;
    } else if (typeof id !== 'string' || id.length < 4 || !id.startsWith('p')) {
        throw new Error('Invalid player ID');
    }
    if (!player_id_list) {
        player_id_list = await Get_Player_Id_List(true);
    }
    if (!player_id_list.includes(obj.id)) {
        throw new Error('Player does not exist yet');
    }
    if (obj.created_at && !obj.created) {
        obj.created = obj.created_at;
        delete obj.created_at;
    }
    if (obj.updated_at) {
        obj.updated = obj.updated_at;
        delete obj.updated_at;
    }
    await Write_Storage_Object('players', obj.id.charAt(1), obj.id, obj);
    if (obj['cookieId'] && cookie_id_record[obj['cookieId']] !== obj.id) {
        cookie_id_record[obj['cookieId']] = obj.id;
    }
    if (obj && obj.id && player_id_record[obj.id] !== obj) {
        player_id_record[obj.id] = obj;
    }
    return obj;
}

export async function Get_Player_Id_List(refresh = false) {
    if (!player_id_list || refresh) {
        player_id_list = await Load_Storage_Array('players', 'created', null);
    }
    return player_id_list;
}
