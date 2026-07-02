// IMPORTS

import * as THREE from '../libs/three.module.js';
import { Move_Vertically, Move_Towards_Angle } from './MovementHandler.js';
import { Get_Chunk, Set, Get, Reset_Local_World } from '../world/WorldHandler.js';
import Get_Face_Bounds from '../utils/getFaceBounds.js';
import SIDE_DISPLACEMENT from '../data/SideDisplacement.js';
import { Send_Player_Action_To_Server_Eventually } from './Multiplayer/ExternalSelfStateHandler.js';
import { Relive_World } from './DebugHandler.js';
import * as MultiplayerHandler from './Multiplayer/MultiplayerHandler.js';
import * as ForegroundHandler from './ForegroundHandler.js';
import * as InventoryHandler from './InventoryHandler.js';
import { createSnackbarAlert } from '../utils/createSnackbarAlert.js';
import { Set_Global } from '../utils/g.js';
import { flags as initializationFlags } from '../initialization.js';

// CONSTANTS

const PI_2 = Math.PI / 2;

const angle_by_movement_id = {
    1: Math.PI * 0.5,
    2: Math.PI * -0.5,
    3: Math.PI * 0,
    4: Math.PI * -1,
    5: Math.PI * -1.25,
    6: Math.PI * -0.75,
    7: Math.PI * -1,
    8: Math.PI * 0,
    9: Math.PI * 0.25,
    10: Math.PI * -0.25,
    11: Math.PI * 0,
    12: Math.PI * 0,
    13: Math.PI * 0.5,
    14: Math.PI * -0.5,
    15: Math.PI * 0,
};

// MODULE-LEVEL VARIABLES

let camera;
let is_pointerlocked = false;
let is_full_screen = false;
let is_first_click = true;
export const yawObject = new THREE.Object3D();
export const pitchObject = new THREE.Object3D();
let selection_box;
let target_block;

export const flags = {
    dirty: false,
    isForcedMobileControls: undefined,
    isMobileControlsActive: undefined,
    isForcedFullscreenMode: 'mobile',
};

const active_touches = {};

export const position = yawObject.position;

export const rotation = {
    pitch: pitchObject.rotation.x,
    yaw: yawObject.rotation.y,
};

let forward = 0;
let right = 0;
let left = 0;
let backward = 0;
let up = 0;
let down = 0;
let menu_open_time = 0;
let chat_open_time = 0;

let is_relive_world_active = false;

let next_update_action = null;

let counter = 0;
const moved = 0;

// PRIVATE FUNCTIONS

function _Mark_Position_As_Dirty() {
    flags.dirty = true;
}

function _Handle_Touch_Event(event) {
    console.log(event.type);
    if (event.type === 'touchstart') {
        for (const touch of event.changedTouches) {
            active_touches[touch.identifier] = { startX: touch.clientX, startY: touch.clientY, lastX: touch.clientX, lastY: touch.clientY };
        }
    } else if (event.type === 'touchmove') {
        for (const touch of event.changedTouches) {
            const activeTouch = active_touches[touch.identifier];
            if (activeTouch) {
                const deltaX = touch.clientX - activeTouch.lastX;
                const deltaY = touch.clientY - activeTouch.lastY;

                activeTouch.lastX = touch.clientX;
                activeTouch.lastY = touch.clientY;
                console.log(`Touch ${touch.identifier} moved: deltaX=${deltaX}, deltaY=${deltaY}`);
                if (touch.startX > window.innerWidth / 2) {
                    // touch on right half of screen
                }
            }
        }
    } else if (event.type === 'touchend' || event.type === 'touchcancel' || event.type === 'touchleave') {
        for (const touch of event.changedTouches) {
            delete active_touches[touch.identifier];
        }
    }
    console.log(event.type);
}

function _Handle_Directional_Click(event) {
    if (event.type === 'click' || event.type === 'touchstart' || event.type === 'touchmove') {
        const button = document.querySelector('.mobile-controls button');
        if (!button) {
            console.warn('Button not found');
            return;
        }

        const rect = button.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        let clientX, clientY;
        if (event.type === 'click') {
            clientX = event.clientX;
            clientY = event.clientY;
        } else if (event.type === 'touchstart' || event.type === 'touchmove') {
            const touch = event.changedTouches[0];
            clientX = touch.clientX;
            clientY = touch.clientY;
        }

        const deltaX = clientX - centerX;
        const deltaY = clientY - centerY;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const angle = Math.atan2(deltaY, deltaX);

        console.log(`Distance: ${distance}, Angle: ${angle}`);
    }
}

