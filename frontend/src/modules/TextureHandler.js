/*
 * TextureHandler
 *
 * Loads block textures, packs them into an atlas, and provides
 * lookup functions for rendering.
 */

import { FALLBACK_TEXTURE }
    from './BlockHandler.js';
import * as THREE from '../libs/three.module.js';
import * as GraphicsHandler from './GraphicsHandler.js';
import * as WorldHandler from '../world/WorldHandler.js';
import { Sleep } from '../utils/sleep.js';

// CONSTANTS

const ATLAS_COLS = 8;
const ATLAS_ROWS = 8;

// MODULE-LEVEL VARIABLES

export const flags = {
    resetTextures:       false,
    hasLoaded:           false,
    pendingMeshUpdates:  [],
};

/** @type {Record<string, {tx: number; ty: number; path: string; image: HTMLImageElement}>} */
let texture_lookup = {};

let main_texture;
let ao_texture;

const TEXTURE_LOADER = new THREE.TextureLoader();

// PRIVATE FUNCTIONS

/**
 * Load an image from a file path.
 * @param {string} filePath
 * @param {HTMLImageElement} [img]
 * @returns {Promise<HTMLImageElement>}
 */
function _Load_Image(filePath, img = new Image()) {
    return new Promise((resolve, reject) => {
        if (!filePath) {
            reject(new Error('File path is required to load image'));
            return;
        }
        if (!filePath.startsWith('/3D-Redstone-Simulator/')) {
            reject(
                new Error(
                    'File path must start with '
                    + `'/3D-Redstone-Simulator/', got: `
                    + `${JSON.stringify(filePath)}`,
                ),
            );
            return;
        }
        img.onload  = resolve.bind(this, img);
        img.onerror = reject.bind(
            this, new Error(`Could not load asset "${filePath}"`),
        );
        img.src = filePath;
    });
}

/**
 * Generate a canvas from the texture lookup.
 * @param {Record<string, {tx: number; ty: number; path: string; image: HTMLImageElement}>} lookup
 * @param {{width: number, height: number}} sizes
 * @returns {HTMLCanvasElement}
 */
function _Generate_Canvas_From_Lookup(lookup, sizes) {
    const canvas = document.createElement('canvas');
    canvas.width  = sizes.width;
    canvas.height = sizes.height;
    const ctx = canvas.getContext('2d');

    for (const filename in lookup) {
        if (!Object.prototype.hasOwnProperty.call(lookup, filename)) {
            continue;
        }
        const image_data = lookup[filename];
        ctx.drawImage(
            image_data.image,
            0, 0, 16, 16,
            image_data.tx * 16, image_data.ty * 16, 16, 16,
        );
    }
    return canvas;
}

/**
 * Copy an image onto a canvas adding a 1px margin around each tile.
 * @param {HTMLCanvasElement} target
 * @param {HTMLCanvasElement | HTMLImageElement} origin
 */
function _Copy_To_Canvas_With_Margin(target, origin) {
    const ctx = target.getContext('2d');
    let dx, dy;

    for (let y = target.height - 16; y >= 0; y -= 16) {
        for (let x = target.width - 16; x >= 0; x -= 16) {
            dx = x + 1 + ((x / 16) | 0) * 2;
            dy = y + 1 + ((y / 16) | 0) * 2;

            if (x >= target.width || y >= target.height) {
                continue;
            }

            ctx.drawImage(origin, x, y, 16, 16, dx, dy, 16, 16);
            ctx.drawImage(target, dx, dy, 16, 1, dx - 1, dy - 1, 18, 1);
            ctx.drawImage(target, dx, dy, 1, 16, dx - 1, dy - 1, 1, 18);
            ctx.drawImage(
                target, dx, dy + 15, 16, 1,
                dx - 1, dy + 15 + 1, 18, 1,
            );
            ctx.drawImage(
                target, dx + 15, dy, 1, 16,
                dx + 15 + 1, dy - 1, 1, 18,
            );
        }
    }
}

/**
 * Copy an atlas grid canvas into a larger margin canvas,
 * placing tiles at (1 + tx*18, 1 + ty*18).
 * Both canvases must have sizes matching 16×cols/rows (source)
 * and 18×cols/rows (target).
 * @param {HTMLCanvasElement} target
 * @param {HTMLCanvasElement} origin
 * @param {number} cols
 * @param {number} rows
 */
