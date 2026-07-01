// IMPORTS
import { displayFatalError } from './displayFatalError.js';
import * as TextureHandler from './modules/TextureHandler.js';
import * as GraphicsHandler from './modules/GraphicsHandler.js';
import * as WorldHandler from './world/WorldHandler.js';
import * as GameLoopHandler from './modules/GameLoopHandler.js';
import * as ForegroundHandler from './modules/ForegroundHandler.js';
import * as InputHandler from './modules/InputHandler.js';
import * as EntityHandler from './modules/EntityHandler.js';
import * as MultiplayerHandler from './modules/Multiplayer/MultiplayerHandler.js';
import * as InventoryHandler from './modules/InventoryHandler.js';

// CONSTANTS

// MODULE-LEVEL VARIABLES

export const flags = {
    finished: false,
};

// PRIVATE FUNCTIONS

/**
 * @param {string} str
 */
function _Set_Loading_Text(str) {
    console.log('Initializing step:', str);
    const textElement = document.querySelector('.text');
    if (!(textElement instanceof HTMLElement)) {
        console.warn('Could not find loading text to display loading text');
        return;
    }
    textElement.innerText = str;
}

function _Pause_Game() {
    GameLoopHandler.Stop();
    ForegroundHandler.Show_Paused_Game();
}

async function _Init_Multiplayer_Eventually() {
    try {
        const veredict = await MultiplayerHandler.Load();
        if (!veredict) {
            console.log('MultiplayerHandler returned false');
        }
    } catch (err) {
        console.log('MultiplayerHandler failed');
        console.error(err);
    }

    if (MultiplayerHandler.flags.active) {
        return;
    }
    const check_interval = setInterval(() => {
        if (TextureHandler.flags.loaded) {
            clearInterval(check_interval);
            _Init_Multiplayer_Eventually();
        }
    }, 1000);
}

// PUBLIC API

/**
 * @returns {Promise<void>}
 */
async function Initialization() {
    try {
        _Set_Loading_Text('Creating WebGL Context');
        const canvas = document.createElement('canvas');
        if (!canvas) {
            throw new Error('Canvas not present on page');
        }

        const gl = canvas.getContext('webgl');
        if (gl === null) {
            throw new Error('WebGL Context could not be created');
        }

        _Set_Loading_Text('Initializing the Graphics Engine');
        const { scene, camera } = await GraphicsHandler.Load(canvas, gl);

        _Set_Loading_Text('Initializing the World');
        await WorldHandler.Load();

        _Init_Multiplayer_Eventually();

        _Set_Loading_Text('Loading Textures');
        await TextureHandler.Load();

        _Set_Loading_Text('Initializing the Main Loop');
        let last_save_pos = 0;
        GameLoopHandler.Load(
            (frame) => {
                InputHandler.Update(frame);
                if (MultiplayerHandler.flags.active) {
                    MultiplayerHandler.Update(frame);
                } else if (InputHandler.flags.dirty && Math.abs(last_save_pos - frame) > 100) {
                    last_save_pos = frame;
                    console.log('Updating player position (local)');
                    InputHandler.flags.dirty = false;
                    const x = InputHandler.yawObject.position.x;
                    const y = InputHandler.yawObject.position.y;
                    const z = InputHandler.yawObject.position.z;
                    const yaw = InputHandler.yawObject.rotation.y;
                    const pitch = InputHandler.pitchObject.rotation.x;
                    localStorage.setItem('last-player-pose', [x, y, z, yaw, pitch, 0].join(','));
                    sessionStorage.setItem('last-player-pose', [x, y, z, yaw, pitch, 0].join(','));
                }
                EntityHandler.Update(frame);
            },
            GraphicsHandler.Draw,
            (ms) => {
                console.log(`Running behind ${ms.toFixed(0)}ms`);
            },
        );

        _Set_Loading_Text('Initializing the Controls');
        await InputHandler.Load(canvas, scene, camera);

        _Set_Loading_Text('Initializing the GUI');
        await ForegroundHandler.Load();

        _Set_Loading_Text('Initializing the Inventory');
        await InventoryHandler.load();

        await new Promise((r) => setTimeout(r, 250));

        ForegroundHandler.Start();
        GameLoopHandler.Start();

        console.log('Initialization complete');
        flags.finished = true;
    } catch (err) {
        console.error(err);
        displayFatalError(err);
    }
}

export default Initialization;