function _Start_Mobile_Controls(reason) {
    if (flags.isMobileControlsActive) {
        console.warn('Mobile controls are already active, skipping');
        return;
    }
    console.log('Activating mobile controls because of:', JSON.stringify(reason));
    flags.isMobileControlsActive = true;
    sessionStorage.setItem('mobile-control-open', `${reason}|${String(Date.now())}`);
    localStorage.setItem('mobile-control-open', `${reason}|${String(Date.now())}`);
    const mobileControls = document.querySelector('.mobile-controls');
    if (mobileControls instanceof HTMLElement) {
        mobileControls.style.display = 'flex';
    }
    const btn = document.querySelector('.mobile-controls button');
    btn.addEventListener('touchstart', _Handle_Directional_Click);
    btn.addEventListener('touchmove', _Handle_Directional_Click);
    window.addEventListener('touchend', _Handle_Directional_Click);
    window.addEventListener('touchcancel', _Handle_Directional_Click);
    window.addEventListener('touchleave', _Handle_Directional_Click);
    try {
        document.exitPointerLock();
    } catch (err) {
        // do nothing on error
    }
}

function _Stop_Mobile_Controls(reason) {
    if (!flags.isMobileControlsActive) {
        flags.isMobileControlsActive = false;
        console.warn('Mobile controls are already inactive, skipping');
        return;
    }
    console.log('Deactivating mobile controls because of:', JSON.stringify(reason));
    if (reason !== 'pointerlock') {
        sessionStorage.removeItem('mobile-control-open');
        localStorage.removeItem('mobile-control-open');
    }
    flags.isMobileControlsActive = false;
    const mobileControls = document.querySelector('.mobile-controls');
    if (mobileControls instanceof HTMLElement) {
        mobileControls.style.display = 'none';
    }
    const btn = document.querySelector('.mobile-controls button');
    btn.removeEventListener('touchstart', _Handle_Directional_Click);
    btn.removeEventListener('touchmove', _Handle_Directional_Click);
    window.removeEventListener('touchend', _Handle_Directional_Click);
    window.removeEventListener('touchcancel', _Handle_Directional_Click);
    window.removeEventListener('touchleave', _Handle_Directional_Click);
}

function _Get_Target_Block() {
    const position = camera.parent.parent.position;
    // createMarker(position.x, position.y, position.z, undefined, undefined, 2);

    // vertical angle
    const pitch = camera.parent.rotation.x;
    // horizontal angle
    const yaw = camera.parent.parent.rotation.y;

    const dx = Math.sin(Math.PI + yaw) * Math.cos(pitch);
    const dy = Math.sin(pitch);
    const dz = Math.cos(Math.PI + yaw) * Math.cos(pitch);

    const chunk_list = _Raycast_Chunk_List(
        position.x,
        position.y,
        position.z,
        dx,
        dy,
        dz,
        4,
        true,
    );
    const ray = new THREE.Ray(
        new THREE.Vector3(position.x, position.y, position.z),
        new THREE.Vector3(dx, dy, dz),
    );

    const point = new THREE.Vector3(0, 0, 0);

    /** @type {{x: number; y: number; z: number; weight: number, fx: number, fy: number, fz: number, sideId: number, tx: number, ty: number, tz: number, sx: number, sy: number, sz: number} | null} */
    let collision = null;

    for (const chunk of chunk_list) {
        const c = Get_Chunk(chunk[0], chunk[1], chunk[2], false);
        if (!c) {
            continue;
        }
        const faces = c.Get_Faces(true, false, false);
        if (!faces || faces.length === 0) {
            continue;
        }
        for (let i = 0; i < faces.length; i++) {
            const face = faces[i];
            const bounds = Get_Face_Bounds(face, chunk[0], chunk[1], chunk[2]);
            for (const triangle of [
                [bounds[2], bounds[1], bounds[0]],
                [bounds[3], bounds[2], bounds[0]],
            ]) {
                const result = ray.intersectTriangle(
                    triangle[0],
                    triangle[1],
                    triangle[2],
                    false,
                    point,
                );
                if (result) {
                    const weight = (point.x - position.x) / dx;
                    if (collision === null || collision.weight >= weight) {
                        collision = {
                            x: point.x,
                            y: point.y,
                            z: point.z,
                            weight,
                            fx: face.x + chunk[0] * 16,
                            fy: face.y + chunk[1] * 16,
                            fz: face.z + chunk[2] * 16,
                            sideId: face.sideId,
                            tx: 0,
                            ty: 0,
                            tz: 0,
                            sx: 0,
                            sy: 0,
                            sz: 0,
                        };
                        if (face.ref.id === 32) {
                            // block is a redstone dust
                            collision.tx = collision.fx;
                            collision.ty = collision.fy + 0 / 16;
                            collision.tz = collision.fz;
                            collision.sx = 1;
                            collision.sy = 1 / 16;
                            collision.sz = 1;
                        } else {
                            collision.tx =
                                collision.fx -
                                SIDE_DISPLACEMENT[collision.sideId].inverse[0] / 2;
                            collision.ty =
                                collision.fy -
                                SIDE_DISPLACEMENT[collision.sideId].inverse[1] / 2;
                            collision.tz =
                                collision.fz -
                                SIDE_DISPLACEMENT[collision.sideId].inverse[2] / 2;
                            collision.sx = 1;
                            collision.sy = 1;
                            collision.sz = 1;
                        }
                    }
                }
            }
        }
        if (collision) {
            break;
        }
    }

    return collision;
}

