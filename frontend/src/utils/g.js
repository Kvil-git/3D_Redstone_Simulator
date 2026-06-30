/*
 * Global exposure utility
 *
 * Assigns a value to a named property on the global window object.
 */

/**
 * Set a value on the global window object.
 * @param {string} name - The property name.
 * @param {*} value - The value to assign.
 * @returns {*} The assigned value.
 */
export function Set_Global(name, value) {
    return (window[name] = value);
}
