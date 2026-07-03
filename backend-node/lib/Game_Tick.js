/*
 * Game Tick
 *
 * Fixed 20 Hz (50 ms) tick loop for redstone and other periodic
 * server-side simulation.
 */

// CONSTANTS

const TICK_INTERVAL_MS = 50;

// MODULE-LEVEL VARIABLES

let tick_handlers      = [];
let current_tick       = 0;
let interval_id        = null;

// PUBLIC API

/**
 * Start the game tick loop.
 * Fires handlers every 50 ms with the tick number (1‑indexed).
 */
export function Start() {
    if (interval_id !== null) {
        return;
    }
    interval_id = setInterval(() => {
        current_tick++;
        for (const handler of tick_handlers) {
            handler(current_tick);
        }
    }, TICK_INTERVAL_MS);
}

/**
 * Stop the game tick loop and reset state.
 */
export function Stop() {
    if (interval_id === null) {
        return;
    }
    clearInterval(interval_id);
    interval_id       = null;
    current_tick      = 0;
    tick_handlers     = [];
}

/**
 * Register a handler to be called every tick.
 * @param {(tick: number) => void} handler
 */
export function Register(handler) {
    tick_handlers.push(handler);
}

/**
 * Get the current tick number (0 before Start).
 * @returns {number}
 */
export function Get_Current_Tick() {
    return current_tick;
}