/**
 * Get a list of all chunks that intersect a point (oy,oy,oz) and a direction (dx, dy, dz)
 * Up to a specific amount of chunks (max_chunk_count) optionally adding the origin chunk (include_self)
 */
function _Raycast_Chunk_List(
    ox,
    oy,
    oz,
    dx,
    dy,
    dz,
    max_chunk_count = 4,
    include_self = true,
) {
    const c = [
        Math.floor((ox + 0.5) / 16),
        Math.floor((oy + 0.5) / 16),
        Math.floor((oz + 0.5) / 16),
    ];

    const chunk_list = [];
    if (include_self) {
        chunk_list.push([c[0], c[1], c[2]]);
    }

    const l = [
        (dx > 0 ? (c[0] + 1) * 16 : c[0] * 16) - ox - 0.5,
        (dy > 0 ? (c[1] + 1) * 16 : c[1] * 16) - oy - 0.5,
        (dz > 0 ? (c[2] + 1) * 16 : c[2] * 16) - oz - 0.5,
    ];

    const t_list = [l[0] / dx, l[1] / dy, l[2] / dz];

    let next_chunk_axis = 0;
    if (Math.abs(t_list[0]) < Math.abs(t_list[1])) {
        if (Math.abs(t_list[2]) < Math.abs(t_list[0])) {
            next_chunk_axis = 2;
        } else {
            next_chunk_axis = 0;
        }
    } else if (Math.abs(t_list[0]) < Math.abs(t_list[2])) {
        if (Math.abs(t_list[1]) < Math.abs(t_list[0])) {
            next_chunk_axis = 1;
        } else {
            next_chunk_axis = 0;
        }
    } else if (Math.abs(t_list[2]) < Math.abs(t_list[0])) {
        if (Math.abs(t_list[1]) < Math.abs(t_list[2])) {
            next_chunk_axis = 1;
        } else {
            next_chunk_axis = 2;
        }
    }

    const t = t_list[next_chunk_axis];

    const next_chunk_offset = [dx * t, dy * t, dz * t];

    const o = [ox, oy, oz];
    o[0] += next_chunk_offset[0];
    o[1] += next_chunk_offset[1];
    o[2] += next_chunk_offset[2];

    for (let i = 0; i < max_chunk_count - (include_self ? 1 : 0); i++) {
        c[next_chunk_axis] +=
            l[next_chunk_axis] > 0 ? 1 : -1;
        chunk_list.push([c[0], c[1], c[2]]);
        l[0] = (dx > 0 ? (c[0] + 1) * 16 : c[0] * 16) - o[0] - 0.5;
        l[1] = (dy > 0 ? (c[1] + 1) * 16 : c[1] * 16) - o[1] - 0.5;
        l[2] = (dz > 0 ? (c[2] + 1) * 16 : c[2] * 16) - o[2] - 0.5;
        t_list[0] = l[0] / dx;
        t_list[1] = l[1] / dy;
        t_list[2] = l[2] / dz;
        if (Math.abs(t_list[0]) < Math.abs(t_list[1])) {
            if (Math.abs(t_list[2]) < Math.abs(t_list[0])) {
                next_chunk_axis = 2;
            } else {
                next_chunk_axis = 0;
            }
        } else if (Math.abs(t_list[0]) < Math.abs(t_list[2])) {
            if (Math.abs(t_list[1]) < Math.abs(t_list[0])) {
                next_chunk_axis = 1;
            } else {
                next_chunk_axis = 0;
            }
        } else if (Math.abs(t_list[2]) < Math.abs(t_list[0])) {
            if (Math.abs(t_list[1]) < Math.abs(t_list[2])) {
                next_chunk_axis = 1;
            } else {
                next_chunk_axis = 2;
            }
        }
        const t = t_list[next_chunk_axis];
        next_chunk_offset[0] = dx * t;
        next_chunk_offset[1] = dy * t;
        next_chunk_offset[2] = dz * t;
        o[0] += next_chunk_offset[0];
        o[1] += next_chunk_offset[1];
        o[2] += next_chunk_offset[2];
        // createMarker(o[0], o[1], o[2], i % 2 === 0 ? 0xFF0000 : 0x00FF00, undefined, 120);
    }
    return chunk_list;
}

