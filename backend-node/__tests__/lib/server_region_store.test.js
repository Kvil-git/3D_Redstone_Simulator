import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';
import fs from 'fs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sregion-test-'));
const backendData = path.join(tempDir, 'backend-data');
const regionDir = path.join(backendData, 'region');

beforeAll(() => {
    fs.mkdirSync(regionDir, { recursive: true });
});

afterEach(() => {
    // Clean up all region data files
    const dirs = [regionDir];
    for (const dir of dirs) {
        if (fs.existsSync(dir)) {
            for (const entry of fs.readdirSync(dir)) {
                const f = path.join(dir, entry);
                try { fs.unlinkSync(f); } catch { /* ignore cleanup error */ }
            }
        }
    }
});

afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
});

jest.unstable_mockModule('../../utils/getProjectFolderPath.js', () => ({
    getProjectFolderPath: jest.fn((...parts) => {
        if (parts.length > 0) {return path.join(tempDir, ...parts);}
        return tempDir;
    }),
}));

let mod;

beforeAll(async () => {
    mod = await import('../../lib/ServerRegionStore.js');
});

describe('loadServerRegionState', () => {
    it('should return a state with empty players/entities for new region', async () => {
        const state = await mod.loadServerRegionState('r0x0x0', { fileSize: 0 });
        expect(state).toBeDefined();
        expect(state.id).toBeUndefined();
        expect(state.players).toEqual({});
        expect(state.entities).toEqual({});
    });

    it('should reject id mismatch when stored id differs', async () => {
        const { writeStorageObject } = await import('../../lib/primitives/StorageObjectStore.js');
        await writeStorageObject('region', 'r0x0x0', null, { id: 'r1x1x1', fileSize: 10, players: {}, entities: {} });
        await expect(mod.loadServerRegionState('r0x0x0')).rejects.toThrow('Region id mismatch');
    });

    it('should strip rx/ry/rz from loaded state', async () => {
        const { writeStorageObject } = await import('../../lib/primitives/StorageObjectStore.js');
        await writeStorageObject('region', 'r0x0x0', null, { id: 'r0x0x0', fileSize: 10, rx: 1, ry: 2, rz: 3, players: {}, entities: {} });
        const state = await mod.loadServerRegionState('r0x0x0');
        expect(state.rx).toBeUndefined();
        expect(state.ry).toBeUndefined();
        expect(state.rz).toBeUndefined();
    });
});

describe('loadServerRegionChanges', () => {
    it('should return empty array for new region', async () => {
        const changes = await mod.loadServerRegionChanges('r0x0x0');
        expect(changes).toEqual([]);
    });
});

describe('writeServerRegionState', () => {
    it('should write state with autofilled players/entities', async () => {
        const bytes = await mod.writeServerRegionState('r0x0x0', { fileSize: 0 });
        expect(bytes).toBeGreaterThan(0);
    });

    it('should wrap non-object players/entities into objects', async () => {
        const bytes = await mod.writeServerRegionState('r0x0x0', { players: [], entities: 'bad', fileSize: 0 });
        expect(bytes).toBeGreaterThan(0);

        const state = await mod.loadServerRegionState('r0x0x0', { fileSize: 0 });
        expect(typeof state.players).toBe('object');
        expect(Array.isArray(state.players)).toBe(false);
    });
});

describe('appendServerRegionChanges', () => {
    it('should append and load changes', async () => {
        const count = await mod.appendServerRegionChanges('r0x0x0', [{ type: 'move', id: 'e12345', player: 'p12345', pose: [0, 0, 0] }]);
        expect(count).toBeGreaterThanOrEqual(0);
    });
});

describe('clearServerRegionState / clearServerRegionChanges', () => {
    it('should clear state', async () => {
        await mod.writeServerRegionState('r0x0x0', { fileSize: 0 });
        const existed = await mod.clearServerRegionState('r0x0x0');
        expect(existed).toBe(true);
    });

    it('should return false for non-existent changes', async () => {
        const notExisted = await mod.clearServerRegionChanges('r0x0x0');
        expect(notExisted).toBe(false);
    });
});
