/*
 * BooleanSetting
 *
 * A setting that stores a boolean value.
 */

import AbstractSetting from './AbstractSetting.js';

// CLASS DEFINITIONS

export default class BooleanSetting extends AbstractSetting {
    /**
     * @param {any} value
     */
    constructor(value) {
        super(!!value, v => !!v);
    }
}
