// IMPORTS
import initialization from './initialization.js';
import { flags } from './modules/Multiplayer/MultiplayerHandler.js';
import { Send_Event } from './modules/Multiplayer/SocketHandler.js';

// CONSTANTS
const VISIBILITY_TIMEOUT = 30_000;

// MODULE-LEVEL VARIABLES
let visibilityTimer;

// PRIVATE FUNCTIONS

// PUBLIC API

window.addEventListener('keydown', (event) => {
    if (event.code !== 'F3') {
        return;
    }
    event.preventDefault();
});

document.addEventListener('visibilitychange', () => {
    try {
        if (!Send_Event || !flags.connected) {
            return;
        }
        const hidden = Boolean(document?.hidden);
        if (hidden) {
            if (visibilityTimer) {
                clearTimeout(visibilityTimer);
            }
            visibilityTimer = setTimeout(() => {
                visibilityTimer = null;
                Send_Event({type: 'status', hidden}).catch(() => {});
            }, VISIBILITY_TIMEOUT);
        } else {
            if (visibilityTimer) {
                clearTimeout(visibilityTimer);
                visibilityTimer = null;
                return;
            }
            Send_Event({type: 'status', hidden}).catch(() => {});
        }
    } catch (err) {
        console.error('Error in visibility change event:', err);
    }
});

initialization().then(null, console.error);
