// ============================================================
// IMPORTS
// ============================================================

import * as THREE from '../libs/three.module.js';
import { scene } from '../modules/GraphicsHandler.js';
import { Set_Global } from '../utils/g.js';

// ============================================================
// CONSTANTS
// ============================================================

const FACE_ORDER = ['Right', 'Left', 'Top', 'Bottom', 'Front', 'Back'];
const TEXTURE_SIZE = 64;

// ============================================================
// MODULE-LEVEL VARIABLES
// ============================================================

const texture_loader = new THREE.TextureLoader();
const player_texture_record = {};

const sine_lookup = _Range(-32, 32 + 1, 1)
    .map(i => 0.1666 * Math.PI * (i / 32))
    .map(i => Math.sin(i));

// ============================================================
// PRIVATE FUNCTIONS
// ============================================================

/**
 * @param {number} i
 * @param {number} j
 * @param {number} [step=1]
 * @returns {number[]}
 */
function _Range(i, j, step = 1) {
    const arr = [];
    for (let k = i; k < j; k += step) {
        arr.push(k);
    }
    return arr;
}

/**
 * @param {string} url
 * @returns {Promise<THREE.Texture>}
 */
async function _Create_Player_Texture(url) {
    if (player_texture_record[url]) {
        return player_texture_record[url];
    }
    const texture = await texture_loader.loadAsync(url);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    player_texture_record[url] = texture;
    return texture;
}

/**
 * @param {THREE.Texture} texture
 * @param {Object} uvMappings
 * @returns {THREE.Material[]}
 */
function _Create_Cube_Material(texture, uvMappings) {
    /** @type {any} */
    const materials = [];
    for (const face of FACE_ORDER) {
        const mapping = uvMappings[face];
        if (mapping && texture) {
            const material = new THREE.MeshLambertMaterial({ map: texture.clone() });
            const [x1, y1, x2, y2] = mapping;
            const u1 = x1 / TEXTURE_SIZE;
            const v1 = 1 - (y2 / TEXTURE_SIZE);
            const u2 = x2 / TEXTURE_SIZE;
            const v2 = 1 - (y1 / TEXTURE_SIZE);
            material.map.repeat.set(u2 - u1, v2 - v1);
            material.map.offset.set(u1, v1);
            material.map.wrapS = THREE.ClampToEdgeWrapping;
            material.map.wrapT = THREE.ClampToEdgeWrapping;
            materials.push(material);
        } else {
            materials.push(new THREE.MeshLambertMaterial({ color: 0xff00ff }));
        }
    }
    return materials;
}

// ============================================================
// PUBLIC API
// ============================================================

/**
 * Applies walking animation to the player's legs.
 * @param {THREE.Group} group
 */
export function Apply_Leg_Movement(group) {
    const [leftLegPivot, rightLegPivot] = group.children.slice(group.children.length - 2);
    if (!leftLegPivot || !rightLegPivot) {
        return;
    }
    const i = rightLegPivot.userData.lastRotation = ((rightLegPivot.userData.lastRotation || 0) + 1) % sine_lookup.length;
    rightLegPivot.rotation.x = sine_lookup[i];
    leftLegPivot.rotation.x = -sine_lookup[i];
}

/**
 * @param {THREE.Group} group
 * @param {number} elapsed
 */
export function Apply_Player_Punch(group, elapsed) {
    group.children;
}

/**
 * Applies position and rotation to the player mesh, with smooth head/body separation.
 * @param {THREE.Group} group
 * @param {Object} player
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} yaw
 * @param {number} pitch
 */
