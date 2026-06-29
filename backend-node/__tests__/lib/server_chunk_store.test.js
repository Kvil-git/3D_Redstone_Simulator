import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';
import fs from 'fs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'schunk-test-'));
const backendData = path.join(tempDir, 'backend-data');
const chunksDir = path.join(backendData, 'chunks');

beforeAll(() => {
    fs.mkdirSync(chunksDir, { recursive: true });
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
    mod = await import('../../lib/ServerChunkStore.js');
});

describe('loadServerChunkState', () => {
    it('should reject invalid chunk id', async () => {
        await expect(mod.loadServerChunkState('x123')).rejects.toThrow('Invalid chunk id');
    });

    it('should load state with id set', async () => {
        const state = await mod.loadServerChunkState('c0/0x0', { fileSize: 0 });
        expect(state).toBeDefined();
        expect(state.id).toBe('c0/0x0');
    });

    it('should convert blockList to blocks when blockList is an array', async () => {
        const stateToWrite = { blockList: ['x0y0z0i1', 'x1y0z0i2'], fileSize: 0 };
        const { writeStorageObject } = await import('../../lib/primitives/StorageObjectStore.js');
        await writeStorageObject('chunks', 'c0/0x0', null, stateToWrite);

        const loaded = await mod.loadServerChunkState('c0/0x0', { fileSize: 0 });
        expect(loaded.blocks).toBeDefined();
    });

    it('should strip entities and inside properties from legacy data', async () => {
        const { writeStorageObject } = await import('../../lib/primitives/StorageObjectStore.js');
        const p = path.join(chunksDir, 'c0/0x0.json');
        fs.writeFileSync(p, JSON.stringify({ entities: ['e1'], inside: 'test', blocks: { '0': {} }, fileSize: 10 }));
        try {
            const loaded = await mod.loadServerChunkState('c0/0x0');
            expect(loaded.entities).toBeUndefined();
            expect(loaded.inside).toBeUndefined();
        } finally {
            try { fs.unlinkSync(p); } catch { /* ignore cleanup error */ }
        }
    });
});

describe('loadServerChunkChanges', () => {
    it('should reject invalid chunk id', async () => {
        await expect(mod.loadServerChunkChanges('bad')).rejects.toThrow('Invalid chunk id');
    });

    it('should load empty changes for new chunk', async () => {
        const changes = await mod.loadServerChunkChanges('c0/0x0');
        expect(changes).toEqual([]);
    });
});

describe('writeServerChunkState', () => {
    it('should reject invalid chunk id', async () => {
        await expect(mod.writeServerChunkState('bad')).rejects.toThrow('Invalid chunk id');
    });

    it('should write state', async () => {
        const bytes = await mod.writeServerChunkState('c0/0x0', { blocks: {}, fileSize: 0 });
        expect(bytes).toBeGreaterThan(0);
    });
});

describe('appendServerChunkChanges', () => {
    it('should reject invalid chunk id', async () => {
        await expect(mod.appendServerChunkChanges('bad')).rejects.toThrow('Invalid chunk id');
    });

    it('should append changes', async () => {
        const count = await mod.appendServerChunkChanges('c0/0x0', [{ type: 'set', x: 0, y: 0, z: 0, b: 1 }]);
        expect(count).toBeGreaterThanOrEqual(0);
        const changes = await mod.loadServerChunkChanges('c0/0x0');
        expect(changes.length).toBeGreaterThanOrEqual(1);
    });
});

describe('clearServerChunkState / clearServerChunkChanges', () => {
    it('should reject invalid chunk id', async () => {
        await expect(mod.clearServerChunkState('bad')).rejects.toThrow('Invalid chunk id');
        await expect(mod.clearServerChunkChanges('bad')).rejects.toThrow('Invalid chunk id');
    });
});
