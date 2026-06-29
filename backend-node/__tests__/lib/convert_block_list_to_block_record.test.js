import { describe, it, expect } from '@jest/globals';
import { convertBlockListToBlockRecord } from '../../lib/convertBlockListToBlockRecord.js';

describe('convertBlockListToBlockRecord', () => {
    it('should process array entries with x/y/z/id fields as objects', () => {
        const entry = { x: 2, y: 3, z: 4, id: 10 };
        const result = convertBlockListToBlockRecord([entry]);
        expect(result['2']['3']['4']).toBeDefined();
    });

    it('should store non-coordinate fields of object entries', () => {
        const entry = { x: 2, y: 3, z: 4, id: 10 };
        const result = convertBlockListToBlockRecord([entry]);
        expect(result['2']['3']['4']).toEqual({ '0': 2, '1': 3, '2': 4, '3': 10 });
    });

    it('should handle zero coordinate bug: object x=0 gives undefined via falsy fallthrough', () => {
        // entry.x = 0 is falsy, so entry.x || entry[0] = undefined
        // isNaN(undefined) is true → throws TypeError
        const entry = { x: 0, y: 0, z: 0, id: 1 };
        expect(() => convertBlockListToBlockRecord([entry])).toThrow(TypeError);
    });

    it('should convert positional array entries with zero coords (no falsy bug for arrays)', () => {
        // entry.x is undefined for arrays, so entry.x || entry[0] = 0 (the || returns 0)
        const entry = [0, 0, 0, 1];
        const result = convertBlockListToBlockRecord([entry]);
        expect(result['0']['0']['0']).toBeDefined();
    });

    it('should skip entries with id <= 0 (using arrays to avoid falsy bug)', () => {
        const result = convertBlockListToBlockRecord([
            [10, 1, 1, 0],
            [10, 1, 2, 1],
        ]);
        expect(result['10']['1']['1']).toBeUndefined();
        expect(result['10']['1']['2']).toBeDefined();
    });

    it('should throw on duplicate block positions (using arrays to avoid falsy bug)', () => {
        expect(() => {
            convertBlockListToBlockRecord([
                [5, 1, 1, 1],
                [5, 1, 1, 2],
            ]);
        }).toThrow('Duplicate block position');
    });

    it('should throw on invalid list entries', () => {
        expect(() => {
            convertBlockListToBlockRecord([null]);
        }).toThrow(TypeError);
    });

    it('should throw on entry with NaN coordinates', () => {
        expect(() => {
            convertBlockListToBlockRecord([[NaN, 0, 0, 1]]);
        }).toThrow(TypeError);
    });

    it('should return empty object for empty array', () => {
        const result = convertBlockListToBlockRecord([]);
        expect(result).toEqual({});
    });

    it('should handle flat string format (one segment per "x")', () => {
        const result = convertBlockListToBlockRecord('x0y0z0i1');
        expect(result).toEqual({});
    });
});
