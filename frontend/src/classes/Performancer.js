/*
 * Performancer
 *
 * A lightweight substitute for mrdoob's Stats.js library.
 */

// CLASS DEFINITIONS

export default class Performancer {
    /**
     * @param {boolean} compact
     * @param {number}  zIndex
     */
    constructor(compact = true, zIndex = 10) {
        const wrapper = document.createElement('div');
        const span    = document.createElement('span');
        const canvas  = document.createElement('canvas');

        const alignment = 'left:0px; top:0px';
        wrapper.setAttribute(
            'style',
            `cursor:pointer;${alignment};`
            + `${zIndex ? 'z-index: ' + zIndex + ';' : ''}`
            + 'position:absolute; margin:0px; padding:0px;'
            + ' background-color:#020;',
        );

        canvas.width  = 75;
        canvas.height = 32;
        canvas.setAttribute(
            'style',
            `display:${compact ? 'inline' : 'none'};`
            + `width: ${canvas.width}px; height: ${canvas.height}px;`
            + ' background-color:#003300;'
            + ' margin: 1px 4px 0 4px; padding: 0;',
        );

        span.setAttribute(
            'style',
            'color: #00FF00; height:11px; text-align:center;'
            + ` display:block; width: ${canvas.width}px;`
            + ' font-size: 11px; font-family: Verdana, Arial;'
            + ' padding: 0; margin: 0px 4px 3px 4px;',
        );
        span.innerText = 'STARTING';

        wrapper.appendChild(span);
        wrapper.appendChild(canvas);

        this.compactDisplay = !compact;
        wrapper.onclick = () => {
            canvas.style.display = this.compactDisplay ? 'none' : '';
            this.compactDisplay  = !this.compactDisplay;
        };
        wrapper.onclick(null);

        this.wrapper    = wrapper;
        this.ctx        = canvas.getContext('2d');
        this.span       = span;
        this.index      = 0;
        this.domElement = wrapper;
    }

    /**
     * Clear the graph.
     */
    Reset() {
        this.ctx.clearRect(0, 0, 75, 32);
        this.index = 0;
    }

    /**
     * Push a delta value onto the graph.
     * @param {number} delta
     */
    Update(delta) {
        this.lastDelta = delta;
        const ctx  = this.ctx;
        const span = this.span;

        if (this.index < 75) {
            this.index++;
        } else {
            this.index = 0;
        }
        if (this.index % 5 === 0) {
            span.innerText = `${delta | 0} MS`;
        }
        if (!this.compactDisplay) {
            return;
        }
        let d = Math.min(delta / 8, 32) | 0;
        if (d < 8) {
            ctx.fillStyle = '#00DB00';
        } else if (d < 16) {
            ctx.fillStyle = '#DBDB00';
        } else if (d < 32) {
            ctx.fillStyle = '#DB0000';
        } else {
            ctx.fillStyle = '#000000';
            d = 32;
        }
        ctx.clearRect(this.index, 0, 3, 32);
        ctx.fillRect(this.index, 31 - d, 1, d + 1);
    }

    /**
     * Attach the Performancer DOM element to a parent node.
     * @param {any} object
     */
    Attach(object) {
        if (this.wrapper.parentNode) {
            this.wrapper.parentNode.removeChild(this.wrapper);
        }
        if (object && object.appendChild) {
            object.appendChild(this.wrapper);
        } else {
            console.warn('Unable to append Performancer');
        }
    }
}
