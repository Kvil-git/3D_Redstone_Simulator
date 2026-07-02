/*
 * Face bounds calculation
 *
 * Computes the four corner positions of a block face in world space.
 */

import * as THREE from '../libs/three.module.js';

// CONSTANTS

const PI_HALF_HALF = Math.PI / 4;

// PRIVATE FUNCTIONS

/**
 * Compute the "up" direction vector for a face based on its rotation id.
 * @param {number} rotation_id
 * @returns {THREE.Vector3}
 */
function Get_Face_Up_Direction(rotation_id) {
    const rz = Math.floor(rotation_id)      % 10;
    const ry = Math.floor(rotation_id / 10)  % 10;
    const rx = Math.floor(rotation_id / 100) % 10;

    const v = new THREE.Vector3(0, 1, 0);

    if (rx === 4 && rz === 4) {
        // Rotation around the y axis (x, z plane) — no change
    } else if (rx === 4) {
        // Rotation around the x, y plane or combination with y
        v.applyAxisAngle({ x: -1, y: 0, z: 0 }, (rz - 4) * PI_HALF_HALF);
    } else if (rz === 4) {
        // Rotation around the y, z plane or combination with y
        v.applyAxisAngle({ x: 0, y: 0, z: -1 }, (rx - 4) * PI_HALF_HALF);
    } else {
        throw new Error(
            `Unknown rotation id: ${rotation_id} (${rx}, ${ry}, ${rz})`,
        );
    }

    return v;
}

/**
 * Compute the "right" direction vector for a face based on its rotation id.
 * @param {number} rotation_id
 * @returns {THREE.Vector3}
 */
function Get_Face_Right_Direction(rotation_id) {
    const rz = Math.floor(rotation_id)      % 10;
    const ry = Math.floor(rotation_id / 10)  % 10;
    const rx = Math.floor(rotation_id / 100) % 10;

    const v = new THREE.Vector3(-1, 0, 0);

    if (rx === 4 && ry === 4) {
        // Rotation around the x, y plane — no change
    } else if (rx === 4 && rz === 4) {
        // Rotation around the y axis (x, z plane)
        v.applyAxisAngle({ x: 0, y: -1, z: 0 }, (ry - 4) * PI_HALF_HALF);
    } else if (ry === 4 && rz === 4) {
        // Rotation around the y, z plane
        v.applyAxisAngle({ x: 0, y: 0, z: -1 }, (rx - 4) * PI_HALF_HALF);
    } else {
        throw new Error(
            `Unknown rotation id: ${rotation_id} (${rx}, ${ry}, ${rz})`,
        );
    }

    return v;
}

// PUBLIC API

/**
 * Get the four corners of a block face in world coordinates.
 * @param {{x: number, y: number, z: number, rotationId: number}} face
 * @param {number} [cx=0] - Chunk x offset.
 * @param {number} [cy=0] - Chunk y offset.
 * @param {number} [cz=0] - Chunk z offset.
 * @returns {{x: number, y: number, z: number}[]} Four corner points.
 */
export default function Get_Face_Bounds(face, cx = 0, cy = 0, cz = 0) {
    // @ts-ignore
    if (face.ref && face.ref.data?.isTorch) {
        throw new Error('Unimplemented');
    }

    const up    = Get_Face_Up_Direction(face.rotationId);
    const right = Get_Face_Right_Direction(face.rotationId);

    const origin_x = cx * 16 + face.x;
    const origin_y = cy * 16 + face.y;
    const origin_z = cz * 16 + face.z;

    const corners = [
        {
            x: origin_x + ( up.x + right.x) / 2,
            y: origin_y + ( up.y + right.y) / 2,
            z: origin_z + ( up.z + right.z) / 2,
        },
        {
            x: origin_x + ( up.x - right.x) / 2,
            y: origin_y + ( up.y - right.y) / 2,
            z: origin_z + ( up.z - right.z) / 2,
        },
        {
            x: origin_x + (-up.x - right.x) / 2,
            y: origin_y + (-up.y - right.y) / 2,
            z: origin_z + (-up.z - right.z) / 2,
        },
        {
            x: origin_x + (-up.x + right.x) / 2,
            y: origin_y + (-up.y + right.y) / 2,
            z: origin_z + (-up.z + right.z) / 2,
        },
    ];

    return corners;
}
