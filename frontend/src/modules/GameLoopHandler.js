/*
 * GameLoopHandler
 *
 * Fixed-timestep game loop with variable rendering and overflow
 * protection.
 */

import Performancer from '../classes/Performancer.js';

// CONSTANTS

const IS_CONSTANT_TIME = false;
const PERIOD = 1000 / 60; // 60 FPS

// MODULE-LEVEL VARIABLES

let extra_ms      = 0;
let last_time     = performance.now();
let performancer;
let is_running    = false;

let update_func;
let draw_func;
let overflow_func;

let frame = 0;

// PRIVATE FUNCTIONS

/**
 * Main loop iteration.
 */
function _Update() {
    let delta = extra_ms - last_time
        + (last_time = performance.now());

    performancer.Update(delta);

    if (IS_CONSTANT_TIME) {
        update_func(frame);
        frame++;
        draw_func();
    } else {
        if (delta < PERIOD) {
            extra_ms = delta;
        } else if (delta > PERIOD * 16) {
            if (delta > 3000) {
                overflow_func(delta);
            } else {
                update_func(frame);
                update_func(frame + 1);
                update_func(frame + 2);
                frame += 3;
            }
            delta = 0;
        } else {
            while (delta > PERIOD) {
                delta -= PERIOD;
                update_func(frame);
                frame++;
            }
            draw_func();
        }

        extra_ms = delta;
    }

    if (is_running) {
        requestAnimationFrame(_Update);
    }
}

// PUBLIC API

/**
 * Initialise the game loop.
 * @param {() => any} update
 * @param {() => any} draw
 * @param {() => any} overflow
 */
export function Load(update, draw, overflow) {
    update_func  = update;
    draw_func    = draw;
    overflow_func = overflow;
    performancer = new Performancer(true);
    performancer.Attach(document.body);
}

/**
 * Start the game loop.
 */
export function Start() {
    is_running = true;
    draw_func();
    update_func();
    requestAnimationFrame(_Update);
}

/**
 * Stop the game loop.
 */
export function Stop() {
    is_running = false;
}
