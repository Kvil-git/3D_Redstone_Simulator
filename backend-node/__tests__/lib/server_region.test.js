import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';
import fs from 'fs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sregion-test-'));

beforeAll(() => {
    fs.mkdirSync(path.join(tempDir, 'backend-data', 'region'), { recursive: true });
});

afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
});

jest.unstable_mockModule('../../utils/get_project_folder_path.js', () => ({
    Get_Project_Folder_Path: jest.fn((...parts) => {
        if (parts.length > 0) {return path.join(tempDir, ...parts);}
        return tempDir;
    }),
}));

let mod;
let Server_Region;

beforeAll(async () => {
    mod = await import('../../lib/server_region.js');
    Server_Region = mod.Server_Region;
});

beforeEach(() => {
    // Clear the module-level server_region_record between tests
    Object.keys(mod.server_region_record).forEach(k => delete mod.server_region_record[k]);
    // Clear connected_player_entities
    Object.keys(mod.connected_player_entities).forEach(k => delete mod.connected_player_entities[k]);
});

describe('getIdFromRegionCoords', () => {
    it('should return formatted region id', () => {
        expect(Server_Region.getIdFromRegionCoords(0, 0, 0)).toBe('r0x0x0');
        expect(Server_Region.getIdFromRegionCoords(1, -2, 3)).toBe('r1x-2x3');
    });
});

describe('getIdFromAbsolute', () => {
    it('should compute region id from absolute coordinates', () => {
        const id = Server_Region.getIdFromAbsolute(0, 0, 0);
        expect(id).toBe('r0x0x0');
    });

    it('should convert absolute to region coordinates', () => {
        const id = Server_Region.getIdFromAbsolute(100, 200, 300);
        // Math.floor(100/64)=1, Math.floor(200/64)=3, Math.floor(300/64)=4
        expect(id).toBe('r1x3x4');
    });

    it('should accept array input', () => {
        const id = Server_Region.getIdFromAbsolute([64, 128, 192]);
        // Math.floor(64/64)=1, Math.floor(128/64)=2, Math.floor(192/64)=3
        expect(id).toBe('r1x2x3');
    });

    it('should accept object with pose', () => {
        const id = Server_Region.getIdFromAbsolute({ pose: [64, 128, 192] });
        expect(id).toBe('r1x2x3');
    });
});

describe('constructor', () => {
    it('should create a region with correct properties', () => {
        const r = new Server_Region(0, 0, 0);
        expect(r.id).toBe('r0x0x0');
        expect(r.rx).toBe(0);
        expect(r.ry).toBe(0);
        expect(r.rz).toBe(0);
        expect(r.eventCount).toBe(0);
    });

    it('should register in server_region_record', () => {
        const r = new Server_Region(1, 2, 3);
        expect(mod.server_region_record[r.id]).toBe(r);
    });
});

describe('Server_Region.get', () => {
    it('should create and cache regions', () => {
        const r1 = Server_Region.get(0, 0, 0);
        const r2 = Server_Region.get(0, 0, 0);
        expect(r1).toBe(r2);
    });
});

describe('Server_Region.from', () => {
    it('should return same instance when passed a Server_Region', () => {
        const r = Server_Region.get(1, 1, 1);
        expect(Server_Region.from(r)).toBe(r);
    });

    it('should parse string id "r0x0x0"', () => {
        const r = Server_Region.from('r0x0x0');
        expect(r.rx).toBe(0);
        expect(r.ry).toBe(0);
        expect(r.rz).toBe(0);
    });

    it('should parse numeric coordinates', () => {
        const r = Server_Region.from(2, 3, 4);
        expect(r.rx).toBe(2);
        expect(r.ry).toBe(3);
        expect(r.rz).toBe(4);
    });

    it('should throw for invalid arguments', () => {
        expect(() => Server_Region.from()).toThrow('Invalid arguments');
        expect(() => Server_Region.from('bad')).toThrow('Invalid arguments');
    });
});

