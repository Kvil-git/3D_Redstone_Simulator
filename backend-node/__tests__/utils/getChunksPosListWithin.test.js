import { describe, it, expect, jest } from '@jest/globals';
import { getChunksPosListWithin, getChunksPosListByDistance } from '../../utils/getChunksPosListWithin.js';

describe('getChunksPosListWithin', () => {
    it('should return chunks in sorted order by distance', () => {
        const result = getChunksPosListWithin([0, 0, 0], [2, 0, 0]);
        for (let i = 1; i < result.length; i++) {
            expect(result[i][3]).toBeGreaterThanOrEqual(result[i - 1][3]);
        }
    });

    it('should include all chunks in the specified range', () => {
        const result = getChunksPosListWithin([0, 0, 0], [1, 1, 1]);
        expect(result.length).toBe(8);
    });

    it('should return a single chunk when min equals max', () => {
        const result = getChunksPosListWithin([5, 5, 5], [5, 5, 5]);
        expect(result).toHaveLength(1);
        expect(result[0]).toEqual([5, 5, 5, 0]);
    });

    it('should handle negative coordinates', () => {
        const result = getChunksPosListWithin([-2, -2, -2], [0, 0, 0]);
        expect(result.length).toBe(27);
    });

    it('should accept custom middle point', () => {
        const result = getChunksPosListWithin([0, 0, 0], [10, 0, 0], [10, 0, 0]);
        const last = result[result.length - 1];
        expect(last).toEqual([0, 0, 0, 100]);
    });

    it('should throw when list exceeds 10,000 entries', () => {
        expect(() => getChunksPosListWithin([0, 0, 0], [30, 30, 30])).toThrow('Chunk list too long');
    });
});

describe('getChunksPosListByDistance', () => {
    it('should return filtered chunks within the radius', () => {
        const result = getChunksPosListByDistance([0, 0, 0], 16);
        expect(result.length).toBeGreaterThan(0);
    });

    it('should return at least one chunk when filter yields empty', () => {
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        const result = getChunksPosListByDistance([0, 0, 0], 1);
        expect(result.length).toBeGreaterThanOrEqual(1);
    });
});
