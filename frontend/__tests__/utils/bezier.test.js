import { describe, it, expect } from '@jest/globals';
import {
    Linear_Interpolate,
    Inverse_Lerp,
    Clamped_Lerp,
    Lerp_To_Vector3,
    Second_Degree_Bezier,
} from '../../src/utils/bezier.js';

describe('Linear_Interpolate', () => {
    it('should return i when t is 0', () => {
        expect(Linear_Interpolate(10, 20, 0)).toBe(10);
    });

    it('should return j when t is 1', () => {
        expect(Linear_Interpolate(10, 20, 1)).toBe(20);
    });

    it('should return the midpoint when t is 0.5', () => {
        expect(Linear_Interpolate(10, 20, 0.5)).toBe(15);
    });

    it('should handle negative values', () => {
        expect(Linear_Interpolate(-10, 10, 0.5)).toBe(0);
    });

    it('should handle t outside [0, 1]', () => {
        expect(Linear_Interpolate(10, 20, 2)).toBe(30);
        expect(Linear_Interpolate(10, 20, -1)).toBe(0);
    });

    it('should throw for NaN parameters', () => {
        expect(() => Linear_Interpolate(NaN, 20, 0.5)).toThrow();
        expect(() => Linear_Interpolate(10, NaN, 0.5)).toThrow();
        expect(() => Linear_Interpolate(10, 20, NaN)).toThrow();
    });

    it('should throw for Infinity parameters', () => {
        expect(() => Linear_Interpolate(Infinity, 20, 0.5)).toThrow();
    });

    it('should throw for undefined parameters', () => {
        expect(() => Linear_Interpolate(undefined, 20, 0.5)).toThrow();
    });
});

describe('Inverse_Lerp', () => {
    it('should return 0 when value equals i', () => {
        expect(Inverse_Lerp(10, 20, 10)).toBe(0);
    });

    it('should return 1 when value equals j', () => {
        expect(Inverse_Lerp(10, 20, 20)).toBe(1);
    });

    it('should return 0.5 for the midpoint', () => {
        expect(Inverse_Lerp(10, 20, 15)).toBe(0.5);
    });

    it('should work for negative ranges', () => {
        expect(Inverse_Lerp(-20, -10, -15)).toBe(0.5);
    });

    it('should return 0 when i equals j', () => {
        expect(Inverse_Lerp(10, 10, 50)).toBe(0);
    });

    it('should handle value outside the range', () => {
        expect(Inverse_Lerp(10, 20, 30)).toBe(2);
        expect(Inverse_Lerp(10, 20, 0)).toBe(-1);
    });

    it('should throw for NaN parameters', () => {
        expect(() => Inverse_Lerp(NaN, 20, 15)).toThrow();
        expect(() => Inverse_Lerp(10, NaN, 15)).toThrow();
        expect(() => Inverse_Lerp(10, 20, NaN)).toThrow();
    });

    it('should throw for Infinity parameters', () => {
        expect(() => Inverse_Lerp(Infinity, 20, 15)).toThrow();
    });
});

describe('Clamped_Lerp', () => {
    it('should return i when t < 0', () => {
        expect(Clamped_Lerp(10, 20, -1)).toBe(10);
    });

    it('should return j when t > 1', () => {
        expect(Clamped_Lerp(10, 20, 2)).toBe(20);
    });

    it('should lerp normally for t between 0 and 1', () => {
        expect(Clamped_Lerp(10, 20, 0.5)).toBe(15);
    });

    it('should return i when t is 0', () => {
        expect(Clamped_Lerp(10, 20, 0)).toBe(10);
    });

    it('should return j when t is 1', () => {
        expect(Clamped_Lerp(10, 20, 1)).toBe(20);
    });

    it('should handle negative i and j', () => {
        expect(Clamped_Lerp(-20, -10, 0.5)).toBe(-15);
    });
});

describe('Lerp_To_Vector3', () => {
    it('should return interpolated vector object when no output provided', () => {
        const result = Lerp_To_Vector3([0, 0, 0], [10, 20, 30], 0.5);
        expect(result).toEqual({ x: 5, y: 10, z: 15 });
    });

    it('should write to output when provided with .set()', () => {
        const output = { set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
        const result = Lerp_To_Vector3([0, 0, 0], [10, 20, 30], 0.5, output);
        expect(result).toBeUndefined();
        expect(output.x).toBe(5);
        expect(output.y).toBe(10);
        expect(output.z).toBe(15);
    });

    it('should handle t = 0', () => {
        const result = Lerp_To_Vector3([1, 2, 3], [10, 20, 30], 0);
        expect(result).toEqual({ x: 1, y: 2, z: 3 });
    });

    it('should handle t = 1', () => {
        const result = Lerp_To_Vector3([1, 2, 3], [10, 20, 30], 1);
        expect(result).toEqual({ x: 10, y: 20, z: 30 });
    });

    it('should throw for non-array vectors', () => {
        expect(() => Lerp_To_Vector3('invalid', [0, 0, 0], 0.5)).toThrow();
        expect(() => Lerp_To_Vector3([0, 0, 0], 'invalid', 0.5)).toThrow();
    });

    it('should throw for NaN t', () => {
        expect(() => Lerp_To_Vector3([0, 0, 0], [1, 1, 1], NaN)).toThrow();
    });

    it('should throw for arrays with wrong length', () => {
        expect(() => Lerp_To_Vector3([0, 0], [1, 1, 1], 0.5)).toThrow();
        expect(() => Lerp_To_Vector3([0, 0, 0], [1, 1], 0.5)).toThrow();
    });
});

describe('Second_Degree_Bezier', () => {
    it('should compute bezier interpolation for collinear points', () => {
        const result = Second_Degree_Bezier(0, 5, 10, 0, 5, 10, 5, 0.5);
        expect(result).toBe(5);
    });

    it('should compute bezier interpolation for a curve', () => {
        const result = Second_Degree_Bezier(0, 5, 10, 0, 10, 0, 2.5, 0.5);
        expect(result).toBe(10);
    });

    it('should return the first y when t = 0 and x aligns', () => {
        const result = Second_Degree_Bezier(0, 5, 10, 0, 10, 20, 0, 0);
        expect(result).toBe(0);
    });

    it('should return the third y when t = 1 and x aligns with x2', () => {
        const result = Second_Degree_Bezier(0, 5, 10, 0, 10, 20, 10, 1);
        expect(result).toBe(20);
    });
});
