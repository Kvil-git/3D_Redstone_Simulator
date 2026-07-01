import * as PlayerModel from '../models/PlayerModel.js';
import { Linear_Interpolate } from '../utils/bezier.js';
import { Set_Global } from '../utils/g.js';
import { scene } from './GraphicsHandler.js';

// CONSTANTS

// MODULE-LEVEL VARIABLES

/**
 * @typedef {{x: number, y: number, z: number; yaw?: number; pitch?: number}} PositionEntry
 */

/**
 * @typedef {{start: PositionEntry; end: PositionEntry; startAt: number; finished: boolean; endAt: number; delay: number }} PositionTransitionEntry
 */

/**
 * @type {Record<string, { punching?: any; group: any; id: string; type: string; target?: PositionTransitionEntry, pose: number[], player?: string, name?: string }>}
 */
export const entityRecord = {};
Set_Global('entityRecord', entityRecord);
let entities = [];
Set_Global('entities', entities);

// PRIVATE FUNCTIONS

/**
 * Internal test routine.
 * @returns {Promise<boolean>}
 */
async function _Test() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    const group = await Add_Entity_To_Scene({
        type: 'spawn',
        entity: '014738014',
        player: 'p45142944162',
        name: 'Player19',
        pose: [
            1,
            3,
            2,
            0,
            0,
            0,
        ],
    });
    Set_Global('o', group);
    window.px = 0;
    window.py = 0;
    window.pz = 0;
    window.pyaw = 0;
    window.ppitch = 0;
    let cou = 0;
    console.log('EntityHandler initialized');
    setInterval(() => {
        cou += 2;
        const y = (((cou < 100 ? cou : 200 - cou) / 100) * Math.PI);
        if ((cou / 2) % 8 === 0) {
            console.log({ y, cou, bc: 200 - cou });
        }
        window.Apply_Player_Pose(group, '', window.px, window.py, window.pz, y, window.ppitch);
        if (cou > 200) {cou = 0;}
    }, 100);
    return true;
}

//_Test().then(r => (r !== undefined) && console.log('test() return:', r)).catch(err => { console.log(err); });

// PUBLIC API

/**
 * Remove all entities from the scene.
 */
export function Remove_All_Entities() {
    for (let i = entities.length - 1; i >= 0; i--) {
        scene.remove(entities[i]);
    }
    entities = [];
    Set_Global('entities', entities);
}

/**
 * Activate a punch animation for a player entity.
 * @param {string} entityId
 * @param {*}      target
 */
export function Activate_Punch_Animation(entityId, target) {
    if (!entityRecord[entityId]) {
        console.warn('Entity not found in record:', entityId);
        return;
    }
    const entity = entityRecord[entityId];
    if (entity.type !== 'player') {
        console.warn('Punch animation can only be activated for players:', entityId);
        return;
    }
    console.log('Punch animation activated for entity ' + entityId);
    entity.punching = true;
}

Set_Global('Add_Entity_To_Scene', Add_Entity_To_Scene);
Set_Global('entityRecord', entityRecord);

/**
 * Add an entity to the scene.
 * @param {{id: string, player: string, name: string, pose: number[]}} input
 * @returns {Promise<any>}
 */
export async function Add_Entity_To_Scene(input) {
    const {
        id, player, name, pose,
    } = input;

    const [x, y, z, yaw, pitch] = pose;

    if (!player) {
        console.warn('Unknown entity type or missing player', player);
        return;
    }
    if (entityRecord[id]?.group) {
        console.log('Removing existing entity group for', id);
        entityRecord[id].group.remove();
    }
    entityRecord[id] = {
        id,
        type: 'player',
        pose,
        player,
        group: null,
    };
    const group = await         PlayerModel.Create_Player_Mesh(name);
    entityRecord[id].group = group;
    PlayerModel.Apply_Player_Pose(group, player, x, y, z, yaw, pitch);
    entities.push(group);
    return group;
}

/**
 * Set the target position for an entity, with optional interpolation delay.
 * @param {string|object} entity
 * @param {number}        [delay]
 */
