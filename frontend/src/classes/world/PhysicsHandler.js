/*
 * PhysicsHandler
 *
 * Basic physics helpers for entity movement.
 */

// CONSTANTS

const GRAVITY = 9.81;

// PUBLIC API

/**
 * Apply velocity to an entity's position for one tick.
 * @param {any}    entity
 * @param {number} delta Time delta in seconds.
 */
export function Apply_Velocity(entity, delta) {
    if (!entity.velocity) {
        return;
    }

    entity.position.x += entity.velocity.x * delta;
    entity.position.y += entity.velocity.y * delta;
    entity.position.z += entity.velocity.z * delta;

    if (!entity.onGround) {
        entity.velocity.y -= GRAVITY * delta;
    } else {
        entity.velocity.y = Math.max(0, entity.velocity.y);
    }
}
