/*
 * KeySetting
 *
 * A setting that stores a key code string.
 */

import AbstractSetting from './AbstractSetting.js';

// CLASS DEFINITIONS

export default class KeySetting extends AbstractSetting {
    /**
     * @param {string} value
     */
    constructor(value) {
        super(value);
    }
}