function _Copy_Atlas_With_Margin(target, origin, cols, rows) {
    const ctx = target.getContext('2d');
    for (let ty = 0; ty < rows; ty++) {
        for (let tx = 0; tx < cols; tx++) {
            const sx = tx * 16;
            const sy = ty * 16;
            const dx = 1 + tx * 18;
            const dy = 1 + ty * 18;

            ctx.drawImage(origin, sx, sy, 16, 16, dx, dy, 16, 16);
            ctx.drawImage(target, dx, dy, 16, 1, dx - 1, dy - 1, 18, 1);
            ctx.drawImage(target, dx, dy, 1, 16, dx - 1, dy - 1, 1, 18);
            ctx.drawImage(target, dx, dy + 15, 16, 1, dx - 1, dy + 16, 18, 1);
            ctx.drawImage(target, dx + 15, dy, 1, 16, dx + 16, dy - 1, 1, 18);
        }
    }
}

/**
 * Create a THREE.Texture from a canvas.
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<THREE.Texture>}
 */
function _Create_Texture_From_Canvas(canvas) {
    const data_url = canvas.toDataURL();
    return new Promise((resolve, reject) => {
        TEXTURE_LOADER.load(
            data_url,
            resolve,
            undefined,
            (err) => {
                console.log('Loader error', err);
                reject(new Error('Could not load asset'));
            },
        );
    });
}

/**
 * Create a canvas of a given size, optionally adding it to the DOM.
 * @param {number} width
 * @param {number} height
 * @param {boolean} [addCanvasToScreen]
 * @returns {Promise<HTMLCanvasElement>}
 */
function _Create_Canvas(width, height, addCanvasToScreen = false) {
    return new Promise((resolve, reject) => {
        try {
            const canvas = document.createElement('canvas');
            canvas.width  = width;
            canvas.height = height;
            if (addCanvasToScreen) {
                const styles = [
                    'display: block',
                    'position: absolute',
                    'z-index: 100',
                    `width: ${width * 3}px`,
                    'image-rendering: optimizeSpeed',
                    'image-rendering: pixelated',
                ];
                canvas.setAttribute('style', styles.join('; '));
                document.body.appendChild(canvas);
            }
            resolve(canvas);
        } catch (err) {
            console.error(
                `Failed to create canvas of size ${width}x${height}:`,
                err,
            );
            reject(err);
        }
    });
}

/**
 * Load an image, add margins, and convert to a THREE texture.
 * @param {string} sourcePath
 * @param {boolean} [addCanvasToScreen]
 * @returns {Promise<THREE.Texture>}
 */
async function _Process_Image_And_Generate_Texture_From_Path(
    sourcePath, addCanvasToScreen = false,
) {
    const image  = await _Load_Image(sourcePath);
    const canvas = await _Create_Canvas(
        image.width, image.height, addCanvasToScreen,
    );
    _Copy_To_Canvas_With_Margin(canvas, image);
    return _Create_Texture_From_Canvas(canvas);
}

/**
 * Unload all textures.
 */
async function _Unload_Textures() {
    if (!flags.hasLoaded) {
        return;
    }

    texture_lookup = {};
    main_texture   = undefined;
    ao_texture     = undefined;
    flags.hasLoaded = false;
}

/**
 * Load all block textures from WorldHandler block definitions and
 * pack them into an atlas.
 */