export function Apply_Player_Pose(group, player, x, y, z, yaw, pitch) {
    if (!group?.parent || !group?.position) {
        return;
    }
    if (isNaN(x) || isNaN(y) || isNaN(z) || isNaN(yaw) || isNaN(pitch)) {
        return;
    }

    group.position.set(x, y - 22 / 16, z);

    Set_Global('group', group);

    if (typeof group.userData.yaw !== 'number') {
        group.userData.yaw = yaw;
        group.userData.head = 0;
        group.rotation.set(0, group.userData.yaw, 0);
    }
    const yd = yaw - group.userData.yaw - group.userData.head;
    if (Math.abs(yd) > 0.0001) {
        group.userData.head += yd;
        const d = Math.abs(group.userData.head) - 0.6;
        if (d > 0) {
            group.userData.head = 0.6 * Math.sign(group.userData.head);
            group.userData.yaw += d * Math.sign(yd);
            const nyd = yaw - group.userData.yaw - group.userData.head;
            if (Math.abs(nyd) > Math.abs(yd)) {
                throw new Error(`Invalid math: ${JSON.stringify({ yd, nyd, excess: d, userData: group.userData })}`);
            }
        }
        const child = group.children[0];
        child.rotation.set(0, group.userData.head - Math.PI * 2, 0);
        child.rotateOnAxis(new THREE.Vector3(1, 0, 0), Math.PI + pitch / 2);
        group.rotation.set(0, group.userData.yaw, 0);
    }
}

Set_Global('Apply_Player_Pose', Apply_Player_Pose);

/**
 * Creates a full player mesh (head, body, arms, legs) with textured skin.
 * @param {string} name
 * @returns {Promise<THREE.Group>}
 */