function _Request_Pointerlock() {
    if (!initializationFlags.finished) {
        console.log('Ignored because initialization is still in progress');
        return;
    }
    document.body.requestPointerLock();
}

function _Full_Screen_Request_Unsuccessful() {
    is_pointerlocked = false;
}

function _Launch_Relive_World() {
    if (is_relive_world_active) {
        console.log('Skipped relive world because it is currently active');
        return;
    }
    is_relive_world_active = true;
    const cx = Math.floor(position.x / 16);
    const cy = Math.floor(position.y / 16);
    const cz = Math.floor(position.z / 16);
    Relive_World(cx, cy, cz)
        .then(() => {
            console.log('Relive world finished');
            is_relive_world_active = false;
        })
        .catch((err) => {
            console.log('Relive world failed:', err);
            is_relive_world_active = false;
        });
}

function _Issue_Block_Creation_Request(x, y, z, id) {
    next_update_action = { type: 'create', x, y, z, bid: id };
}

Set_Global('issueBlockCreationRequest', _Issue_Block_Creation_Request);

function _Issue_Block_Destruction_Request(x, y, z) {
    next_update_action = { type: 'delete', x, y, z };
    selection_box.visible = false;
}

Set_Global('issueBlockDestructionRequest', _Issue_Block_Destruction_Request);

// PUBLIC API

/**
 * Loads the input handler, setting up event listeners and initializing camera objects.
 * @param {HTMLCanvasElement} canvas - The canvas element to attach events to
 * @param {THREE.Scene} scene - The Three.js scene
 * @param {THREE.Camera} receivedCamera - The camera to use
 * @returns {Promise<{pitchObject: THREE.Object3D, yawObject: THREE.Object3D}>}
 */
