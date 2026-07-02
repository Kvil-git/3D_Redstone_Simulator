/*
 * StringSetting
 *
 * A setting that stores a string value.
 */

import AbstractSetting from './AbstractSetting.js';

// CLASS DEFINITIONS

export default class StringSetting extends AbstractSetting {
    /**
     * @param {string} value
     */
    constructor(value) {
        super(value);
    }
}
