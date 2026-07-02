/*
 * Interpolation utilities
 *
 * Linear interpolation, inverse lerp, clamped lerp, and second-degree bezier.
 */

// PRIVATE FUNCTIONS

/**
 * Validate that all given values are finite numbers.
 * @param {...*} values
 * @returns {boolean}
 */
function Are_All_Valid(...values) {
    return values.every(
        v => typeof v === 'number' && !isNaN(v) && v !== Infinity,
    );
}

// PUBLIC API

/**
 * Linear interpolation between i and j at parameter t.
 * @param {number} i - Start value.
 * @param {number} j - End value.
 * @param {number} t - Interpolation parameter (0 = i, 1 = j).
 * @returns {number} Interpolated value.
 */
export function Linear_Interpolate(i, j, t) {
    if (!Are_All_Valid(i, j, t)) {
        throw new Error(`Invalid parameters: ${JSON.stringify([i, j, t])}`);
    }
    return i + (j - i) * t;
}

/**
 * Inverse linear interpolation: find t such that Lerp(i, j, t) === k.
 * @param {number} i - Start value.
 * @param {number} j - End value.
 * @param {number} k - Value to inverse-lerp.
 * @returns {number} Interpolation parameter t.
 */
export function Inverse_Lerp(i, j, k) {
    if (!Are_All_Valid(i, j, k)) {
        throw new Error(`Invalid parameters: ${JSON.stringify({ i, j, k })}`);
    }
    if (j === i) {
        return 0;
    }
    return (k - i) / (j - i);
}

/**
 * Clamped linear interpolation (t is clamped to [0, 1]).
 * @param {number} i - Start value.
 * @param {number} j - End value.
 * @param {number} t - Interpolation parameter.
 * @returns {number} Interpolated value.
 */
export function Clamped_Lerp(i, j, t) {
    if (t < 0) {
        return i;
    }
    if (t > 1) {
        return j;
    }
    return Linear_Interpolate(i, j, t);
}

/**
 * Interpolate two 3-element vectors and write to an optional output.
 * @param {[number, number, number]} vec1 - First vector.
 * @param {[number, number, number]} vec2 - Second vector.
 * @param {number} t - Interpolation parameter.
 * @param {object} [output] - Optional object with .set(x, y, z).
 * @returns {{x: number, y: number, z: number}|void} Interpolated vector.
 */
export function Lerp_To_Vector3(vec1, vec2, t, output) {
    if (
        !Array.isArray(vec1) || !Array.isArray(vec2)
        || vec1.length !== 3 || vec2.length !== 3
        || typeof t !== 'number' || isNaN(t)
    ) {
        throw new Error(
            `Invalid parameters: ${JSON.stringify({ vec1, vec2, t, output })}`,
        );
    }

    const x = Linear_Interpolate(vec1[0], vec2[0], t);
    const y = Linear_Interpolate(vec1[1], vec2[1], t);
    const z = Linear_Interpolate(vec1[2], vec2[2], t);

    if (output && typeof output.set === 'function') {
        output.set(x, y, z);
        return;
    }

    return { x, y, z };
}

/**
 * Second-degree (quadratic) bezier interpolation.
 * @param {number} x0 - First x-coordinate.
 * @param {number} x1 - Second x-coordinate.
 * @param {number} x2 - Third x-coordinate.
 * @param {number} y0 - First y-coordinate.
 * @param {number} y1 - Second y-coordinate.
 * @param {number} y2 - Third y-coordinate.
 * @param {number} x - Interpolation x-coordinate.
 * @param {number} t - Interpolation parameter.
 * @returns {number} Interpolated value.
 */
export function Second_Degree_Bezier(x0, x1, x2, y0, y1, y2, x, t) {
    const ib0 = Inverse_Lerp(x0, x1, x);
    const ib1 = Inverse_Lerp(x1, x2, x);

    const b0 = Linear_Interpolate(y0, y1, ib0);
    const b1 = Linear_Interpolate(y1, y2, ib1);

    return Linear_Interpolate(b0, b1, t);
}