describe('Server_Region.fromAbsolute', () => {
    it('should convert absolute coordinates to region coords', () => {
        const r = Server_Region.fromAbsolute(128, 64, 192);
        expect(r.rx).toBe(2);
        expect(r.ry).toBe(1);
        expect(r.rz).toBe(3);
    });

    it('should handle negative coordinates', () => {
        const r = Server_Region.fromAbsolute(-1, -1, -1);
        expect(r.rx).toBe(-1);
        expect(r.ry).toBe(-1);
        expect(r.rz).toBe(-1);
    });
});

describe('distance', () => {
    it('should return 0 for same region', () => {
        const r = Server_Region.get(0, 0, 0);
        expect(r.distance(r)).toBe(0);
    });

    it('should compute distance between two regions', () => {
        const r1 = Server_Region.get(0, 0, 0);
        const r2 = Server_Region.get(3, 4, 0);
        const dist = r1.distance(r2);
        expect(dist).toBe(5); // sqrt(3^2 + 4^2 + 0^2) = 5
    });

    it('should accept Server_Chunk argument via chunk coords', async () => {
        const { Server_Chunk } = await import('../../lib/server_chunk.js');
        const r = Server_Region.get(0, 0, 0);
        // chunk at (0,0,0) → chunk coords * 16 / 64 = (0, 0, 0)
        const chunk = Server_Chunk.get(0, 0, 0);
        expect(r.distance(chunk)).toBe(0);
    });

    it('should accept pose array from chunk (fractional)', async () => {
        const { Server_Chunk } = await import('../../lib/server_chunk.js');
        const r = Server_Region.get(0, 0, 0);
        // chunk at (16, 16, 16) → chunk coords * 16 / 64 = (4, 4, 4)
        const chunk = Server_Chunk.get(16, 16, 16);
        const dist = r.distance(chunk);
        expect(dist).toBeCloseTo(Math.sqrt(4**2 + 4**2 + 4**2), 5);
    });
});

describe('addConnectedPlayer / removeConnectedPlayer', () => {
    it('should add and remove a connected player', () => {
        const ctx = { player: { id: 'p12345' } };
        Server_Region.addConnectedPlayer(ctx);
        expect(mod.connected_player_entities['p12345']).toBe(ctx);

        const result = Server_Region.removeConnectedPlayer(ctx);
        expect(result).toBe(true);
        expect(mod.connected_player_entities['p12345']).toBeUndefined();
    });

    it('should throw for invalid player object in addConnectedPlayer', () => {
        expect(() => Server_Region.addConnectedPlayer({})).toThrow('Invalid player object');
    });

    it('should return false when player not found in removeConnectedPlayer', () => {
        const ctx = { player: { id: 'p99999' } };
        const result = Server_Region.removeConnectedPlayer(ctx);
        expect(result).toBe(false);
    });
});

describe('getPlayerContext', () => {
    it('should return null for non-connected player (non-strict)', () => {
        const ctx = Server_Region.getPlayerContext('p99999');
        expect(ctx).toBeNull();
    });

    it('should throw for non-connected player in strict mode', () => {
        expect(() => Server_Region.getPlayerContext('p99999', true)).toThrow('not connected');
    });

    it('should return context for connected player', () => {
        const ctx = { player: { id: 'p12345' } };
        Server_Region.addConnectedPlayer(ctx);
        expect(Server_Region.getPlayerContext('p12345')).toBe(ctx);
    });
});

describe('getSurroundingRegions', () => {
    it('should return regions surrounding a pose', () => {
        // At origin, all 27 surrounding regions
        const regions = Server_Region.getSurroundingRegions([0, 0, 0], 64, false);
        // 27 possible regions = 3x3x3 surrounding cube + center
        expect(regions.length).toBeLessThanOrEqual(27);
        expect(regions.length).toBeGreaterThanOrEqual(1);
        expect(regions[0] instanceof Server_Region).toBe(true);
    });

    it('should throw for invalid pose', () => {
        expect(() => Server_Region.getSurroundingRegions(null)).toThrow('Invalid pose');
        expect(() => Server_Region.getSurroundingRegions([1, 2])).toThrow('Invalid pose');
    });

    it('should throw for invalid offset', () => {
        expect(() => Server_Region.getSurroundingRegions([0, 0, 0], 0)).toThrow('Invalid offset');
        expect(() => Server_Region.getSurroundingRegions([0, 0, 0], -1)).toThrow('Invalid offset');
    });
});
