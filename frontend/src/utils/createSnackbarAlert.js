/*
 * Snackbar alert
 *
 * Creates a dismissible notification banner at the bottom-left of the screen.
 */

import { Set_Global } from './g.js';

Set_Global('Create_Snackbar_Alert', Create_Snackbar_Alert);

/**
 * Show a snackbar notification. Returns a function to close or update it.
 * @param {string | string[]} message - The message to display.
 * @param {'info' | 'error' | 'success' | 'warn' | 'warning'} variant - Style.
 * @param {number} [visible_time=6] - Seconds to show before auto-dismiss.
 * @returns {(message?: string | string[]) => void} Close/update function.
 */
export function Create_Snackbar_Alert(message, variant, visible_time = 6) {
    /** @type {HTMLElement} */
    let wrapper = document.querySelector(
        '.standalone-snackbar-alert-wrapper',
    );

    if (!wrapper) {
        wrapper = document.createElement('div');
        wrapper.classList.add('standalone-snackbar-alert-wrapper');
        wrapper.style.position = 'fixed';
        wrapper.style.zIndex   = '1001';
        wrapper.style.bottom   = '24px';
        wrapper.style.left     = '24px';
        wrapper.style.minWidth = '288px';
        document.body.appendChild(wrapper);
    }

    const element = document.createElement('div');
    element.classList.add('standalone-snackbar-alert');
    element.style.boxShadow =
        'rgba(0, 0, 0, 0.2) 0px 3px 5px -1px, '
        + 'rgba(0, 0, 0, 0.14) 0px 6px 10px 0px, '
        + 'rgba(0, 0, 0, 0.12) 0px 1px 18px 0px';
    element.style.display    = 'flex';
    element.style.color      = '#fff';
    element.style.fontFamily = 'Roboto,Helvetica,Arial,sans-serif';
    element.style.borderRadius = '4px';
    element.style.alignItems = 'center';

    const timing       = 300;
    const timing_s     = `${((timing + Math.random() * 100) / 1000).toFixed(1)}s`;
    const timing_css   = `${timing_s} cubic-bezier(0.22, 0.61, 0.36, 1)`;
    element.style.transition = [
        `${timing_css} height`,
        `${timing_css} transform`,
        `${timing_css} opacity`,
        `${timing_css} margin-top`,
    ].join(', ');
    element.style.overflow = 'hidden';

    element.style.height     = '0px';
    element.style.opacity    = '0';
    element.style.transform  = 'translate(-80%, 0%)';
    element.style.marginTop  = '0';

    setTimeout(() => {
        element.style.height    = '40px';
        element.style.opacity   = '1';
        element.style.transform = 'translate(0%, 0%)';
        element.style.marginTop = '8px';
    }, 30);

    // Background colour by variant
    const bg_colours = {
        error:   '#d32f2f',
        info:    '#0288d1',
        warning: '#ed6c02',
        warn:    '#ed6c02',
        success: '#2e7d32',
    };
    element.style.backgroundColor = bg_colours[variant] || bg_colours.info;

    // ---- Left icon ----
    const left_icon = document.createElement('div');
    left_icon.classList.add('standalone-snackbar-alert-variant-icon');
    left_icon.style.display        = 'flex';
    left_icon.style.alignItems     = 'center';
    left_icon.style.justifyContent = 'center';
    left_icon.style.padding        = '6px 8px 8px 6px';
    left_icon.style.marginLeft     = '6px';

    const variant_svg = document.createElementNS(
        'http://www.w3.org/2000/svg', 'svg',
    );
    variant_svg.setAttribute('width',   '22px');
    variant_svg.setAttribute('height',  '22px');
    variant_svg.setAttribute('viewbox', '0 0 24 24');
    variant_svg.style.fill = 'currentColor';

    const variant_path = document.createElementNS(
        'http://www.w3.org/2000/svg', 'path',
    );

    let path_data;

    if (variant === 'success') {
        path_data = [
            'M20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4',
            'C12.76,4 13.5,4.11 14.2, 4.31L15.77,2.74C14.61,2.26 ',
            '13.34,2 12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10',
            '0 0, 0 22,12M7.91,10.08L6.5,11.5L11,16L21,6L19.59,4.58',
            'L11,13.17L7.91,10.08Z',
        ].join('');
    } else if (variant === 'error') {
        path_data = [
            'M11 15h2v2h-2zm0-8h2v6h-2zm.99-5C6.47 2 2 6.48 2 12',
            's4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99',
            '2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58',
            '8-8 8z',
        ].join('');
    } else if (variant === 'warning' || variant === 'warn') {
        path_data = [
            'M12 5.99L19.53 19H4.47L12 5.99M12 2L1 21h22L12 2zm1',
            '14h-2v2h2v-2zm0-6h-2v4h2v-4z',
        ].join('');
    } else {
        if (variant !== 'info') {
            console.log(
                `Unhandled variant: ${JSON.stringify(variant)}`
                + ` (fallback to "info")`,
            );
        }
        path_data = [
            'M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4',
            '12,4C16.41,4 20,7.59 20, 12C20,16.41 16.41,20 12,20M12',
            ',2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12',
            'A10, 10 0 0,0 12,2M11,17H13V11H11V17Z',
        ].join('');
    }

    variant_path.setAttribute('d', path_data);
    variant_path.style.fill = 'currentColor';
    variant_svg.appendChild(variant_path);
    left_icon.appendChild(variant_svg);

    // ---- Text ----
    const text = document.createElement('div');
    text.classList.add('standalone-snackbar-alert-text');
    text.style.padding   = '0 8px';
    text.style.color     = 'inherit';
    text.style.flexGrow  = '1';
    text.textContent =
        message instanceof Array
            ? message.join(' ').trim()
            : message.trim();

    // ---- Close button ----
    const close_svg = document.createElementNS(
        'http://www.w3.org/2000/svg', 'svg',
    );
    close_svg.setAttribute('width',   '22px');
    close_svg.setAttribute('height',  '22px');
    close_svg.setAttribute('viewbox', '0 0 24 24');
    close_svg.style.fill = 'currentColor';

    const close_path = document.createElementNS(
        'http://www.w3.org/2000/svg', 'path',
    );
    close_path.setAttribute(
        'd',
        'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 '
        + '10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 '
        + '19 17.59 13.41 12z',
    );
    close_path.style.fill = 'currentColor';
    close_svg.appendChild(close_path);

    const close_btn = document.createElement('div');
    close_btn.classList.add('standalone-snackbar-alert-close');
    close_btn.appendChild(close_svg);
    close_btn.style.display        = 'flex';
    close_btn.style.alignItems     = 'center';
    close_btn.style.justifyContent = 'center';
    close_btn.style.cursor         = 'pointer';
    close_btn.style.padding        = '5px 7px 7px 5px';
    close_btn.style.borderRadius   = '100px';
    close_btn.style.marginRight    = '6px';

    const Perform_Snack_Close = () => {
        close_btn.removeEventListener('click', Perform_Snack_Close);
        element.style.height    = '0px';
        element.style.opacity   = '0';
        element.style.transform = 'translate(-100%, 0%)';
        element.style.marginTop = '0';
        setTimeout(() => {
            element.remove();
        }, timing);
    };

    close_btn.addEventListener('click', Perform_Snack_Close);
    close_btn.addEventListener('mouseover', () => {
        close_btn.style.backgroundColor = 'rgba(0, 0, 0, 0.2)';
    });
    close_btn.addEventListener('mouseleave', () => {
        close_btn.style.backgroundColor = 'rgba(0, 0, 0, 0)';
    });

    // ---- Assemble ----
    element.appendChild(left_icon);
    element.appendChild(text);
    element.appendChild(close_btn);
    wrapper.appendChild(element);

    let timer = setTimeout(() => {
        Perform_Snack_Close();
    }, visible_time * 1000);

    /**
     * Close or update the snackbar with a new message.
     * @param {string | string[]} [new_message] - New message or empty to close.
     */
    return (new_message) => {
        if (!new_message) {
            Perform_Snack_Close();
            return;
        }
        const msg_text = new_message instanceof Array
            ? new_message.join(' ').trim()
            : new_message.trim();
        text.textContent = msg_text;
        clearTimeout(timer);
        timer = setTimeout(() => {
            Perform_Snack_Close();
        }, visible_time * 1000);
    };
}
