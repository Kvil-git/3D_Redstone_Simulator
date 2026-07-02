import { describe, it, expect } from '@jest/globals';
import { Get_Block_Data } from '../../src/data/LegacyBlockData.js';

describe('Get_Block_Data', () => {
    it('should return an object with data, key, and id for ID 1 (Stone)', () => {
        const result = Get_Block_Data(1);
        expect(result).toBeDefined();
        expect(result).toHaveProperty('data');
        expect(result).toHaveProperty('key');
        expect(result).toHaveProperty('id');
        expect(result.id).toBe(1);
        expect(result.key).toBe('STONE');
    });

    it('should return correct structure for ID 5 (Grass Block)', () => {
        const result = Get_Block_Data(5);
        expect(result).toBeDefined();
        expect(result.id).toBe(5);
        expect(result.key).toBe('GRASS_BLOCK');
        expect(result.data.texture).toBeInstanceOf(Array);
        expect(result.data.name).toBe('Grass Block');
        expect(result.data.is_solid).toBe(true);
    });

    it('should accept string-typed block IDs', () => {
        const result = Get_Block_Data('1');
        expect(result).toBeDefined();
        expect(result.id).toBe(1);
    });

    it('should return undefined for nonexistent block IDs', () => {
        expect(Get_Block_Data(9999)).toBeUndefined();
        expect(Get_Block_Data(-1)).toBeUndefined();
        expect(Get_Block_Data('nonexistent')).toBeUndefined();
    });

    it('should return undefined for null or undefined', () => {
        expect(Get_Block_Data(null)).toBeUndefined();
        expect(Get_Block_Data(undefined)).toBeUndefined();
    });
});
