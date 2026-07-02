import { describe, it, expect, jest, beforeAll, beforeEach, afterEach } from '@jest/globals';

jest.unstable_mockModule('../../src/world/WorldHandler.js', () => ({
    Get: jest.fn(),
    Set: jest.fn(),
}));

let Relive_World;

beforeAll(async () => {
    Relive_World = (await import('../../src/modules/DebugHandler.js')).Relive_World;
});

describe('Relive_World', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should log "Relive disabled"', async () => {
        await Relive_World(0, 0, 0);
        expect(console.log).toHaveBeenCalledWith('Relive disabled');
    });

    it('should return undefined', async () => {
        const result = await Relive_World(0, 0, 0);
        expect(result).toBeUndefined();
    });
});
