// IMPORTS

// CONSTANTS

const WAILA_STYLES = [
    'display: grid',
    'position: fixed',
    'top: 0',
    'left: 50%',
    'transform: translateX(-50%)',
    'border: 2px solid #240E4C',
    'border-radius: 2px',
    'background: #181316',
    'z-index: 1000',
];

// PRIVATE FUNCTIONS

// PUBLIC API

/**
 * Display a WAILA overlay with the given text.
 * @param {string} text - The text to display.
 * @returns {void}
 */
export function Show_Waila(text) {
    if (!text) {
        return;
    }

    const waila_div = document.createElement('div');
    waila_div.setAttribute('style', WAILA_STYLES.join('; '));
    waila_div.textContent = text;
    document.body.appendChild(waila_div);
}