export async function Create_Player_Mesh(name) {
    const prefix = '/3D-Redstone-Simulator/frontend/assets/skins';
    const is_author = name && (
        name.toLowerCase().startsWith('gui')
        || name.toLowerCase().startsWith('gravy')
    );
    const group = new THREE.Group();
    group.name = name;
    const playerTexture = await _Create_Player_Texture(
        `${prefix}/${is_author ? 'gravyness.png' : Math.random() > 0.5 ? 'a.png' : 'b.png'}`,
    );

    // Head (8x8x8 pixels)
    const head_geometry = new THREE.BoxGeometry(8 / 16, 8 / 16, 8 / 16, 1, 1, 1);
    const head_uv = {
        Right: [0, 8, 8, 16],
        Left: [16, 8, 24, 16],
        Top: [8, 0, 16, 8],
        Bottom: [16, 0, 24, 8],
        Front: [8, 8, 16, 16],
        Back: [24, 8, 32, 16],
    };
    const head_materials = _Create_Cube_Material(playerTexture, head_uv);
    const head = new THREE.Mesh(head_geometry, head_materials);
    head.name = 'Head';
    head.position.set(0, 22 / 16, 0);

    // Body/Torso (8x12x4 pixels)
    const body_geometry = new THREE.BoxGeometry(8 / 16, 12 / 16, 4 / 16, 1, 1, 1);
    const body_uv = {
        Right: [16, 20, 20, 32],
        Left: [28, 20, 32, 32],
        Top: [20, 16, 28, 20],
        Bottom: [28, 16, 36, 20],
        Front: [20, 20, 28, 32],
        Back: [32, 20, 40, 32],
    };
    const body_materials = _Create_Cube_Material(playerTexture, body_uv);
    const body = new THREE.Mesh(body_geometry, body_materials);
    body.name = 'Body';
    body.position.set(0, 12 / 16, 0);

    // Right Arm (4x12x4 pixels)
    const right_arm_geometry = new THREE.BoxGeometry(4 / 16, 12 / 16, 4 / 16, 1, 1, 1);
    const right_arm_uv = {
        Right: [40, 20, 44, 32],
        Left: [48, 20, 52, 32],
        Top: [44, 16, 48, 20],
        Bottom: [48, 16, 52, 20],
        Front: [44, 20, 48, 32],
        Back: [52, 20, 56, 32],
    };
    const right_arm_materials = _Create_Cube_Material(playerTexture, right_arm_uv);
    const right_arm = new THREE.Mesh(right_arm_geometry, right_arm_materials);
    right_arm.name = 'RightArm';
    right_arm.position.set(-6 / 16, 12 / 16, 0);

    // Left Arm (4x12x4 pixels) - Using 1.8+ skin format
    const left_arm_geometry = new THREE.BoxGeometry(4 / 16, 12 / 16, 4 / 16, 1, 1, 1);
    const left_arm_uv = {
        Right: [32, 52, 36, 64],
        Left: [40, 52, 44, 64],
        Top: [36, 48, 40, 52],
        Bottom: [40, 48, 44, 52],
        Front: [36, 52, 40, 64],
        Back: [44, 52, 48, 64],
    };
    const left_arm_materials = _Create_Cube_Material(playerTexture, left_arm_uv);
    const left_arm = new THREE.Mesh(left_arm_geometry, left_arm_materials);
    left_arm.name = 'LeftArm';
    left_arm.position.set((6 + 0.5) / 16, 12 / 16, 0);

    // Right Leg (4x12x4 pixels)
    const right_leg_geometry = new THREE.BoxGeometry(4 / 16, 12 / 16, 4 / 16, 1, 1, 1);
    const right_leg_uv = {
        Right: [0, 20, 4, 32],
        Left: [8, 20, 12, 32],
        Top: [4, 16, 8, 20],
        Bottom: [8, 16, 12, 20],
        Front: [4, 20, 8, 32],
        Back: [12, 20, 16, 32],
    };
    const right_leg_materials = _Create_Cube_Material(playerTexture, right_leg_uv);
    const right_leg = new THREE.Mesh(right_leg_geometry, right_leg_materials);
    right_leg.name = 'RightLeg';
    right_leg.position.set(0, -(6 + 0.5) / 16, 0);

    // Create pivot group for right leg
    const right_leg_pivot = new THREE.Group();
    right_leg_pivot.name = 'RightLegPivot';
    right_leg_pivot.position.set(-2 / 16, 6 / 16, 0);
    right_leg_pivot.add(right_leg);

    // Left Leg (4x12x4 pixels) - Using 1.8+ skin format
    const left_leg_geometry = new THREE.BoxGeometry(4 / 16, 12 / 16, 4 / 16, 1, 1, 1);
    const left_leg_uv = {
        Right: [16, 52, 20, 64],
        Left: [24, 52, 28, 64],
        Top: [20, 48, 24, 52],
        Bottom: [24, 48, 28, 52],
        Front: [20, 52, 24, 64],
        Back: [28, 52, 32, 64],
    };
    const left_leg_materials = _Create_Cube_Material(playerTexture, left_leg_uv);
    const left_leg = new THREE.Mesh(left_leg_geometry, left_leg_materials);
    left_leg.name = 'LeftLeg';
    left_leg.position.set(0, -6 / 16, 0);

    // Create pivot group for left leg
    const left_leg_pivot = new THREE.Group();
    left_leg_pivot.name = 'LeftLegPivot';
    left_leg_pivot.position.set(2 / 16, 6 / 16, 0);
    left_leg_pivot.add(left_leg);

    group.add(head);
    group.add(body);

    const right_arm_group = new THREE.Group();
    right_arm_group.name = `${right_arm.name}Group`;
    right_arm_group.position.set(-6 / 16, (8 + 10) / 16, 0);

    right_arm.position.set(0, -6 / 16, 0);
    right_arm_group.add(right_arm);
    group.add(right_arm_group);

    const left_arm_group = new THREE.Group();
    left_arm_group.name = `${left_arm.name}Group`;
    left_arm_group.position.set(6 / 16, (8 + 10) / 16, 0);
    left_arm.position.set(0, -6 / 16, 0);
    left_arm_group.add(left_arm);
    group.add(left_arm_group);

    group.add(right_leg_pivot);
    group.add(left_leg_pivot);

    scene.add(group);
    return group;
}

/**
 * @param {any} target
 */
export function Initialize_Punch_Animation(target) {
    throw new Error('Function not implemented.');
}