export function Set_Entity_Target_Position(entity, delay) {
    const id = entity && typeof entity === 'object' ? (entity.entity || entity.id) : entity;
    if (!entityRecord[id]) {
        console.warn('Entity not found in record:', id);
        return;
    }
    if (typeof entity !== 'object') {
        entity = entityRecord[id];
    }
    if (!entity?.pose) {
        console.warn('Entity without pose:', id);
        return;
    }
    const group = entityRecord[id].group;
    if (!delay) {
        if (entityRecord[id].type === 'player') {
            PlayerModel.Apply_Player_Pose(group, entity.player, entity.pose[0], entity.pose[1], entity.pose[2], entity.pose[3], entity.pose[4]);
            entityRecord[id].target = null;
        } else {
            group.position.set(entity.pose[0], entity.pose[1], entity.pose[2]);
        }
        return;
    }
    entityRecord[id].target = {
        start: {
            x: group.position.x,
            y: group.position.y,
            z: group.position.z,
            yaw: group.children[0]?.rotation?.y,
            pitch: group.rotation?.z,
        },
        end: {
            x: entity.pose[0],
            y: entity.pose[1],
            z: entity.pose[2],
            yaw: entity.pose[3],
            pitch: entity.pose[4],
        },
        delay,
        startAt: 0,
        endAt: 0,
        finished: false,
    };
}

/**
 * Remove an entity by its ID.
 * @param {string} entityId
 */
export function Remove_Entity(entityId) {
    if (!entityRecord[entityId]) {
        return;
    }
    if (entityRecord[entityId].group) {
        entityRecord[entityId].group.remove();
    }
    delete entityRecord[entityId];
    entities = entities.filter(entity => entity.id !== entityId);
    Set_Global('entities', entities);
}

/**
 * Update all entities for the current frame.
 * @param {number} [frame]
 */
export function Update(frame) {
    if (!frame) {frame = (new Date().getTime() / 16) | 0;}
    for (const id in entityRecord) {
        if (entityRecord[id].punching === true) {
            entityRecord[id].punching = frame;
            continue;
        }
        if (entityRecord[id].group && typeof entityRecord[id].punching === 'number') {
            const element = entityRecord[id].group.children[2];
            const t = Math.min(1, ((frame - entityRecord[id].punching) * 16) / 2000);

            const vec = [
                [0, 0, 0],
                [-0.2, -0.2, -0.8],
                [-0.2, 0.9, -1],
                [-0.0, 1.3, -0.7],
            ];
            const varr = t < 0.33 ? vec.slice(0, 2) : t < 0.66 ? vec.slice(1, 3) : vec.slice(2, 4);

            element.rotation.set(
                Linear_Interpolate(varr[0][0], varr[1][0], t),
                Linear_Interpolate(varr[0][1], varr[1][1], t),
                Linear_Interpolate(varr[0][2], varr[1][2], t),
            );

            if (t >= 1) {
                delete entityRecord[id].punching;
            }
            continue;
        }
        if (entityRecord[id].group) {
            const m = Math.cos(2 * Math.PI * ((frame % 180) / 180));
            entityRecord[id].group.children[2].rotation.set(m * 0.02, 0, (-1) * (0.06 + m * 0.09));
            entityRecord[id].group.children[3].rotation.set(m * 0.02, 0, (1) * (0.06 + m * 0.09));
        }
        if (!entityRecord[id].target || entityRecord[id].target.finished) {
            continue;
        }
        const start_position = entityRecord[id].target.start;
        const end_position = entityRecord[id].target.end;
        if (!entityRecord[id].target.startAt) {
            entityRecord[id].target.startAt = frame;
            entityRecord[id].target.endAt = frame + entityRecord[id].target.delay;
        }
        const delta = entityRecord[id].target.endAt - entityRecord[id].target.startAt;
        const t = 1;
        if (t >= 1) {
            entityRecord[id].target.finished = true;
        }
        const x = Linear_Interpolate(start_position.x, end_position.x, t);
        const y = Linear_Interpolate(start_position.y, end_position.y, t);
        const z = Linear_Interpolate(start_position.z, end_position.z, t);

        if (typeof start_position.pitch === 'number') {
            const pitch = Linear_Interpolate(start_position.pitch, end_position.pitch, t);
            const yaw = Linear_Interpolate(start_position.yaw, end_position.yaw, t);
            PlayerModel.Apply_Player_Pose(entityRecord[id].group, null, x, y, z, yaw, pitch);
        } else {
            entityRecord[id].group.position.set(x, y, z);
        }
    }
}