export async function Load(canvas, scene, receivedCamera) {
    camera = receivedCamera;

    const ctrl_type = {
        mobileScore: 50,
        touch: { t: NaN, x: NaN, y: NaN },
        hasLock: false,
    };

    Set_Global('guessMobileControlObj', ctrl_type);

    canvas.addEventListener('touchstart', (event) => {
        const touch = event.changedTouches?.[0];
        if (!touch) {
            return;
        }
        ctrl_type.touch.t = Date.now();
        ctrl_type.touch.x = touch.clientX;
        ctrl_type.touch.y = touch.clientY;
        if (!flags.isMobileControlsActive && !ctrl_type.hasLock) {
            _Start_Mobile_Controls('first touch');
            createSnackbarAlert('Enabled mobile controls.', 'info');
        }
    });

    window.addEventListener('click', (event) => {
        const time_since_touch_start = Math.abs(Date.now() - ctrl_type.touch.t);
        const distance_from_touch = Math.abs(ctrl_type.touch.x - event.clientX) + Math.abs(ctrl_type.touch.y - event.clientY);
        if (!(time_since_touch_start < 200) && !(distance_from_touch < 100)) {
            ctrl_type.mobileScore = Math.max(0, ctrl_type.mobileScore - 40);
            if (flags.isMobileControlsActive === undefined && ctrl_type.mobileScore <= 0) {
                _Stop_Mobile_Controls('detected desktop usage');
                // createSnackbarAlert("Disabled mobile controls.", "info");
            }
        }
        if ((time_since_touch_start < 200) && (distance_from_touch < 50)) {
            ctrl_type.mobileScore = Math.min(100, ctrl_type.mobileScore + 40);
            if (!flags.isMobileControlsActive && ctrl_type.mobileScore >= 100) {
                _Start_Mobile_Controls('detected mobile usage');
                createSnackbarAlert('Enabled mobile controls.', 'info');
            }
        }
        if (is_first_click && !flags.isMobileControlsActive && distance_from_touch < 50 && time_since_touch_start <= 200) {
            ctrl_type.mobileScore = 100;
            _Start_Mobile_Controls('detected first click touch');
            createSnackbarAlert('Enabled mobile controls.', 'info');
        }
        is_first_click = false;
        if (!is_full_screen && (String(flags.isForcedFullscreenMode) === 'true' || (flags.isMobileControlsActive === 'mobile' && flags.isMobileControlsActive) || (flags.isMobileControlsActive === 'desktop' && !flags.isMobileControlsActive))) {
            if (!initializationFlags.finished) {
                return console.log('Skipping fullscreen request because initialization is not finished');
            }
            chat_open_time = Date.now();
            document.body
                .requestFullscreen()
                .then(_Request_Pointerlock, _Full_Screen_Request_Unsuccessful);
        } else if (!is_pointerlocked && !flags.isMobileControlsActive) {
            if (ForegroundHandler.flags.chatOpened) {
                const ratio = event.clientY / window.innerHeight;

                if (ratio < 0.3 || ratio > 0.7) {
                    return;
                }
                const textArea = document.querySelector('.chat-input');
                if (textArea && event.target === textArea) {
                    return;
                }
                if (Math.abs(Date.now() - menu_open_time) < 750) {
                    return;
                }
                ForegroundHandler.Close_Chat();
            }
            if (event.clientY < window.innerHeight * 0.8) {
                _Request_Pointerlock();
            }
        }
    });

    let last_player_pose = (sessionStorage.getItem('last-player-pose') || '0').split(',').map(i => parseFloat(i));
    if (last_player_pose.length < 3 || last_player_pose.slice(0, 6).some(num => isNaN(num))) {
        last_player_pose = (localStorage.getItem('last-player-pose') || '0').split(',').map(i => parseFloat(i));
    }
    if (last_player_pose.length < 3 || last_player_pose.slice(0, 6).some(num => isNaN(num))) {
        last_player_pose = [];
    }
    if (last_player_pose.length >= 3 && last_player_pose.slice(0, 5).every((v) => !isNaN(v))) {
        console.log('Initializing last local player position.');
        Set_Player_Position(last_player_pose);
    } else {
        console.log('No valid last player position found, using default');
        pitchObject.rotation.set(
            camera.rotation.x,
            camera.rotation.y,
            camera.rotation.z,
        );
        yawObject.position.set(
            camera.position.x,
            camera.position.y,
            camera.position.z,
        );
    }

    yawObject.name = 'Camera Wrapper';
    pitchObject.add(camera);
    yawObject.add(pitchObject);

    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);

    scene.add(yawObject);

    selection_box = new THREE.Group();

    for (const size of [600, 900, 1500]) {
        selection_box.add(
            new THREE.LineSegments(
                new THREE.EdgesGeometry(
                    new THREE.BoxGeometry(1 + 1 / size, 1 + 1 / size, 1 + 1 / size),
                ),
                new THREE.LineBasicMaterial({
                    color: new THREE.Color(0x222222),
                }),
            ),
        );
    }

    scene.add(selection_box);

    document.addEventListener('mousemove', (event) => {
        if (!is_pointerlocked) {
            return;
        }

        const movement_x = event.movementX || 0;
        const movement_y = event.movementY || 0;

        if (movement_x !== 0 || movement_y !== 0) {
            _Mark_Position_As_Dirty();
        }

        yawObject.rotation.y -= movement_x * 0.002;
        pitchObject.rotation.x -= movement_y * 0.002;

        pitchObject.rotation.x = Math.max(
            -PI_2,
            Math.min(PI_2, pitchObject.rotation.x),
        );
        if (
            !flags.dirty &&
            Math.abs(rotation.pitch - pitchObject.rotation.x) > 0.001
        ) {
            _Mark_Position_As_Dirty();
        }
        rotation.pitch = pitchObject.rotation.x;
        if (!flags.dirty && Math.abs(rotation.yaw - yawObject.rotation.y) > 0.001) {
            _Mark_Position_As_Dirty();
        }
        rotation.yaw = yawObject.rotation.y;
    });

    document.addEventListener('fullscreenChange', function () {
        is_full_screen = document.fullscreenElement !== null;
    });

    document.addEventListener('pointerlockchange', function (_event) {
        is_pointerlocked =
            document.pointerLockElement !== null &&
            document.pointerLockElement !== undefined;
        if (!is_pointerlocked && !ForegroundHandler.flags.chatOpened && !InventoryHandler.Is_Inventory_Open()) {
            menu_open_time = Date.now();
            ForegroundHandler.Open_Chat();
        } else if (is_pointerlocked) {
            ctrl_type.hasLock = true;
            if (flags.isMobileControlsActive) {
                _Stop_Mobile_Controls('pointerlock');
                //createSnackbarAlert("Disabled mobile controls.", "info");
            }
        }
    });

    document.addEventListener('pointerlockerror', function (_event) {
        try {
            document.exitPointerLock();
        } catch (err) {
            // do nothing on error
        }
        is_pointerlocked = false;
        /*
        if (flags.mobileControlsActive === undefined && !ctrlType.move.t && !ctrlType.touch.t && !ctrlType.hasLock) {
          ctrlType.hasLock = true;
          console.error("Pointer lock error event:", event);
          // requestPointerlock(); // Do not call again because it will just fail again in loop
          console.log('Initializing mobile controls');
          startMobileControls('failed pointer lock');
        }
        */
    });

    window.addEventListener('keydown', (event) => {
        if (!flags.isMobileControlsActive && event.code === 'KeyU' && event.ctrlKey) {
            console.log('Clearing text area');
            event.preventDefault();
            const list = Array.from(document.querySelectorAll('.chat-input'));
            for (const t of list) {
                if (t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement) {
                    t.value = '';
                } else if (t instanceof HTMLElement) {
                    t.innerHTML = '';
                }
            }
            return;
        }

        if (!ForegroundHandler.flags.chatOpened && flags.isMobileControlsActive && event.code === 'Escape') {
            _Stop_Mobile_Controls('escape key');
            return;
        }
        if (ForegroundHandler.flags.chatOpened) {
            // console.log("Chat opened, handling keydown event:", event);
            if (event.code === 'Escape' || (event.code === 'ArrowLeft' && event.altKey)) {
                ForegroundHandler.Close_Chat();
                _Request_Pointerlock();
                event.preventDefault();
                return;
            }
            if (event.code === 'Enter' || event.code === 'Return' || event.key === 'Enter' || event.key === 'Return') {
                ForegroundHandler.Send_Chat_Message();
                event.preventDefault();
                return;
            }
            return;
        }
        if (!ForegroundHandler.flags.chatOpened && (event.code === 'Escape' || event.code === 'KeyT') && !is_pointerlocked) {
            console.log('Opening chat because of keydown event:', event);
            ForegroundHandler.Open_Chat();
            event.preventDefault();
            return;
        }
        if (event.code === 'KeyW') {
            forward = 1;
        } else if (event.code === 'KeyA') {
            left = 1;
        } else if (event.code === 'KeyS') {
            backward = 1;
        } else if (event.code === 'KeyD') {
            right = 1;
        } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
            down = 1;
        } else if (event.code === 'Space') {
            up = 1;
        }
        if (event.code === 'KeyR') {
            if (MultiplayerHandler.flags.active) {
                _Launch_Relive_World();
            } else {
                Reset_Local_World();
            }
        }
        if (event.code === 'Digit1' || event.code === 'Numpad1') {
            InventoryHandler.Select_Hotbar_Slot(0);
        } else if (event.code === 'Digit2' || event.code === 'Numpad2') {
            InventoryHandler.Select_Hotbar_Slot(1);
        } else if (event.code === 'Digit3' || event.code === 'Numpad3') {
            InventoryHandler.Select_Hotbar_Slot(2);
        } else if (event.code === 'Digit4' || event.code === 'Numpad4') {
            InventoryHandler.Select_Hotbar_Slot(3);
        } else if (event.code === 'Digit5' || event.code === 'Numpad5') {
            InventoryHandler.Select_Hotbar_Slot(4);
        } else if (event.code === 'Digit6' || event.code === 'Numpad6') {
            InventoryHandler.Select_Hotbar_Slot(5);
        } else if (event.code === 'Digit7' || event.code === 'Numpad7') {
            InventoryHandler.Select_Hotbar_Slot(6);
        } else if (event.code === 'Digit8' || event.code === 'Numpad8') {
            InventoryHandler.Select_Hotbar_Slot(7);
        } else if (event.code === 'Digit9' || event.code === 'Numpad9') {
            InventoryHandler.Select_Hotbar_Slot(8);
        } else if (event.code === 'KeyE') {
            if (!ForegroundHandler.flags.chatOpened) {
                InventoryHandler.Toggle_Inventory();
                event.preventDefault();
                return;
            }
        } else if (event.code === 'KeyT' || event.code === 'KeyI' || (event.code === 'KeyC' && event.ctrlKey)) {
            if (is_pointerlocked) {
                try {
                    document.exitPointerLock();
                    is_pointerlocked = false;
                } catch (err) {
                    console.error('Error exiting pointer lock:', err);
                }
            }
            menu_open_time = Date.now();
            ForegroundHandler.Open_Chat();
        }
    });

    window.addEventListener('keyup', (event) => {
        if (event.code === 'KeyW') {
            forward = 0;
        } else if (event.code === 'KeyA') {
            left = 0;
        } else if (event.code === 'KeyS') {
            backward = 0;
        } else if (event.code === 'KeyD') {
            right = 0;
        } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
            down = 0;
        } else if (event.code === 'Space') {
            up = 0;
        }
    });

    window.addEventListener('mousedown', function (event) {
        if (!is_pointerlocked) {
            return;
        }
        const is_left_click = event.button === 0;
        const is_middle_click = event.button === 1;
        const is_right_click = event.button === 2;
        if (is_right_click && target_block) {
            _Issue_Block_Creation_Request(
                target_block.tx + SIDE_DISPLACEMENT[target_block.sideId].inverse[0],
                target_block.ty + SIDE_DISPLACEMENT[target_block.sideId].inverse[1],
                target_block.tz + SIDE_DISPLACEMENT[target_block.sideId].inverse[2],
                InventoryHandler.Get_Selected_Block_Id(),
            );
            event.preventDefault();
            return;
        }
        if (is_middle_click && target_block) {
            const target = Get(target_block.tx, target_block.ty, target_block.tz);
            if (target && target.id) {
                InventoryHandler.Set_Hotbar_Slot_Block(target.id);
            }
            return;
        }
        if (is_left_click && target_block) {
            _Issue_Block_Destruction_Request(
                target_block.tx,
                target_block.ty,
                target_block.tz,
            );
            event.preventDefault();
        }
    });

    window.addEventListener('wheel', function (event) {
        if (!is_pointerlocked) {
            return;
        }
        if (InventoryHandler.Is_Inventory_Open()) {
            return;
        }
        if (event.deltaY > 0) {
            InventoryHandler.Cycle_Hotbar(1);
        } else if (event.deltaY < 0) {
            InventoryHandler.Cycle_Hotbar(-1);
        }
    }, { passive: true });

    return { pitchObject, yawObject };
}

