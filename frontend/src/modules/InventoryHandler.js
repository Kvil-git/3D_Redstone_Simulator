/*
 * InventoryHandler
 *
 * Manages the hotbar, inventory screen, and block selection.
 * The hotbar shows 9 block slots at the bottom of the screen.
 * The inventory screen shows all available blocks in a grid.
 */

// IMPORTS
import * as TextureHandler from './TextureHandler.js';
import * as WorldHandler from '../world/WorldHandler.js';
import { Set_Global } from '../utils/g.js';

// CONSTANTS
const HOTBAR_SLOT_COUNT      = 9;
const HOTBAR_THUMBNAIL_SIZE  = 32;
const INVENTORY_THUMBNAIL_SIZE = 48;

const DEFAULT_HOTBAR_SLOTS = [
    1,  // Stone
    2,  // Copper Ore
    11, // Dirt
    4,  // Granite
    6,  // Oak Log
    5,  // Grass Block
    22, // Iron Ore
    8,  // Oak Leaves
    16, // Gravel
];

// MODULE-LEVEL VARIABLES
const hotbar_slots     = [...DEFAULT_HOTBAR_SLOTS];
let selected_index   = 0;

/** @type {boolean} */
let inventory_opened = false;

/** @type {HTMLDivElement[]} */
const slot_elements    = [];

/** @type {HTMLDivElement | null} */
let hotbar_element   = null;

/** @type {HTMLDivElement | null} */
let inventory_screen = null;

/** @type {boolean} */
let has_loaded       = false;

export const flags = {
    dirty: false,
};

// PRIVATE FUNCTIONS

/**
 * Get the first non-placeholder texture name for a block definition.
 * @param {any} blockDef
 * @returns {string | null}
 */
function Get_Texture_Name_For_Block(blockDef) {
    if (!blockDef) {
        return null;
    }

    const candidates = [];

    function collect_textures(source, depth) {
        if (!source || depth > 2) {
            return;
        }
        for (const key of ['texture', 'textures', 'textureList']) {
            if (Object.prototype.hasOwnProperty.call(source, key)) {
                const val = source[key];
                if (typeof val === 'string') {
                    candidates.push(val);
                } else if (val instanceof Array) {
                    for (const item of val) {
                        if (typeof item === 'string') {
                            candidates.push(item);
                        }
                    }
                }
            }
        }
        collect_textures(source.data, depth + 1);
    }

    collect_textures(blockDef, 0);

    const found = candidates.find(t => t && t !== 'unknown.png');
    if (found) {
        return found;
    }
    if (candidates.length > 0) {
        return candidates[0];
    }
    return 'unknown.png';
}

/**
 * Create a canvas thumbnail from a block definition.
 * @param {any} blockDef
 * @param {number} size
 * @returns {HTMLCanvasElement | null}
 */
function Create_Block_Thumbnail(blockDef, size) {
    const texture_name = Get_Texture_Name_For_Block(blockDef);
    if (!texture_name) {
        return null;
    }
    const img = TextureHandler.Get_Texture_Image(texture_name);
    if (!img) {
        return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width  = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, size, size);
    }
    return canvas;
}

/**
 * Get the block name from a block definition.
 * @param {any} blockDef
 * @returns {string}
 */
function Get_Block_Name(blockDef) {
    if (!blockDef) {
        return 'Unknown';
    }
    if (blockDef.name && typeof blockDef.name === 'string') {
        return blockDef.name;
    }
    if (blockDef.key && typeof blockDef.key === 'string') {
        return blockDef.key.replace(/_/g, ' ');
    }
    if (blockDef.data && blockDef.data.name) {
        return blockDef.data.name;
    }
    return `#${blockDef.id}`;
}

/**
 * Capitalise the first letter of each word.
 * @param {string} str
 * @returns {string}
 */
function Capitalise_Words(str) {
    return str.replace(/\b\w/g, char => char.toUpperCase());
}