async function _Load_Textures() {
    const textures = new Set([FALLBACK_TEXTURE]);

    const defs = Object.values(WorldHandler.blockDefinitions);
    for (const block of defs) {
        const name = String(block.name || block.key).toLowerCase();
        if (!block || !block.id || name === 'air') {
            continue;
        }
        if (!block.textures || !(block.textures instanceof Array)) {
            console.warn(
                `Block ${name} has no textures array`,
                block,
            );
            continue;
        }
        if (!block.textures.length) {
            continue;
        }
        for (const texture of block.textures) {
            if (!texture || typeof texture !== 'string') {
                console.warn(
                    `Block ${name} has invalid texture entry`,
                    texture,
                );
                continue;
            }
            textures.add(texture);
        }
    }

    const promises = [];
    let tx = 0;
    let ty = 0;

    for (const filename of textures) {
        if (texture_lookup[filename]) {
            continue;
        }
        const path
            = `/3D-Redstone-Simulator/frontend/assets/textures/${filename}`;
        const img     = new Image();
        const promise = _Load_Image(path, img);
        promises.push(promise);
        texture_lookup[filename] = { tx, ty, path, image: img };
        tx++;
        if (tx >= ATLAS_COLS) {
            tx = 0;
            ty++;
            if (ty >= ATLAS_ROWS) {
                console.error('Texture buffer overflow');
                break;
            }
        }
    }

    await Promise.all(promises);

    const grid_canvas = _Generate_Canvas_From_Lookup(texture_lookup, {
        width:  16 * ATLAS_COLS,
        height: 16 * ATLAS_ROWS,
    });

    const new_canvas = document.createElement('canvas');
    new_canvas.width  = 18 * ATLAS_COLS;
    new_canvas.height = 18 * ATLAS_ROWS;
    _Copy_Atlas_With_Margin(new_canvas, grid_canvas, ATLAS_COLS, ATLAS_ROWS);

    main_texture = await _Create_Texture_From_Canvas(new_canvas);
    main_texture.wrapS    = THREE.ClampToEdgeWrapping;
    main_texture.wrapT    = THREE.ClampToEdgeWrapping;
    main_texture.magFilter = THREE.NearestFilter;
    main_texture.minFilter = THREE.LinearFilter;

    ao_texture = await _Process_Image_And_Generate_Texture_From_Path(
        '/3D-Redstone-Simulator/frontend/assets/'
        + 'ambient-occlusion.png',
        false,
    );
    ao_texture.wrapS    = THREE.RepeatWrapping;
    ao_texture.wrapT    = THREE.RepeatWrapping;
    ao_texture.magFilter = THREE.NearestFilter;
    ao_texture.minFilter = THREE.LinearFilter;

    flags.hasLoaded    = true;
    flags.resetTextures = true;

    await GraphicsHandler.Create_Block_Material();
    console.log('Textures loaded successfully');
    await Sleep(100);

    if (
        flags.pendingMeshUpdates
        && flags.pendingMeshUpdates.length > 0
    ) {
        console.log(
            'Processing pending mesh updates after texture load...',
        );
        flags.pendingMeshUpdates.forEach(chunk => {
            chunk.scene = GraphicsHandler.scene;
            console.log(
                'Requesting mesh update for chunk '
                + `${chunk.cx},${chunk.cy},${chunk.cz} `
                + 'after texture load',
            );
            chunk.Request_Mesh_Update();
        });
        flags.pendingMeshUpdates = null;
    }
}

// PUBLIC API

/**
 * Initialise texture loading.
 * @returns {Promise<void>}
 */
export async function Load() {
    if (flags.hasLoaded) {
        throw new Error('Textures are already loaded');
    }

    await _Unload_Textures();
    await _Load_Textures();
}

/**
 * Get the main block texture atlas.
 * @returns {THREE.Texture}
 */
export function Get_Main_Texture() {
    if (!flags.hasLoaded) {
        throw new Error('Texture system not loaded');
    }
    return main_texture;
}

/**
 * Get the ambient-occlusion texture.
 * @returns {THREE.Texture}
 */
export function Get_Ao_Texture() {
    if (!flags.hasLoaded) {
        throw new Error('Texture system not loaded');
    }
    return ao_texture;
}

/**
 * Get the texture atlas coordinates for a texture name.
 * @param {string} textureName
 * @returns {{tx: number, ty: number}}
 */
export function Get_Texture_Position_From_Name(textureName) {
    return texture_lookup[textureName]
        || texture_lookup[FALLBACK_TEXTURE];
}

/**
 * Get the Image element for a texture name.
 * @param {string} textureName
 * @returns {HTMLImageElement | null}
 */
export function Get_Texture_Image(textureName) {
    const entry = texture_lookup[textureName];
    if (entry) {
        return entry.image;
    }
    const fallback = texture_lookup[FALLBACK_TEXTURE];
    if (fallback) {
        return fallback.image;
    }
    return null;
}

/**
 * Get the first non-placeholder texture for a block definition.
 * @param {any} blockDef
 * @returns {string | null}
 */
export function Get_First_Texture_For_Block(blockDef) {
    if (!blockDef) {
        return null;
    }
    const textures = blockDef.textures;
    if (textures instanceof Array && textures.length > 0) {
        const first = textures.find(
            t => t && typeof t === 'string' && t !== FALLBACK_TEXTURE,
        );
        if (first) {
            return first;
        }
        return textures[0];
    }
    if (blockDef.data && blockDef.data.texture) {
        const t = blockDef.data.texture;
        if (typeof t === 'string') {
            return t;
        }
        if (t instanceof Array && t.length > 0) {
            return t[0];
        }
    }
    return FALLBACK_TEXTURE;
}

/**
 * Render a block thumbnail to a canvas.
 * @param {any}    blockDef
 * @param {number} [size]
 * @returns {HTMLCanvasElement | null}
 */
export function Get_Block_Thumbnail(blockDef, size = 32) {
    const texture_name = Get_First_Texture_For_Block(blockDef);
    if (!texture_name) {
        return null;
    }
    const img = Get_Texture_Image(texture_name);
    if (!img) {
        return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width  = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, size, size);
    return canvas;
}

// For debug
window['TextureHandler'] = {
    Load,
    Get_Main_Texture,
    Get_Ao_Texture,
    Get_Texture_Position_From_Name,
};
