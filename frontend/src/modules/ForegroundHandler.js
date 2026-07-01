// IMPORTS
import * as CommandHandler from './CommandHandler.js';
import * as InventoryHandler from './InventoryHandler.js';

// CONSTANTS

// MODULE-LEVEL VARIABLES
export const flags = {
    chatOpened: false,
};

// PUBLIC API

/**
 * Hide the loading screen and show the game UI.
 */
export function Start() {
    // @ts-ignore
    document.querySelector('.loading-screen').style.display = 'none';
    // @ts-ignore
    document.querySelector('.foreground-game').style.display = '';
    // @ts-ignore
    document.querySelector('.background-game-canvas').style.display = '';
}

/**
 * Restore chat open state from localStorage on load.
 */
export async function Load() {
    if (localStorage.getItem('chat-opened') === 'true') {
        Open_Chat();
    }
}

/**
 * Dynamically inject a @font-face rule for the given font file.
 * @param {string} fileName - The font file name (e.g. 'Mojang-Regular.ttf').
 */
export function Ensure_Font_Loaded(fileName = '') {
    const base_name = fileName.substring(0, fileName.lastIndexOf('.'));
    const font_id = `${base_name.toLowerCase()}-font`;
    if (!document.getElementById(font_id)) {
        const font_style = document.createElement('style');
        font_style.id = font_id;
        font_style.textContent = `
            @font-face {
                font-family: '${base_name}';
                src: url('/3D-Redstone-Simulator/frontend/assets/${fileName}') format('truetype');
            }
        `;
        document.head.appendChild(font_style);
    }
}

/**
 * Send a chat message via the command handler.
 * @param {HTMLTextAreaElement} t - The chat input element.
 * @param {string} message - The message text to send.
 */
export function Send_Chat_Message(t, message) {
    const w = document.querySelector('.chat-wrapper');
    if (!w) {
        console.warn('Chat window not found, cannot send message');
        return;
    }
    if (!message) {
        return;
    }
    t.value = '';
    window.localStorage.setItem('chat-draft', '');
    const text = (window.localStorage.getItem('chat-history') || '')
        .split('\n')
        .filter(a => a.trim())
        .map(a => ({
            date: a.substring(0, a.indexOf('Z') + 1),
            text: a.substring(a.indexOf('Z') + 2),
        }))
        .filter((a, i, arr) => a.text && arr[i + 1] !== a)
        .slice(-50)
        .concat([{
            date: (new Date()).toISOString(),
            text: message,
        }])
        .map(a => `${a.date} ${a.text}`)
        .join('\n');
    window.localStorage.setItem('chat-history', text);
    CommandHandler.Send(message);
}

/**
 * Close the chat window.
 */
export function Close_Chat() {
    localStorage.setItem('chat-opened', 'true');
    const w = document.querySelector('.chat-wrapper');
    if (w) {
        w.remove();
    }
    if (flags.chatOpened !== false) {
        flags.chatOpened = false;
    }
}

/**
 * Open the chat window.
 */