/**
 * Render all hotbar slot thumbnails.
 */
function Render_Hotbar() {
    if (!has_loaded || !hotbar_element) {
        return;
    }
    const defs = WorldHandler.blockDefinitions;
    for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
        const slot      = slot_elements[i];
        const block_id  = hotbar_slots[i];
        const block_def = defs[block_id];
        if (!slot) {
            continue;
        }
        let canvas = slot.querySelector('canvas');
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.width  = HOTBAR_THUMBNAIL_SIZE;
            canvas.height = HOTBAR_THUMBNAIL_SIZE;
            canvas.style.cssText = [
                'image-rendering: pixelated',
                'image-rendering: crisp-edges',
                'width: 100%',
                'height: 100%',
            ].join('; ');
            slot.appendChild(canvas);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.clearRect(0, 0, HOTBAR_THUMBNAIL_SIZE, HOTBAR_THUMBNAIL_SIZE);
            if (block_def) {
                const thumbnail = Create_Block_Thumbnail(
                    block_def,
                    HOTBAR_THUMBNAIL_SIZE,
                );
                if (thumbnail) {
                    ctx.drawImage(thumbnail, 0, 0);
                }
            }
        }
        slot.classList.toggle('selected', i === selected_index);
    }
}

/**
 * Build the hotbar DOM and attach it to the document body.
 * @returns {HTMLDivElement}
 */
function Build_Hotbar_DOM() {
    const bar = document.createElement('div');
    bar.className = 'hotbar';
    for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
        const slot = document.createElement('div');
        slot.className = 'hotbar-slot';
        slot.dataset.index = String(i);
        slot.addEventListener('click', () => {
            Select_Hotbar_Slot(i);
        });
        bar.appendChild(slot);
        slot_elements.push(slot);
    }
    return bar;
}

/**
 * Build the inventory screen DOM.
 * @returns {HTMLDivElement}
 */
function Build_Inventory_DOM() {
    const screen = document.createElement('div');
    screen.className = 'inventory-screen';
    screen.style.display = 'none';

    const header = document.createElement('div');
    header.className = 'inventory-header';
    header.textContent = 'Inventory';
    screen.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'inventory-grid';

    const defs     = WorldHandler.blockDefinitions;
    const sorted   = Object.values(defs).sort(
        (a, b) => (a.id || 0) - (b.id || 0),
    );

    for (const block_def of sorted) {
        if (!block_def || !block_def.id || block_def.id === 0) {
            continue;
        }
        const cell = document.createElement('div');
        cell.className = 'inventory-cell';
        cell.dataset.id = String(block_def.id);

        const thumbnail = Create_Block_Thumbnail(
            block_def,
            INVENTORY_THUMBNAIL_SIZE,
        );
        if (thumbnail) {
            cell.appendChild(thumbnail);
        }

        const name_text = Capitalise_Words(Get_Block_Name(block_def));
        const label = document.createElement('span');
        label.className = 'inventory-cell-label';
        label.textContent = name_text;
        cell.appendChild(label);

        cell.addEventListener('click', () => {
            Set_Hotbar_Slot_Block(Number(block_def.id));
            Close_Inventory();
        });

        grid.appendChild(cell);
    }

    screen.appendChild(grid);
    return screen;
}

/**
 * Update the inventory grid (re-render all cells).
 */
