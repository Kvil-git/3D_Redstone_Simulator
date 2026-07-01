/*
 * Marker utility
 *
 * Creates a 3D cross-hair marker in the scene for debugging.
 */

import * as THREE from '../libs/three.module.js';

// PUBLIC API

/**
 * Add a cross-hair marker to the 3D scene at the given coordinates.
 * @param {number} [x=0] - X position.
 * @param {number} [y=0] - Y position.
 * @param {number} [z=0] - Z position.
 * @param {number|THREE.Color} [color=0xFFFFFF] - Marker colour.
 * @param {number} [size=1/16] - Half-size of each arm.
 * @param {number|null} [duration=null] - Auto-remove after N seconds (null = keep).
 * @returns {THREE.LineSegments} The created marker lines.
 */
export function Create_Marker(
    x        = 0,
    y        = 0,
    z        = 0,
    color    = 0xFFFFFF,
    size     = 1 / 16,
    duration = null,
) {
    const color_obj = (typeof color === 'number')
        ? new THREE.Color(color)
        : (color instanceof THREE.Color)
            ? color
            : undefined;

    const geometry = new THREE.BufferGeometry();
    const vertices = new Float32Array([
        // Line 1
        x, y - size, z,
        x, y + size, z,
        // Line 2
        x, y, z - size,
        x, y, z + size,
        // Line 3
        x - size, y, z,
        x + size, y, z,
    ]);
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));

    const material = new THREE.LineBasicMaterial({
        color:     color_obj,
        linewidth: 1,
    });

    const lines = new THREE.LineSegments(geometry, material);
    const scene = window['scene'];

    if (scene) {
        scene.add(lines);
    }

    if (duration) {
        setTimeout(() => {
            scene.remove(lines);
        }, duration * 1000);
    }

    return lines;
}

// SIDE EFFECTS

document.addEventListener('keydown', (event) => {
    if (event.keyCode === 113 || event.code === 'F2') {
        event.preventDefault();
    } else if (event.keyCode === 114 || event.code === 'F3') {
        event.preventDefault();
    } else if (event.keyCode === 115 || event.code === 'F4') {
        event.preventDefault();
    }
});

window.addEventListener('keyup', (event) => {
    if (event.code === 'F4') {
        // Debug shortcut placeholder
    }
});

window['Create_Marker'] = Create_Marker;
