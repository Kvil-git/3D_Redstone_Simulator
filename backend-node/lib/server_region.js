import fs from 'fs';
import { Get_Storage_Object_File_Path } from './primitives/storage_object_store.js';
import {
    Append_Server_Region_Changes,
    Clear_Server_Region_Changes,
    Load_Server_Region_Changes,
    Load_Server_Region_State,
    Write_Server_Region_State,
} from './server_region_store.js';
import { Create_Server_Store } from './server_store.js';
import { Server_Chunk } from './server_chunk.js';

const unsaved_event_limit = 128;
const unsaved_time_limit = 3000;

export const connected_player_entities = {};

export const server_region_record = {};

const sample_state = {
    fileSize: 0,
    entities: [],
};

/**
 * @param {any} obj
 * @param {any} event
 * @returns {Boolean} Whether the event changed the object
 */
function Apply_Server_Region_Event(obj, event) {
    if (!obj.entities) {
        obj.entities = {};
    }
    if (!obj.players) {
        obj.players = {};
    }
    let entity_id = '';
    if (typeof event.id === 'string' && event.id.startsWith('e') && event.id.length >= 5) {
        entity_id = event.id;
    } else if (typeof event.entity === 'string' && event.entity.length >= 5) {
        entity_id = event.entity.startsWith('e') ? event.entity : `e${event.entity}`;
    } else if (typeof event.entity_id === 'string' && event.entity_id.startsWith('e') && event.entity_id.length >= 5) {
        entity_id = event.entity_id;
    } else if (typeof event.entity === 'object' && event.entity && typeof event.entity.id === 'string' && event.entity.id.length >= 5) {
        entity_id = event.entity.id.startsWith('e') ? event.entity.id : `e${event.entity.id}`;
    }
    let player_id = '';
    if (typeof event.id === 'string' && event.id.startsWith('p') && event.id.length >= 5) {
        player_id = event.id;
    } else if (typeof event.player === 'string' && event.player.length >= 5) {
        player_id = event.player.startsWith('p') ? event.player : `p${event.player}`;
    } else if (typeof event.player_id === 'string' && event.player_id.startsWith('p')) {
        player_id = event.player_id;
    } else if (typeof event.player === 'object' && event.player && typeof event.player.id === 'string' && event.player.id.length >= 5) {
        player_id = event.player.id.startsWith('p') ? event.player.id : `p${event.player.id}`;
    }
    if (event.type === 'leave' || event.type === 'despawn' || event.type === 'exit') {
        if (obj.entities[entity_id]) {
            if (typeof player_id === 'string' && obj.players[player_id]) {
                console.log('Applying', event.type, 'event: Entity and player', player_id, 'removed in', obj.id);
                delete obj.entities[entity_id];
                delete obj.players[player_id];
                return true;
            }
            console.log('Applying', event.type, 'event: Entity removed in', obj.id);
            delete obj.entities[entity_id];
            console.warn('Warning: Despawn event without player:', event);
            return true;
        } else {
            if (typeof player_id === 'string' && obj.players[player_id]) {
                console.log('Applying', event.type, 'event: Player', player_id, 'removed in', obj.id);
                delete obj.players[player_id];
                return true;
            }
            console.log('Unnecessary', event.type, 'event: Entity', entity_id, 'not found in region', obj.id);
            return false;
        }
    }
    if (typeof entity_id !== 'string' || !entity_id.startsWith('e') || entity_id.length < 5) {
        throw new Error(`Invalid entity id in event object: ${JSON.stringify(event)}`);
    }
    const pose = typeof event.pose === 'object' && event.pose && event.pose instanceof Array && event.pose.length >= 3 ? event.pose : event.entity === 'object' && Array.isArray(event.entity.pose) && event.entity.pose.length >= 3 ? event.entity.pose : typeof event.pose === 'object' && Array.isArray(event.pose) && event.pose.length >= 3 ? event.pose : undefined;
    if (!event.player || typeof event.player !== 'string' || !event.player.startsWith('p') || event.player.length < 5) {
        throw new Error('Invalid player in event object');
    }
    const entity = obj.entities[entity_id];
    if (entity && event.type === 'punch') {
        return true;
    }
    if (['despawn', 'leave'].includes(event.type)) {
        if (!entity_id) {
            throw new Error('Invalid despawn event: Missing or invalid entity id');
        }
        if (!entity) {
            if (event.player && obj.players && obj.players[event.player]) {
                console.log('Incomplete', event.type, 'event: Entity not found but player exists in region', obj.id);
                delete obj.players[event.player];
                return true;
            }
            console.log('Unnecessary', event.type, 'event: Entity not found in region', obj.id);
            return false;
        }
        console.log('Applying', event.type, 'event (removing', entity_id, 'entity) in region', obj.id);
        event.exited = obj.id;
        if (obj.players?.[entity?.player]) {
            delete obj.players[event.player];
        }
        if (event.player && obj.players && obj.players[event.player]) {
            delete obj.players[event.player];
        }
        delete obj.entities[entity_id];
        return true;
    }
    if ((event.type === 'move' || event.type === 'enter' || event.type === 'spawn') && (!pose || !Array.isArray(pose) || pose.length < 3)) {
        throw new Error(`Invalid ${event.type} event: Missing or invalid pose`);
    }
    if (event.type === 'spawn' || event.type === 'enter') {
        if (!pose || !Array.isArray(pose) || pose.length < 3) {
            throw new Error('Invalid spawn event: Missing or invalid entity / pose');
        }
        if (!entity_id.startsWith('e')) {
            throw new Error("Invalid spawn event: Entity ID must start with 'e'");
        }
        if (!entity) {
            if (event.player) {
                if (!obj.players) {
                    obj.players = {};
                }
                if (!obj.players[event.player]) {
                    obj.players[event.player] = {};
                }
                if (!obj.players[event.player][entity_id]) {
                    obj.players[event.player][entity_id] = event.time || Date.now();
                }
            }
            if (!connected_player_entities[entity_id]) {
                console.log('Warning: Not spawning entity for player that is not connected:', event.player);
                return false;
            }
            console.log('Applying entity add event of', entity_id, 'in region', obj.id, 'with position', pose.slice(0, 3).map(a => parseFloat(a.toFixed(2))));
            event.entered = event.time || Date.now();
            const region_entity = { ...event.entity, player: event.entity?.player || event?.player?.id || event.player, id: entity_id, pose: [...pose] };
            delete region_entity.type;
            region_entity[event.type === 'spawn' ? 'spawned' : 'entered'] = event.time || Date.now();
            if (!region_entity.pose || !region_entity.id) {
                throw new Error('Invalid add event: Invalid entity');
            }
            obj.entities[entity_id] = region_entity;
            return true;
        }
    }
    if (event.type === 'spawn' || event.type === 'enter' || event.type === 'move' || event.type === 'teleport') {
        const perfect_match = entity && event.entity && pose && entity?.id && entity?.pose && JSON.stringify(entity?.pose) === JSON.stringify(pose);
        if (perfect_match) {
            if (event.player && obj.players && !obj.players[event.player]) {
                console.log('Incomplete', event.type, 'event: Entity found but player did not exist in region', obj.id);
                obj.players[event.player] = entity_id;
                return true;
            }
            console.log('Unecessary', event.type, 'event: Entity present at exact location in region', obj.id);
            return false;
        }
        if (event.player && obj.players && !obj.players[event.player]) {
            console.log('Applying', event.type, 'event: Entity and player', event.player, 'set in', obj.id);
            obj.players[event.player] = entity_id;
        }
        if (!entity) {
            if (event.type === 'move') {
                console.log('Ignoring move event of unitialized entity:', entity_id, 'in region', obj.id);
                return false;
            }
            console.log('Applying', event.type, 'event by adding entity', entity_id, 'in', obj.id);
            if (!event.entity || typeof event.entity !== 'object' || !pose || !Array.isArray(pose) || pose.length < 3) {
                throw new Error('Invalid adding event: Missing or invalid entity / pose');
            }
            const player_id = event.player;
            if (player_id) {
                if (!obj.players) {
                    obj.players = {};
                }
                obj.players[event.player] = entity_id;
            }
            console.log('Applying addition of', entity_id, 'in region', obj.id);
            event.entered = obj.id;
            const region_entity = { ...event.entity, player: event.entity?.player?.id || event?.player?.id || event.player, id: entity_id };
            region_entity[event.type === 'spawn' ? 'spawned' : 'entered'] = event.time || Date.now();
            delete region_entity.type;
            if (!region_entity.pose) {
                if (!pose) {
                    throw new Error('Invalid spawn event: Missing or invalid entity pose');
                }
                region_entity.pose = pose;
            }
            if (!region_entity.id) {
                throw new Error('Invalid spawn event: Missing or invalid entity id');
            }
            obj.entities[entity_id] = region_entity;
            return true;
        }
        // console.log("Applying", event.type, "event by updating pose in", obj.id);
        if (entity?.id !== entity_id) {
            console.log(`Warning: Entity ID mismatch in ${event.type} event: expected ${entity?.id}, got ${entity_id}`);
        }
        for (let i = 0; i < 6; i++) {
            entity.pose[i] = i < pose.length ? pose[i] : 0;
        }
        return true;
    }
    if (event.type === 'punch') {
        return true;
    }
    throw new Error(`Invalid event type "${event.type}" for server region: ${JSON.stringify(event)}`);
}