function Rebuild_Inventory_Grid() {
    if (!inventory_screen) {
        return;
    }
    const old_grid = inventory_screen.querySelector('.inventory-grid');
    if (old_grid) {
        old_grid.remove();
    }

    const grid = document.createElement('div');
    grid.className = 'inventory-grid';

    const defs   = WorldHandler.blockDefinitions;
    const sorted = Object.values(defs).sort(
        (a, b) => (a.id || 0) - (b.id || 0),
    );

    for (const block_def of sorted) {
        if (!block_def || !block_def.id || block_def.id === 0) {
            continue;
        }
        const cell = document.createElement('div');
        cell.className = 'inventory-cell';
        cell.dataset.id = String(block_def.id);

        const thumbnail = Create_Block_Thumbnail(
            block_def,
            INVENTORY_THUMBNAIL_SIZE,
        );
        if (thumbnail) {
            cell.appendChild(thumbnail);
        }

        const name_text = Capitalise_Words(Get_Block_Name(block_def));
        const label = document.createElement('span');
        label.className = 'inventory-cell-label';
        label.textContent = name_text;
        cell.appendChild(label);

        cell.addEventListener('click', () => {
            Set_Hotbar_Slot_Block(Number(block_def.id));
            Close_Inventory();
        });

        grid.appendChild(cell);
    }

    inventory_screen.appendChild(grid);
}

// PUBLIC API (Exports)

/**
 * Get the block ID of the currently selected hotbar slot.
 * @returns {number}
 */
export function Get_Selected_Block_Id() {
    return hotbar_slots[selected_index];
}

/**
 * Select a hotbar slot by index.
 * @param {number} index - 0-based slot index (0-8)
 */
export function Select_Hotbar_Slot(index) {
    if (index < 0 || index >= HOTBAR_SLOT_COUNT) {
        return;
    }
    selected_index = index;
    flags.dirty    = true;
    Render_Hotbar();
}

/**
 * Cycle the selected hotbar slot by a delta (+1 or -1).
 * @param {number} direction
 */
export function Cycle_Hotbar(direction) {
    const new_index = selected_index + direction;
    if (new_index < 0) {
        Select_Hotbar_Slot(HOTBAR_SLOT_COUNT - 1);
    } else if (new_index >= HOTBAR_SLOT_COUNT) {
        Select_Hotbar_Slot(0);
    } else {
        Select_Hotbar_Slot(new_index);
    }
}

/**
 * Open the inventory screen.
 */
export function Open_Inventory() {
    if (!has_loaded || !inventory_screen) {
        return;
    }
    if (inventory_opened) {
        return;
    }
    inventory_opened = true;
    inventory_screen.style.display = '';
    Rebuild_Inventory_Grid();
    try {
        document.exitPointerLock();
    } catch (_err) {
        // ignore
    }
}

/**
 * Close the inventory screen.
 */
export function Close_Inventory() {
    if (!inventory_screen) {
        return;
    }
    inventory_opened = false;
    inventory_screen.style.display = 'none';
}

/**
 * Toggle the inventory screen open/closed.
 */
export function Toggle_Inventory() {
    if (inventory_opened) {
        Close_Inventory();
    } else {
        Open_Inventory();
    }
}

/**
 * Check if the inventory is currently open.
 * @returns {boolean}
 */
export function Is_Inventory_Open() {
    return inventory_opened;
}

/**
 * Set the block ID for the currently selected hotbar slot.
 * @param {number} block_id
 */
export function Set_Hotbar_Slot_Block(block_id) {
    const defs = WorldHandler.blockDefinitions;
    if (!defs[block_id]) {
        return;
    }
    hotbar_slots[selected_index] = block_id;
    flags.dirty = true;
    Render_Hotbar();
}

/**
 * Initialise the inventory system: create DOM elements for
 * the hotbar and inventory screen.
 */
export function load() {
    if (has_loaded) {
        return;
    }

    hotbar_element = Build_Hotbar_DOM();
    document.body.appendChild(hotbar_element);

    inventory_screen = Build_Inventory_DOM();
    document.body.appendChild(inventory_screen);

    has_loaded = true;
    Render_Hotbar();

    Set_Global('InventoryHandler', {
        Get_Selected_Block_Id,
        Select_Hotbar_Slot,
        Cycle_Hotbar,
        Toggle_Inventory,
        Is_Inventory_Open,
        Set_Hotbar_Slot_Block,
    });
}
