/*
 * Redstone Handler
 *
 * Main engine for redstone power propagation, block updates, and
 * component evaluation.
 */

import {
    Get_Component_Type,
    Is_Redstone_Component,
    BLOCK_ID_WIRE,
    BLOCK_ID_TORCH,
    BLOCK_ID_REPEATER,
    BLOCK_ID_COMPARATOR,
    BLOCK_ID_SOURCE_BLOCK,
    BLOCK_ID_LAMP,
    BLOCK_ID_LEVER,
    COMPONENT_WIRE,
    COMPONENT_TORCH,
    COMPONENT_REPEATER,
    COMPONENT_COMPARATOR,
    COMPONENT_LAMP,
    COMPONENT_LEVER,
    COMPONENT_SOURCE_BLOCK,
} from './Redstone_Component_Types.js';

// CONSTANTS

const MAX_ITERATIONS = 100000;

const SIX_DIRECTIONS = [
    [0, 0, 1],
    [0, 0, -1],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
];

// Directions for repeaters/comparators (front = output)
const DIRECTION_OFFSETS = [
    [0, 0, 1],   // 0: +Z
    [1, 0, 0],   // 1: +X
    [0, 0, -1],  // 2: -Z
    [-1, 0, 0],  // 3: -X
    [0, 1, 0],   // 4: +Y
    [0, -1, 0],  // 5: -Y
];

// MODULE-LEVEL VARIABLES

let world_accessor    = null;
let pending_updates   = new Set();
let tick_events       = new Map(); // tick_number → events[]
let current_tick      = 0;

// ── Helpers ────────────────────────────────────────────────────────

/**
 * Format a position as a map key.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {string}
 */
function _Pos_Key(x, y, z) {
    return `${x},${y},${z}`;
}

/**
 * Enqueue a position for a block‑update evaluation.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
function _Enqueue_Update(x, y, z) {
    pending_updates.add(_Pos_Key(x, y, z));
}

/**
 * Enqueue all 6 orthogonal neighbors of a position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
function _Enqueue_Neighbors(x, y, z) {
    for (const [dx, dy, dz] of SIX_DIRECTIONS) {
        _Enqueue_Update(x + dx, y + dy, z + dz);
    }
}

/**
 * Quick check whether a solid block is not a redstone component.
 * @param {object} block
 * @returns {boolean}
 */
function _Is_Solid_Block(block) {
    if (!block) {
        return false;
    }
    return !Is_Redstone_Component(block.id);
}

/**
 * Check whether a block is emitting power to an adjacent position.
 * @param {object} block
 * @param {number} block_id
 * @param {number} bx
 * @param {number} by
 * @param {number} bz
 * @param {number} target_x
 * @param {number} target_y
 * @param {number} target_z
 * @returns {boolean}
 */
function _Is_Emitting_To(
    block, block_id, bx, by, bz,
    target_x, target_y, target_z,
) {
    if (!block) {
        return false;
    }

    const dx = target_x - bx;
    const dy = target_y - by;
    const dz = target_z - bz;

    switch (Get_Component_Type(block_id)) {
        case COMPONENT_TORCH:
            // Torch is ON when powered=false → emits to all adjacent
            // except the block it is attached to (below)
            if (block.metadata.powered) {
                return false;
            }
            return dy !== -1;

        case COMPONENT_SOURCE_BLOCK:
            // Always emits
            return true;

        case COMPONENT_LEVER:
            // Lever emits when powered=true
            return block.metadata.powered === true;

        case COMPONENT_REPEATER: {
            // Repeater outputs in its front direction
            if (block.metadata.powered !== true) {
                return false;
            }
            const dir_r = block.metadata.direction || 0;
            const front_r = DIRECTION_OFFSETS[dir_r];
            return dx === front_r[0]
                && dy === front_r[1]
                && dz === front_r[2];
        }
        case COMPONENT_COMPARATOR: {
            if (block.metadata.powered !== true) {
                return false;
            }
            const dir_c = block.metadata.direction || 0;
            const front_c = DIRECTION_OFFSETS[dir_c];
            return dx === front_c[0]
                && dy === front_c[1]
                && dz === front_c[2];
        }

        default:
            return false;
    }
}

/**
 * Get the maximum power a wire can receive at a given position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {number}
 */
