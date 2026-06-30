import { describe, it, expect } from '@jest/globals';
import { Normalize_Pose } from '../../utils/normalize_pose.js';

describe('Normalize_Pose', () => {
    it('should return a 6-element array', () => {
        const result = Normalize_Pose({ pose: [1, 2, 3] });
        expect(result).toHaveLength(6);
    });

    it('should pad 3-element pose array with trailing zeros', () => {
        const result = Normalize_Pose({ pose: [10, 20, 30] });
        expect(result).toEqual([10, 20, 30, 0, 0, 0]);
    });

    it('should pad 5-element pose array with single trailing zero', () => {
        const result = Normalize_Pose({ pose: [10, 20, 30, 40, 50] });
        expect(result).toEqual([10, 20, 30, 40, 50, 0]);
    });

    it('should pass through 6-element pose array unchanged', () => {
        const result = Normalize_Pose({ pose: [1, 2, 3, 4, 5, 6] });
        expect(result).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('should extract pose from an object with pose property', () => {
        const result = Normalize_Pose({ pose: [1, 2, 3, 4, 5, 6] });
        expect(result).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('should extract position from an object with position array', () => {
        const result = Normalize_Pose({ position: [7, 8, 9] });
        expect(result).toEqual([7, 8, 9, 0, 0, 0]);
    });

    it('should include yaw/pitch/roll from object along with pose', () => {
        const result = Normalize_Pose({ pose: [1, 2, 3], yaw: 45, pitch: 30, roll: 90 });
        expect(result).toEqual([1, 2, 3, 45, 30, 90]);
    });

    it('should include rotation from object.rotation with yaw/pitch/roll', () => {
        const result = Normalize_Pose({
            pose: [1, 2, 3],
            rotation: { yaw: 10, pitch: 20, roll: 30 },
        });
        expect(result).toEqual([1, 2, 3, 10, 20, 30]);
    });

    it('should include rotation from object.rotation with x/y/z for 3-element pose', () => {
        const result = Normalize_Pose({
            pose: [1, 2, 3],
            rotation: { x: 11, y: 22, z: 33 },
        });
        expect(result).toEqual([1, 2, 3, 11, 22, 33]);
    });

    it('should fall back to zeros on empty object', () => {
        const result = Normalize_Pose({});
        expect(result).toEqual([0, 0, 0, 0, 0, 0]);
    });

    it('should throw on null', () => {
        expect(() => Normalize_Pose(null)).toThrow('Invalid pose argument');
    });

    it('should throw on undefined', () => {
        expect(() => Normalize_Pose(undefined)).toThrow('Invalid pose argument');
    });

    it('should throw on NaN values in pose', () => {
        expect(() => Normalize_Pose({ pose: [NaN, 2, 3] })).toThrow('Invalid pose values');
    });

    it('should parse a string with x separators', () => {
        const result = Normalize_Pose('1x2x3');
        expect(result).toEqual(['1', '2', '3', 0, 0, 0]);
    });
});
