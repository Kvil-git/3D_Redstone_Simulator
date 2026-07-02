/*
 * EnumSetting
 *
 * A setting that limits its value to a predefined set of options.
 */

import AbstractSetting from './AbstractSetting.js';

// CLASS DEFINITIONS

export default class EnumSetting extends AbstractSetting {
    /**
     * @param {object} config
     * @param {Array}  config.options
     * @param {*}      [config.default]
     */
    constructor(config) {
        if (typeof config !== 'object') {
            throw new Error('Missing config object');
        }
        if (
            typeof config.options !== 'object'
            || !config.options.length
        ) {
            throw new Error('Missing options array at config');
        }
        if (
            typeof config.default !== 'undefined'
            && config.options.indexOf(config.default) === -1
        ) {
            throw new Error(
                'Enum setting starting value must exist on options '
                + `array, got '${config.default}'`,
            );
        }

        const value = (typeof config.default !== 'undefined')
            ? config.default
            : config.options[0];

        super(value, (newValue) => {
            if (!config.options.includes(newValue)) {
                console.warn(
                    `Invalid option for enum setting: ${newValue}`,
                );
                return this.value;
            }
            return newValue;
        });

        this.options = config.options;
    }

    /**
     * Get the index of the current value in the options array.
     * @returns {number}
     */
    Get_Enum_Index() {
        return this.options.indexOf(this.value);
    }
}