function _Calculate_Wire_Power(x, y, z) {
    let max_power = 0;

    for (const [dx, dy, dz] of SIX_DIRECTIONS) {
        const nx = x + dx;
        const ny = y + dy;
        const nz = z + dz;
        const neighbor = world_accessor.Get_Block(nx, ny, nz);

        if (!neighbor) {
            continue;
        }

        const nid = neighbor.id;

        // Wire-to-wire: power = neighbor.power - 1
        if (nid === BLOCK_ID_WIRE) {
            const p = (neighbor.metadata.power || 0) - 1;
            if (p > max_power) {
                max_power = p;
            }
            continue;
        }

        // Power source directly adjacent
        if (_Is_Emitting_To(neighbor, nid, nx, ny, nz, x, y, z)) {
            max_power = 15;
            continue;
        }

        // Solid block that is hard-powered (from repeater)
        if (_Is_Solid_Block(neighbor) && neighbor.metadata.hard_powered) {
            max_power = 15;
            continue;
        }
    }

    return max_power;
}

/**
 * Check whether a block is powered (hard, soft, or by adjacent source).
 * Used by torch evaluation.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {boolean}
 */
function _Is_Block_Powered(x, y, z) {
    const block = world_accessor.Get_Block(x, y, z);
    if (!block) {
        return false;
    }

    if (block.metadata.hard_powered) {
        return true;
    }

    if (block.metadata.soft_powered) {
        return true;
    }

    // Check if any adjacent redstone component is emitting into this block
    for (const [dx, dy, dz] of SIX_DIRECTIONS) {
        const nx = x + dx;
        const ny = y + dy;
        const nz = z + dz;
        const neighbor = world_accessor.Get_Block(nx, ny, nz);

        if (!neighbor) {
            continue;
        }

        if (_Is_Emitting_To(neighbor, neighbor.id, nx, ny, nz, x, y, z)) {
            return true;
        }

        // An adjacent wire with power > 0 makes this block powered
        if (neighbor.id === BLOCK_ID_WIRE
            && (neighbor.metadata.power || 0) > 0) {
            return true;
        }
    }

    return false;
}

/**
 * Get the effective redstone power at a position.
 * Reads wire metadata.power directly; for source blocks returns 15.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {number}
 */
function _Get_Power_At(x, y, z) {
    const block = world_accessor.Get_Block(x, y, z);
    if (!block) {
        return 0;
    }
    if (block.id === BLOCK_ID_SOURCE_BLOCK) {
        return 15;
    }
    if (block.id === BLOCK_ID_WIRE) {
        return block.metadata.power || 0;
    }
    return 0;
}

// ── Component evaluators ───────────────────────────────────────────

/**
 * Evaluate a redstone wire at a position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {object} block
 */
function _Evaluate_Wire(x, y, z, block) {
    const new_power = _Calculate_Wire_Power(x, y, z);

    if (new_power !== (block.metadata.power || 0)) {
        block.metadata.power = new_power;

        // Soft-power the block below
        const below = world_accessor.Get_Block(x, y - 1, z);
        if (below && _Is_Solid_Block(below)) {
            below.metadata.soft_powered = new_power > 0;
        }

        _Enqueue_Neighbors(x, y, z);

        world_accessor.Broadcast_Event({
            type:     'set',
            x, y, z,
            b:        BLOCK_ID_WIRE,
            metadata: { power: block.metadata.power },
        });
    }
}

/**
 * Evaluate a redstone torch at a position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {object} block
 */
function _Evaluate_Torch(x, y, z, block) {
    // Torch is attached to block below (y-1) by default
    const attached_block = world_accessor.Get_Block(x, y - 1, z);
    const should_be_powered = attached_block
        ? _Is_Block_Powered(x, y - 1, z)
        : false;

    if (block.metadata.powered !== should_be_powered) {
        block.metadata.powered = should_be_powered;

        _Enqueue_Neighbors(x, y, z);

        world_accessor.Broadcast_Event({
            type:     'set',
            x, y, z,
            b:        BLOCK_ID_TORCH,
            metadata: { powered: block.metadata.powered },
        });
    }
}

/**
 * Evaluate a repeater at a position — schedules delayed output.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {object} block
 */
function _Evaluate_Repeater(x, y, z, block) {
    const dir    = block.metadata.direction || 0;
    const offset = DIRECTION_OFFSETS[dir];

    // Back = input side (opposite of front)
    const bx = x - offset[0];
    const by = y - offset[1];
    const bz = z - offset[2];

    const is_back_powered = _Is_Block_Powered(bx, by, bz);
    const back_power = _Get_Power_At(bx, by, bz);

    // Repeater is powered if back block is powered OR back position has
    // power from wire/source
    const input_powered = is_back_powered || back_power > 0;

    // Only schedule on edge detect
    if (input_powered !== (block.metadata._last_input || false)) {
        block.metadata._last_input = input_powered;

        // Schedule output change in 2 ticks
        const delay = block.metadata.delay || 2;
        const target_tick = current_tick + delay;

        if (!tick_events.has(target_tick)) {
            tick_events.set(target_tick, []);
        }

        // Cancel any previously scheduled event for this repeater
        const existing_key = _Pos_Key(x, y, z);
        for (const [, events] of tick_events) {
            for (let i = events.length - 1; i >= 0; i--) {
                if (
                    events[i].type === 'repeater'
                    && _Pos_Key(events[i].x, events[i].y, events[i].z) === existing_key
                ) {
                    events.splice(i, 1);
                }
            }
        }

        tick_events.get(target_tick).push({
            type:          'repeater',
            x, y, z,
            new_powered:   input_powered,
        });
    }
}

