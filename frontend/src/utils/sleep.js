/*
 * Sleep utility
 *
 * Returns a promise that resolves after a given delay.
 */

/**
 * Return a promise that resolves after a specified duration.
 * @param {number} [ms=100] - Milliseconds to wait.
 * @returns {Promise<void>} A promise that resolves after the delay.
 */
export function Sleep(ms = 100) {
    return new Promise((resolve) => setTimeout(resolve, Math.floor(ms)));
}