/**
 * Called each frame to update movement, block interactions, and selection.
 * @param {number} _frame - The current frame number
 */
export function Update(_frame) {
    const movement_id = forward * 8 + backward * 4 + right * 2 + left;
    if (movement_id !== 0) {
        _Mark_Position_As_Dirty();
        Move_Towards_Angle(angle_by_movement_id[movement_id]);
    }
    if (up && !down) {
        _Mark_Position_As_Dirty();
        Move_Vertically(1);
    } else if (down && !up) {
        _Mark_Position_As_Dirty();
        Move_Vertically(-1);
    }
    if (next_update_action) {
        if (next_update_action.type === 'create') {
            Set(
                next_update_action.x,
                next_update_action.y,
                next_update_action.z,
                next_update_action.bid,
            );
            Send_Player_Action_To_Server_Eventually({
                type: 'place',
                x: next_update_action.x,
                y: next_update_action.y,
                z: next_update_action.z,
                bid: next_update_action.bid,
            });
            next_update_action = null;
        } else if (next_update_action.type === 'delete') {
            Set(next_update_action.x, next_update_action.y, next_update_action.z, 0);
            selection_box.visible = false;
            Send_Player_Action_To_Server_Eventually({
                type: 'punch',
                x: next_update_action.x,
                y: next_update_action.y,
                z: next_update_action.z,
            });
            next_update_action = null;
        }
    }

    // Update selection box every 4th frame
    if ((counter++) > 4) {
        counter = 0;
        target_block = _Get_Target_Block();
        if (target_block) {
            if (!selection_box.visible) {
                selection_box.visible = true;
            }
            // SIDE_DISPLACEMENT[target_block.sideId].inverse
            if (
                selection_box.position.x !== target_block.tx ||
                selection_box.position.y !== target_block.ty ||
                selection_box.position.z !== target_block.tz
            ) {
                selection_box.position.set(
                    target_block.tx,
                    target_block.ty,
                    target_block.tz,
                );
            }
            if (
                selection_box.scale.x !== target_block.sx ||
                selection_box.scale.y !== target_block.sy ||
                selection_box.scale.z !== target_block.sz
            ) {
                selection_box.scale.set(target_block.sx, target_block.sy, target_block.sz);
            }
        } else if (selection_box.visible) {
            selection_box.visible = false;
        }
    }

    if (MultiplayerHandler.flags.active && moved) {
        // placeholder for multiplayer movement sync
    }
}