export function Open_Chat() {
    if (InventoryHandler.Is_Inventory_Open()) {
        InventoryHandler.Close_Inventory();
    }

    Ensure_Font_Loaded('Mojang-Regular.ttf');
    Ensure_Font_Loaded('Mojang-Mono.ttf');

    if (flags.chatOpened !== true) {
        flags.chatOpened = true;
    }

    localStorage.setItem('chat-opened', 'true');

    /** @type {any} */
    let w = document.querySelector('.chat-wrapper');
    let c;
    let t;
    if (w) {
        c = w.querySelector('.chat-container');
        t = w.querySelector('.chat-input');
        if (t instanceof HTMLDivElement) {
            w.style.display = 'block';
        }
    } else {
        w = document.createElement('div');
        w.classList.add('chat-wrapper');
        w.setAttribute('style', [
            'display: block',
            'position: fixed',
            'z-index: 100',
            'left: 0',
            'bottom: 0',
            'width: 100vw',
            'padding: 0.7vw',
            'box-sizing: border-box',
            'overflow: hidden',
            'max-width: 100vw;',
        ].join('; '));

        c = document.createElement('div');
        c.classList.add('chat-container');
        c.setAttribute('style', [
            'display: flex',
            'align-items: center',
            'padding: 0.1vw',
            'background-color: rgba(0, 0, 0, 0.6);',
        ].join('; '));

        t = document.createElement('textarea');
        t.classList.add('chat-input');
        t.setAttribute('name', 'prompt');
        t.setAttribute('rows', '1');
        t.rows = 1;
        t.setAttribute('style', [
            'display: block',
            'resize: none',
            'width: 100%',
            'padding: 0.6rem 0.9rem',
            'background: none',
            'border: none',
            'caret-color: white',
            'color: white',
            'outline: none',
            'font-family: Mojang-Mono, monospace',
            'font-size: 1.5rem',
            'image-rendering: pixelated',
            'image-rendering: crisp-edges',
            'overflow: hidden',
            'letter-spacing: 1px',
        ].join('; '));
        t.value = window.localStorage.getItem('chat-draft') || '';
        let tmr = null;

        let last_text = '';
        function _Handle_Changed_Text() {
            tmr && clearTimeout(tmr);
            tmr = null;
            const text = t.value || t.textContent;
            if (text === last_text) {
                return;
            }
            last_text = text;
            console.log('Chat input changed text:', text);
            window.localStorage.setItem('chat-draft', text);
        }
        t.addEventListener('keyup', (e) => {
            tmr && clearTimeout(tmr);
            tmr = setTimeout(_Handle_Changed_Text, 50);

            if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
                const history = (window.localStorage.getItem('chat-history') || '')
                    .split('\n')
                    .filter(a => a.trim())
                    .map(a => ({
                        date: a.substring(0, a.indexOf('Z') + 1),
                        text: a.substring(a.indexOf('Z') + 2),
                    }))
                    .filter((a, i, arr) => a.text && arr[i + 1] !== a)
                    .slice(-50);
                if (history.length === 0) {
                    return;
                }
                let currentIndex = history.findIndex(a => a.text === (t.value || t.textContent));
                if (currentIndex === -1) {
                    currentIndex = history.length;
                }
                if (e.code === 'ArrowUp') {
                    currentIndex--;
                    if (currentIndex < 0) {
                        currentIndex = 0;
                    }
                } else if (e.code === 'ArrowDown') {
                    currentIndex++;
                    if (currentIndex >= history.length) {
                        currentIndex = history.length;
                        t.value = '';
                        window.localStorage.setItem('chat-draft', '');
                        return;
                    }
                }
                const entry = history[currentIndex];
                if (entry) {
                    t.value = entry.text;
                    window.localStorage.setItem('chat-draft', entry.text);
                    t.selectionStart = t.selectionEnd = t.value.length;
                }
            }
        });
        t.addEventListener('keydown', (e) => {
            const isEnter = e['key'] === 'Enter' || e['key'] === 'Return' || e['code'] === 'Enter' || e['code'] === 'Return';
            if (!t) {
                console.warn('Chat input not found');
                return;
            }
            const text = t.value || t.textContent;
            if (isEnter && e['ctrlKey']) {
                console.log('Inserting new line');
                const start = t.selectionStart;
                const end = t.selectionEnd;
                const newText = text.substring(0, start) + '\n' + text.substring(end);
                if (t.value !== undefined) {
                    t.value = newText;
                } else {
                    t.textContent = newText;
                }
                t.selectionStart = t.selectionEnd = start + 1;
                e.preventDefault();
                return;
            }
            if (isEnter && !e['shiftKey'] && !e['ctrlKey']) {
                e.preventDefault();
                console.log('Sending chat message:', text);
                _Handle_Changed_Text();
                Send_Chat_Message(t, text);
            }
        });
        t.addEventListener('change', (e) => {
            console.log('Chat input changed:', e);
            _Handle_Changed_Text();
        });
        w.appendChild(c);
        c.appendChild(t);
        document.body.appendChild(w);
    }
    if (t instanceof HTMLTextAreaElement) {
        t.focus();
    }
}

/**
 * Show the paused game overlay. (Not yet implemented.)
 */
export function Show_Paused_Game() {
}
