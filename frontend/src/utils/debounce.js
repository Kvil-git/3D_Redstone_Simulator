/*
 * Debounce utility
 *
 * Prevents a callback from executing until a window of inactivity.
 */

/**
 * Return a debounced version of the given function.
 * @param {Function} func - The function to debounce.
 * @param {number} delay - Delay in milliseconds.
 * @returns {Function} Debounced function.
 */
export default function Debounce(func, delay) {
    let in_debounce;

    return function (...args) {
        const context = this;

        if (in_debounce !== undefined) {
            clearTimeout(in_debounce);
        }
        in_debounce = setTimeout(() => func.apply(context, args), delay);
    };
}