const region_store = Create_Server_Store({
    typeName: 'region',
    unsaved_event_limit,
    unsaved_time_limit,
    sample_state,
    loadState: async (id, sample) => await Load_Server_Region_State(id, sample),
    loadChanges: async (id) => await Load_Server_Region_Changes(id),
    writeState: async (id, state) => await Write_Server_Region_State(id, state),
    appendChanges: async (id, changes) => await Append_Server_Region_Changes(id, changes),
    clearChanges: async (id) => await Clear_Server_Region_Changes(id),
    applyEvent: Apply_Server_Region_Event,
    serializeState: (state_clone) => {
    // remove coordinates before write
        delete state_clone.rx;
        delete state_clone.ry;
        delete state_clone.rz;
    },
});

export class Server_Region {
    async getEntities() {
        if (!this.loaded) {
            await this.load();
        }
        if (!this.state || !this.state.entities) {
            return [];
        }
        return Object.values(this.state?.entities || {});
    }

    static getSurroundingRegions(pose, offset = 64, existenceCheck = true) {
        if (!pose || !Array.isArray(pose) || pose.length < 3) {
            throw new Error('Invalid pose: Must be an array with at least 3 elements');
        }
        if (typeof offset !== 'number' || isNaN(offset) || offset <= 0) {
            throw new Error('Invalid offset: Must be a positive number');
        }
        const region_ids = new Set([Server_Region.getIdFromAbsolute(pose[0], pose[1], pose[2])]);
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dz = -1; dz <= 1; dz++) {
                    region_ids.add(Server_Region.getIdFromAbsolute(pose[0] + dx * offset, pose[1] + dy * offset, pose[2] + dz * offset));
                }
            }
        }
        const result = Array.from(region_ids).map((id) => Server_Region.from(id));
        return existenceCheck ? result.filter((r) => r.existsSync()) : result;
    }

    static getIdFromRegionCoords(rx, ry, rz) {
        return `r${rx}x${ry}x${rz}`;
    }

    static getIdFromAbsolute(x, y = undefined, z = undefined) {
        if (x && typeof x === 'object' && x.pose instanceof Array && x.pose.length >= 3 && y === undefined && z === undefined) {
            z = x.pose[2];
            y = x.pose[1];
            x = x.pose[0];
        } else if (x instanceof Array && x.length >= 3 && y === undefined && z === undefined) {
            z = x[2];
            y = x[1];
            x = x[0];
        }
        const rx = Math.floor(x / 64);
        const ry = Math.floor(y / 64);
        const rz = Math.floor(z / 64);
        return Server_Region.getIdFromRegionCoords(rx, ry, rz);
    }

    constructor(rx = 0, ry = 0, rz = 0) {
        this.id = Server_Region.getIdFromRegionCoords(rx, ry, rz);
        this.rx = rx;
        this.ry = ry;
        this.rz = rz;
        this.eventCount = 0;
        this.saved = 0;
        this.loaded = 0;
        this.appended = 0;
        this.state = undefined;
        this.unsaved = [];
        this.flush = this.flush.bind(this);
        if (server_region_record[this.id]) {
            console.log('Warning: Server_Region already exists for id', this.id);
        }
        server_region_record[this.id] = this;
    }

    static addConnectedPlayer(ctx) {
        const player = ctx.player;
        if (!player || !player.id) {
            throw new Error('Invalid player object');
        }
        connected_player_entities[player.id] = ctx;
    }

    static removeConnectedPlayer(ctx) {
        const player = ctx.player;
        if (!player || !player.id) {
            const entries = Object.entries(connected_player_entities);
            const i = entries.findIndex(v => v[1] === ctx);
            if (i !== -1) {
                console.log('Removing player from connectedPlayers without player.id:', entries[i][0]);
                delete connected_player_entities[entries[i][0]];
                return true;
            }
            console.log('Not removing player from connectedPlayers:', ctx);
            return false;
        }
        if (player?.id && !connected_player_entities[player.id]) {
            console.log('Player not found in connectedPlayers:', player.id);
            return false;
        }
        delete connected_player_entities[player.id];
        return true;
    }

    static get(rx, ry, rz) {
        const id = Server_Region.getIdFromRegionCoords(rx, ry, rz);
        if (!server_region_record[id]) {
            server_region_record[id] = new Server_Region(rx, ry, rz);
        }
        return server_region_record[id];
    }

    async getPlayerIds() {
        if (!this.id) {
            throw new Error('Region ID is not set. Cannot get players.');
        }
        if (!this.state || !this.loaded) {
            await this.load();
        }
        if (this.state && this.state.players) {
            return Object.keys(this.state.players);
        }
        return [];
    }

    static getPlayerContext(player_id, strict = false) {
        if (!player_id || !connected_player_entities[player_id]) {
            if (!strict) {
                return null;
            }
            throw new Error(`Player with ID ${player_id} is not connected.`);
        }
        return connected_player_entities[player_id];
    }

    existsSync() {
        if (!this.id) {
            throw new Error('Region ID is not set. Cannot check existence.');
        }
        if (this.state && this.state.fileSize > 0) {
            return true;
        }
        return fs.existsSync(Get_Storage_Object_File_Path('region', this.id, false));
    }

    async exists() {
        if (this.state && this.state.fileSize > 0) {
            return true;
        }
        try {
            this.state = await Load_Server_Region_State(this.id);
            if (this.state && this.state.fileSize > 0) {
                return true;
            }
        } catch (err) {
            console.error(`Failed to load region state for ${this.id}:`, err);
        }
        return false;
    }

    distance(other) {
        if (other === this) {return 0;}
        const pos = (
            other && other instanceof Server_Region ? [other.rx, other.ry, other.rz] :
                other && other instanceof Server_Chunk ? [other.cx * 16 / 64, other.cy * 16 / 64, other.cz * 16 / 64] :
                    other && typeof other === 'object' && other.pose instanceof Array && other.pose.length >= 3 ? other.pose : other && Array.isArray(other) && other.length >= 3 ? other.map(a => a / 64) :
                        null
        );
        if (!pos) {
            throw new Error("Invalid argument: Must be a Server_Region, Server_Chunk, or an object/array with a 'pose' array of at least 3 numbers");
        }
        const [rx, ry, rz] = pos.map(a => Math.floor(a));
        return Math.sqrt(
            Math.pow(this.rx - rx, 2) +
      Math.pow(this.ry - ry, 2) +
      Math.pow(this.rz - rz, 2),
        );
    }

    async add(event, immediate = false) {
        if (!event.time) {
            event.time = Date.now();
        }
        if (!this.loaded) {
            await this.load();
        }
        if (!Apply_Server_Region_Event(this.state, event)) {
            if (event.type !== 'move') {
                console.log('Event',event.type,'did not change region state:', event.pose);
            }
            if (event.type === 'spawn') {
                throw new Error('Spawn event did not change region state');
            }
            return event;
        }
        if (!event.player) {
            throw new Error('Currently only events with a player are supported');
        }
        const entity_id = event.id && event.id.startsWith('e') ? event.id : event.entity && typeof event.entity === 'string' && event.entity.startsWith('e') ? event.entity : event.entity && typeof event.entity === 'object' && event.entity.id && event.entity.id.startsWith('e') ? event.entity.id : '';
        const others = Object.entries(connected_player_entities).filter(
            ([eid, ctx]) => eid !== entity_id && ctx?.entity?.id !== entity_id && ctx.send,
        );
        const promise = region_store.add(this, event, immediate);
        if (others.length) {
            // console.log('Broadcasting', event.player, 'event to', others.length, 'connected players:', event);
            for (const [_eid, ctx] of others) {
                const distance = ctx.region.distance(this);
                //console.log(`Evaluating`, event.type, `broadcast to player ${ctx.player.id} from "${this.id}" in region "${ctx.region.id}" with distance ${distance}`);
                if (distance <= 2) {
                    ctx.send({event, playerEntityList: Object.values(connected_player_entities).filter(c => c && c.player_id && c.entity_id).map(c => `${c.player_id} ${c.entity_id}`)});
                }
            }
        } else {
            // console.log('No other connected players to broadcast event:', event);
        }
        return await promise;
    }

    getTimeSinceLoad() {
        return Date.now() - this.loaded;
    }

    static async flushAll() {
        for (const region of Object.values(server_region_record)) {
            if (!region.loaded && !region.unsaved.length && !region.eventCount) {
                continue;
            }
            await region.flush();
        }
    }

    async flush() {
        return await region_store.flush(this);
    }

    async load(forceRefresh = false) {
        return await region_store.load(this, forceRefresh);
    }

    static fromAbsolute(x, y = undefined, z = undefined) {
        if (
            x &&
      typeof x === 'object' &&
      x.pose instanceof Array &&
      x.pose.length >= 3 &&
      y === undefined &&
      z === undefined
        ) {
            z = x.pose[2];
            y = x.pose[1];
            x = x.pose[0];
        }
        if (
            x instanceof Array &&
      x.length >= 3 &&
      y === undefined &&
      z === undefined
        ) {
            z = x[2];
            y = x[1];
            x = x[0];
        }
        const rx = Math.floor(x / 64);
        const ry = Math.floor(y / 64);
        const rz = Math.floor(z / 64);
        return Server_Region.from(rx, ry, rz);
    }

    /**
   * Creates an instance of a server region from the given coordinates, string, or object.
   *
   * @param {string | number | Server_Region | number[]} rx
   * @param {number} [ry]
   * @param {number} [rz]
   * @returns {Server_Region}
   */
    static from(rx, ry, rz) {
        if (rx instanceof Server_Region && !ry && !rz) {
            return rx;
        }
        if (typeof rx === 'string' && ry === undefined && rz === undefined) {
            if (server_region_record[rx]) {
                return server_region_record[rx];
            }
            if (rx.startsWith('r') && rx.includes('x')) {
                rx = rx.replace('r', '').replace('/', ',').replace('x', ',').replace('x', ',');
            }
            if (rx.includes(',') && !rx.includes('.')) {
                const a = rx.split(',');
                rx = parseInt(a[0]);
                ry = parseInt(a[1]);
                rz = parseInt(a[2]);
            }
        }
        if (
            rx instanceof Array &&
      rx.length === 3 &&
      !ry &&
      !rz
        ) {
            rz = rx[2];
            ry = rx[1];
            rx = rx[0];
        }
        if (
            rx === undefined ||
      ry === undefined ||
      rz === undefined ||
      rx === null ||
      ry === null ||
      rz === null
        ) {
            throw new Error('Invalid arguments');
        }
        if (typeof rx === 'string') {
            rx = parseInt(rx);
        }
        if (typeof ry === 'string') {
            ry = parseInt(ry);
        }
        if (typeof rz === 'string') {
            rz = parseInt(rz);
        }
        if (typeof rx !== 'number' || isNaN(rx) || isNaN(ry) || isNaN(rz)) {
            throw new Error(`Invalid arguments: ${JSON.stringify({ rx, ry, rz })}`);
        }
        return Server_Region.get(rx, ry, rz);
    }

}
