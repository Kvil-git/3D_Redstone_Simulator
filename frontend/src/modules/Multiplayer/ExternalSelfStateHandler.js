// ====== IMPORTS ======

import { Set_Global } from '../../utils/g.js';
import * as InputHandler from '../InputHandler.js';
import * as MultiplayerHandler from './MultiplayerHandler.js';
import { getPlayerEntityId as Get_Player_Entity_Id } from './MultiplayerHandler.js';

// ====== CONSTANTS ======

const REGION_SIZE = 64;
const SEND_LIMIT = 10;
const REQUEST_DEBOUNCE_LENGTH = 20;

// ====== MODULE-LEVEL VARIABLES ======

let send_count = 0;
let sending_packets = false;
const player_action_buffer = [];
export let error = null;
let movement = [];
let previous_movement_text = '';
let last_region_id = '';
let request_debounce_index = 0;

// ====== PRIVATE FUNCTIONS ======

function _Get_Region_Id_From_Pos(pose) {
    const rx = Math.floor(pose[0] / REGION_SIZE);
    const ry = Math.floor(pose[1] / REGION_SIZE);
    const rz = Math.floor(pose[2] / REGION_SIZE);
    return 'r' + (ry) + '/' + (rx) + 'x' + (rz);
}

async function _Send_Player_Made_Actions() {
    if (player_action_buffer.length > 1) {
        console.log('Sending', player_action_buffer.length, 'player actions to server');
    }
    const player_entity_id = Get_Player_Entity_Id();
    if (!player_entity_id) {
        console.warn('No player entity ID found, cannot send actions');
        return;
    }
    let send_count_this_call = 0;
    while (player_action_buffer.length) {
        send_count_this_call++;
        if (send_count_this_call > SEND_LIMIT) {
            break;
        }
        const action = player_action_buffer.shift();
        if (action.entityId !== player_entity_id) {
            action.entityId = player_entity_id;
        }
        await MultiplayerHandler.Send_Client_Action(action);
    }
    if (send_count === 0 && player_entity_id) {
        sessionStorage.setItem('last-entity-id', player_entity_id);
        localStorage.setItem('last-entity-id', player_entity_id);
    }
    if (movement.length) {
        const current_movement_text = JSON.stringify(movement);
        if (current_movement_text !== previous_movement_text) {
            previous_movement_text = current_movement_text;
            await MultiplayerHandler.Send_Client_Action({
                type: 'move',
                regionId: last_region_id,
                pose: movement.slice(0, 6),
                id: player_entity_id,
            });
            Update_Last_Region_Id(movement);
            if (send_count > 2 && send_count % 2 === 0) {
                localStorage.setItem('last-player-pose', movement.join(','));
                sessionStorage.setItem('last-player-pose', movement.join(','));
            }
        }
        movement.length = 0;
    }
    send_count++;
}

// ====== PUBLIC API ======

/**
 * @param {string|number[]} last
 */
export function Update_Last_Region_Id(last) {
    last_region_id = last && typeof last === 'string'
        ? last
        : last instanceof Array
            ? _Get_Region_Id_From_Pos(last)
            : '';
}

/**
 * @param {object} action
 */
export async function Send_Player_Action_To_Server_Eventually(action) {
    if (MultiplayerHandler.flags.active) {
        player_action_buffer.push(action);
    }
}

/**
 * @param {number} frame
 */
export function Update_Self_State(frame) {
    if (error) {
        return;
    }
    if (request_debounce_index < REQUEST_DEBOUNCE_LENGTH) {
        request_debounce_index++;
        return;
    }
    if (sending_packets) {
        return;
    }
    if (player_action_buffer.length === 0 && !InputHandler.flags.dirty) {
        return;
    }

    request_debounce_index = 0;

    if (InputHandler.flags.dirty && MultiplayerHandler.flags.connected) {
        const { x, y, z } = InputHandler.position;
        const { yaw, pitch } = InputHandler.rotation;
        movement = [
            parseFloat(x.toFixed(5)),
            parseFloat(y.toFixed(5)),
            parseFloat(z.toFixed(5)),
            parseFloat(yaw.toFixed(6)),
            parseFloat(pitch.toFixed(6)),
            0,
        ];
        InputHandler.flags.dirty = false;
    }

    sending_packets = true;
    _Send_Player_Made_Actions().then(
        () => (sending_packets = false),
        (err) => {
            console.error(err);
            if (!error) {
                error = err;
            }
            sending_packets = false;
        },
    );
}

Set_Global('sendPlayerActionToServerEventually', Send_Player_Action_To_Server_Eventually);
Set_Global('playerActionBuffer', player_action_buffer);
