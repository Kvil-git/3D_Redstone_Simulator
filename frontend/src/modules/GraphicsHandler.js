/*
 * GraphicsHandler
 *
 * Initialises THREE.js scene, camera, renderer and block shader
 * material.
 */

import * as THREE from '../libs/three.module.js';
import * as TextureHandler from '../modules/TextureHandler.js';
import { Set_Global } from '../utils/g.js';
import AssetLoader from '../classes/AssetLoader.js';

// MODULE-LEVEL VARIABLES

const AA_SCALE     = 1;
const FIXED_SIZE   = false;
let has_loaded  = false;

/** @type {THREE.Scene} */
export let scene;

/** @type {THREE.PerspectiveCamera} */
let camera;

/** @type {THREE.WebGLRenderer} */
let renderer;

/** @type {string} */
let vertex_shader;

/** @type {string} */
let fragment_shader;

/** @type {THREE.ShaderMaterial} */
let block_material;

// PRIVATE FUNCTIONS

/**
 * Handle window resize events.
 */
function _On_Window_Resize() {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const scaled_width  = (FIXED_SIZE ? 856 : width) * AA_SCALE;
    const scaled_height = (FIXED_SIZE ? 384 : height) * AA_SCALE;

    if (camera) {
        camera.aspect = scaled_width / scaled_height;
        // @ts-ignore
        camera.updateProjectionMatrix();
    }
    if (renderer) {
        renderer.setSize(scaled_width, scaled_height);
        renderer.domElement.style.width  = width.toFixed(3) + 'px';
        renderer.domElement.style.height = height.toFixed(3) + 'px';
        renderer.domElement.width  = scaled_width;
        renderer.domElement.height = scaled_height;
    }
}

// PUBLIC API

/**
 * Create the block shader material.
 * @returns {THREE.ShaderMaterial}
 */
export function Create_Block_Material() {
    const material = new THREE.ShaderMaterial({
        uniforms: {
            texture0: { value: TextureHandler.Get_Main_Texture() },
            texture1: { value: TextureHandler.Get_Ao_Texture() },
            time: { value: 0 },
        },
        vertexShader:   vertex_shader,
        fragmentShader: fragment_shader,
        transparent: true,
    });

    // @ts-ignore
    material.side = THREE.FrontSide;

    return material;
}

/**
 * Initialise the graphics system.
 * @param {HTMLCanvasElement}    canvas
 * @param {WebGLRenderingContext} gl
 * @returns {Promise<{scene: THREE.Scene, camera: THREE.PerspectiveCamera}>}
 */
export async function Load(canvas, gl) {
    if (has_loaded) {
        throw new Error('Graphics are already loaded');
    }

    Set_Global('THREE', THREE);
    Set_Global('canvas', canvas);

    const wrapper = document.querySelector('.background-game-canvas');
    if (!wrapper) {
        throw new Error('Missing canvas object DOM element');
    }
    wrapper.appendChild(canvas);

    camera = new THREE.PerspectiveCamera(
        75, canvas.width / canvas.height, 0.01, 255,
    );
    Set_Global('camera', camera);

    let last_player_pose = (
        sessionStorage.getItem('last-player-pose') || '0'
    ).split(',').map(i => parseFloat(i));

    if (
        last_player_pose.length < 3
        || last_player_pose.slice(0, 6).some(num => isNaN(num))
    ) {
        last_player_pose = (
            localStorage.getItem('last-player-pose') || '0'
        ).split(',').map(i => parseFloat(i));
    }

    if (
        last_player_pose.length < 3
        || last_player_pose.slice(0, 6).some(num => isNaN(num))
    ) {
        last_player_pose = [];
    }

    if (last_player_pose.length >= 3) {
        camera.position.x = isNaN(last_player_pose[0]) ? 0 : last_player_pose[0];
        camera.position.y = isNaN(last_player_pose[2]) ? 0 : last_player_pose[1];
        camera.position.z = isNaN(last_player_pose[1]) ? 0 : last_player_pose[2];
        camera.lookAt(0, 1, 0);
    }

    scene = new THREE.Scene();
    Set_Global('scene', scene);

    const ambient_light = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambient_light);

    const directional_light = new THREE.DirectionalLight(0xffffff, 1);
    directional_light.position.set(10, 10, 10);
    scene.add(directional_light);

    const renderer_config = {
        canvas,
        antialias:     false,
        antialiasing:  false,
        alpha:         false,
        context:       gl,
    };

    renderer = new THREE.WebGLRenderer(renderer_config);
    renderer.setClearColor(0x333333, 1);
    renderer.setSize(canvas.width, canvas.height);

    Set_Global('renderer', renderer);

    vertex_shader   = await AssetLoader.Load_Text(
        'assets/vertex-shader.glsl',
    );
    fragment_shader = await AssetLoader.Load_Text(
        'assets/fragment-shader.glsl',
    );

    has_loaded = true;

    window.addEventListener('resize', _On_Window_Resize);
    _On_Window_Resize();

    return { scene, camera };
}

/**
 * Get the block material (creates it on first call).
 * @returns {THREE.ShaderMaterial}
 */
export function Get_Material() {
    if (!has_loaded) {
        throw new Error('Graphics has not been loaded');
    }
    if (block_material) {
        return block_material;
    }
    if (!vertex_shader || !fragment_shader) {
        throw new Error('Shaders have not been loaded');
    }
    if (!block_material) {
        block_material = Create_Block_Material();
    }
    if (block_material) {
        block_material.dispose = function () {
            throw new Error('Do not dispose of block material!');
        };
    }
    return block_material;
}

/**
 * Render one frame.
 */
export function Draw() {
    renderer.render(scene, camera);
}