/**
 * Apply a repeater's delayed output change.
 * @param {{x: number, y: number, z: number, new_powered: boolean}} event
 */
function _Apply_Repeater_Output(event) {
    const { x, y, z, new_powered } = event;
    const block = world_accessor.Get_Block(x, y, z);

    if (!block || block.id !== BLOCK_ID_REPEATER) {
        return;
    }

    block.metadata.powered = new_powered;

    const dir    = block.metadata.direction || 0;
    const offset = DIRECTION_OFFSETS[dir];
    const fx = x + offset[0];
    const fy = y + offset[1];
    const fz = z + offset[2];

    // Hard-power the block in front
    const front_block = world_accessor.Get_Block(fx, fy, fz);

    if (front_block && _Is_Solid_Block(front_block)) {
        front_block.metadata.hard_powered = new_powered;
        front_block.metadata.soft_powered = false;
    }

    // Enqueue front position for neighbor updates
    _Enqueue_Update(fx, fy, fz);
    _Enqueue_Neighbors(x, y, z);

    world_accessor.Broadcast_Event({
        type:     'set',
        x, y, z,
        b:        BLOCK_ID_REPEATER,
        metadata: { powered: block.metadata.powered },
    });
}

/**
 * Evaluate a comparator at a position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {object} block
 */
function _Evaluate_Comparator(x, y, z, block) {
    const dir    = block.metadata.direction || 0;
    const offset = DIRECTION_OFFSETS[dir];

    // Back = input side
    const bx = x - offset[0];
    const by = y - offset[1];
    const bz = z - offset[2];



    // Side inputs (left and right relative to direction)
    // Left of direction d: rotate d-1 (or d+3 mod 4)
    // Right of direction d: rotate d+1
    const left_idx  = (dir + 3) % 4;
    const right_idx = (dir + 1) % 4;
    const left_off  = DIRECTION_OFFSETS[left_idx];
    const right_off = DIRECTION_OFFSETS[right_idx];

    const lx = x + left_off[0];
    const ly = y + left_off[1];
    const lz = z + left_off[2];
    const rx = x + right_off[0];
    const ry = y + right_off[1];
    const rz = z + right_off[2];

    // Input values
    const back_power = _Get_Power_At(bx, by, bz);
    const left_power = _Get_Power_At(lx, ly, lz);
    const right_power = _Get_Power_At(rx, ry, rz);

    const side_power = Math.max(left_power, right_power);

    let output_power;
    if (block.metadata.mode === 'subtract') {
        output_power = Math.max(0, back_power - side_power);
    } else {
        // Compare mode: block if side > back
        output_power = (side_power > back_power) ? 0 : back_power;
    }

    const was_powered = block.metadata.powered === true;
    const now_powered = output_power > 0;

    if (was_powered !== now_powered) {
        block.metadata.powered = now_powered;
        _Enqueue_Neighbors(x, y, z);

        world_accessor.Broadcast_Event({
            type:     'set',
            x, y, z,
            b:        BLOCK_ID_COMPARATOR,
            metadata: { powered: block.metadata.powered },
        });
    }
}

/**
 * Evaluate a redstone lamp.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {object} block
 */
function _Evaluate_Lamp(x, y, z, block) {
    let max_power = 0;

    for (const [dx, dy, dz] of SIX_DIRECTIONS) {
        const nx = x + dx;
        const ny = y + dy;
        const nz = z + dz;
        const neighbor = world_accessor.Get_Block(nx, ny, nz);

        if (!neighbor) {
            continue;
        }

        if (neighbor.id === BLOCK_ID_WIRE) {
            const p = neighbor.metadata.power || 0;
            if (p > max_power) {
                max_power = p;
            }
            continue;
        }

        if (_Is_Emitting_To(neighbor, neighbor.id, nx, ny, nz, x, y, z)) {
            max_power = 15;
        }
    }

    const was_lit = block.metadata.lit === true;
    const is_lit  = max_power > 0;

    if (was_lit !== is_lit) {
        block.metadata.lit = is_lit;

        world_accessor.Broadcast_Event({
            type:     'set',
            x, y, z,
            b:        BLOCK_ID_LAMP,
            metadata: { lit: block.metadata.lit },
        });
    }
}

// ── Main processor ─────────────────────────────────────────────────

/**
 * Drain the pending update queue until stable.
 * @returns {number} number of state changes applied
 */
