import { describe, it, expect } from '@jest/globals';

describe('Jest setup smoke test', () => {
    it('should pass a basic assertion', () => {
        expect(1 + 1).toBe(2);
    });

    it('should handle async', async () => {
        const result = await Promise.resolve(42);
        expect(result).toBe(42);
    });
});
