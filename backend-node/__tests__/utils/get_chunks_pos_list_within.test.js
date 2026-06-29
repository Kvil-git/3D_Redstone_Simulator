import { describe, it, expect, jest } from '@jest/globals';
import { Get_Chunks_Pos_List_Within, Get_Chunks_Pos_List_By_Distance } from '../../utils/get_chunks_pos_list_within.js';

describe('Get_Chunks_Pos_List_Within', () => {
    it('should return chunks in sorted order by distance', () => {
        const result = Get_Chunks_Pos_List_Within([0, 0, 0], [2, 0, 0]);
        for (let i = 1; i < result.length; i++) {
            expect(result[i][3]).toBeGreaterThanOrEqual(result[i - 1][3]);
        }
    });

    it('should include all chunks in the specified range', () => {
        const result = Get_Chunks_Pos_List_Within([0, 0, 0], [1, 1, 1]);
        expect(result.length).toBe(8);
    });

    it('should return a single chunk when min equals max', () => {
        const result = Get_Chunks_Pos_List_Within([5, 5, 5], [5, 5, 5]);
        expect(result).toHaveLength(1);
        expect(result[0]).toEqual([5, 5, 5, 0]);
    });

    it('should handle negative coordinates', () => {
        const result = Get_Chunks_Pos_List_Within([-2, -2, -2], [0, 0, 0]);
        expect(result.length).toBe(27);
    });

    it('should accept custom middle point', () => {
        const result = Get_Chunks_Pos_List_Within([0, 0, 0], [10, 0, 0], [10, 0, 0]);
        const last = result[result.length - 1];
        expect(last).toEqual([0, 0, 0, 100]);
    });

    it('should throw when list exceeds 10,000 entries', () => {
        expect(() => Get_Chunks_Pos_List_Within([0, 0, 0], [30, 30, 30])).toThrow('Chunk list too long');
    });
});

describe('Get_Chunks_Pos_List_By_Distance', () => {
    it('should return filtered chunks within the radius', () => {
        const result = Get_Chunks_Pos_List_By_Distance([0, 0, 0], 16);
        expect(result.length).toBeGreaterThan(0);
    });

    it('should return at least one chunk when filter yields empty', () => {
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        const result = Get_Chunks_Pos_List_By_Distance([0, 0, 0], 1);
        expect(result.length).toBeGreaterThanOrEqual(1);
    });
});