/**
 * @param {{ x: number; y: number; z: number; yaw?: number; pitch?: number; } | number[]} position
 * @param {{ x: number; y: number; z: number; yaw?: number; pitch?: number; } | number[]} [direction]
 */
export function Set_Player_Position(position, direction) {
    let x = yawObject.position.x;
    let y = yawObject.position.y;
    let z = yawObject.position.z;
    let yaw = yawObject.rotation.y;
    let pitch = pitchObject.rotation.x;
    console.log('Moving player position from', x, y, z, 'yaw:', yaw, 'pitch:', pitch);

    // console.log("Setting player position", position);
    x = !isNaN(position['x']) ? position['x'] : !isNaN(position[0]) ? position[0] : 0;
    y = !isNaN(position['y']) ? position['y'] : !isNaN(position[1]) ? position[1] : 0;
    z = !isNaN(position['z']) ? position['z'] : !isNaN(position[2]) ? position[2] : 0;
    yawObject.position.set(x, y, z);
    if (
        !direction &&
        position instanceof Array &&
        position.length === 6 &&
        typeof position[3] === 'number' &&
        !isNaN(position[3]) &&
        typeof position[4] === 'number' &&
        !isNaN(position[4]) &&
        typeof position[5] === 'number' &&
        !isNaN(position[5]) &&
        position[5] !== 0
    ) {
        // Look at the direction
    }
    yaw = position['yaw'] || position[3] || direction?.['yaw'] || direction?.[0];
    pitch = position['pitch'] || position[4] || direction?.['pitch'] || direction?.[1];
    if (yaw === undefined && position instanceof Array && position.length >= 6) {
        yaw = position[3];
        pitch = position[4];
    }

    if (typeof yaw === 'number' && !isNaN(yaw)) {
        yawObject.rotation.y = yaw;
    }
    if (typeof pitch === 'number' && !isNaN(pitch)) {
        pitchObject.rotation.x = pitch;
    }
    console.log('Set player position to', x, y, z, 'yaw:', yaw, 'pitch:', pitch);
}

Set_Global('setPlayerPosition', Set_Player_Position);
