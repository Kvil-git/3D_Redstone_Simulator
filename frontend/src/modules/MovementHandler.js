/*
 * MovementHandler
 *
 * Player movement helpers for angle-based walking and vertical
 * motion.
 */

import { yawObject } from './InputHandler.js';

// CONSTANTS

/* eslint-disable-next-line no-loss-of-precision */
const PLAYER_SPEED          = 0.07195416666666666666666666666667;
const PLAYER_VERTICAL_SPEED = 0.08724816666666678;

// PUBLIC API

/**
 * Move the player in a given yaw angle direction.
 * @param {number} yaw
 */
export function Move_Towards_Angle(yaw) {
    yaw += yawObject.rotation.y;

    const dx = -Math.sin(yaw) * PLAYER_SPEED;
    const dz = -Math.cos(yaw) * PLAYER_SPEED;

    if (isNaN(dx)) {
        throw new Error('dx is not a number');
    }
    if (isNaN(dz)) {
        throw new Error('dz is not a number');
    }
    if (isNaN(yawObject.position.x)) {
        throw new Error('y is not a number');
    }
    if (isNaN(yawObject.position.z)) {
        throw new Error('z is not a number');
    }

    yawObject.position.x += dx;
    yawObject.position.z += dz;
}

/**
 * Move the player vertically.
 * @param {number} direction
 */
export function Move_Vertically(direction) {
    yawObject.position.y += direction * PLAYER_VERTICAL_SPEED;
}