function _Process_Updates() {
    let iteration = 0;
    let changes   = 0;

    while (pending_updates.size > 0 && iteration < MAX_ITERATIONS) {
        iteration++;

        const key  = pending_updates.values().next().value;
        pending_updates.delete(key);

        const parts = key.split(',');
        const x     = parseInt(parts[0], 10);
        const y     = parseInt(parts[1], 10);
        const z     = parseInt(parts[2], 10);

        const block = world_accessor.Get_Block(x, y, z);

        if (!block) {
            continue;
        }

        const block_id = block.id;

        switch (Get_Component_Type(block_id)) {
            case COMPONENT_WIRE:
                _Evaluate_Wire(x, y, z, block);
                changes++;
                break;

            case COMPONENT_TORCH:
                _Evaluate_Torch(x, y, z, block);
                changes++;
                break;

            case COMPONENT_REPEATER:
                _Evaluate_Repeater(x, y, z, block);
                changes++;
                break;

            case COMPONENT_COMPARATOR:
                _Evaluate_Comparator(x, y, z, block);
                changes++;
                break;

            case COMPONENT_LAMP:
                _Evaluate_Lamp(x, y, z, block);
                changes++;
                break;

            default:
                // Not a redstone component – nothing to evaluate
                break;
        }
    }

    return changes;
}

// PUBLIC API

/**
 * Initialise the redstone engine with a world accessor.
 *
 * The accessor must provide:
 *   Get_Block(x, y, z)        → { id, metadata } | null
 *   Set_Block(x, y, z, id, metadata) → void
 *   Broadcast_Event(event)     → void
 *
 * @param {{ Get_Block: Function, Set_Block: Function, Broadcast_Event: Function }} accessor
 */
export function Init(accessor) {
    world_accessor = accessor;
}

/**
 * Reset the engine (clear all state).
 */
export function Reset() {
    pending_updates = new Set();
    tick_events     = new Map();
    world_accessor  = null;
    current_tick    = 0;
}

/**
 * Called when a block is placed or removed.
 * Enqueues neighbor updates to trigger redstone evaluation.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
export function On_Block_Changed(x, y, z) {
    _Enqueue_Update(x, y, z);
    _Enqueue_Neighbors(x, y, z);
}

/**
 * Process one game tick — fires scheduled events, then drains
 * pending updates.
 * @param {number} tick_number
 */
export function On_Tick(tick_number) {
    current_tick = tick_number;
    const events = tick_events.get(tick_number);

    if (events) {
        tick_events.delete(tick_number);

        for (const event of events) {
            switch (event.type) {
                case 'repeater':
                    _Apply_Repeater_Output(event);
                    break;
                default:
                    break;
            }
        }
    }

    _Process_Updates();
}

/**
 * Drain all pending updates without processing ticks.
 */
export function Process_Updates() {
    _Process_Updates();
}

/**
 * Get the power level at a given position.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {number}
 */
export function Get_Power(x, y, z) {
    const block = world_accessor
        ? world_accessor.Get_Block(x, y, z)
        : null;

    if (!block) {
        return 0;
    }

    if (block.id === BLOCK_ID_WIRE) {
        return block.metadata.power || 0;
    }

    return 0;
}

/**
 * Handle player interaction (right-click) at a position.
 * Toggles levers, cycles repeaters, etc.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
export function On_Player_Interact(x, y, z) {
    const block = world_accessor
        ? world_accessor.Get_Block(x, y, z)
        : null;

    if (!block) {
        return;
    }

    if (block.id === BLOCK_ID_LEVER) {
        const was_on  = block.metadata.powered === true;
        block.metadata.powered = !was_on;

        _Enqueue_Neighbors(x, y, z);

        world_accessor.Broadcast_Event({
            type:     'set',
            x, y, z,
            b:        BLOCK_ID_LEVER,
            metadata: { powered: block.metadata.powered },
        });

        _Process_Updates();
    } else if (block.id === BLOCK_ID_REPEATER) {
        // Cycle delay: 1 → 2 → 3 → 4 → 1
        block.metadata.delay = ((block.metadata.delay || 2) % 4) + 1;

        world_accessor.Broadcast_Event({
            type:     'set',
            x, y, z,
            b:        BLOCK_ID_REPEATER,
            metadata: { delay: block.metadata.delay },
        });
    } else if (block.id === BLOCK_ID_COMPARATOR) {
        // Toggle mode
        block.metadata.mode = (block.metadata.mode === 'subtract')
            ? 'compare'
            : 'subtract';

        world_accessor.Broadcast_Event({
            type:     'set',
            x, y, z,
            b:        BLOCK_ID_COMPARATOR,
            metadata: { mode: block.metadata.mode },
        });
    }
}
