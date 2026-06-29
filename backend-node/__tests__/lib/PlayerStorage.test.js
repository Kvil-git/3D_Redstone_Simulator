import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';
import fs from 'fs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'player-test-'));
const backendData = path.join(tempDir, 'backend-data');

beforeAll(() => {
    fs.mkdirSync(path.join(backendData, 'players', '1'), { recursive: true });
    fs.mkdirSync(path.join(backendData, 'players', '2'), { recursive: true });
});

afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
});

function cleanPlayersDir() {
    const dir = path.join(backendData, 'players');
    if (fs.existsSync(dir)) {
        for (const entry of fs.readdirSync(dir)) {
            const full = path.join(dir, entry);
            try {
                const stat = fs.statSync(full);
                if (stat.isFile()) {fs.unlinkSync(full);}
                else if (stat.isDirectory()) {fs.rmSync(full, { recursive: true, force: true });}
            } catch { /* ignore cleanup error */ }
        }
    }
}

jest.unstable_mockModule('../../utils/getProjectFolderPath.js', () => ({
    getProjectFolderPath: jest.fn((...parts) => {
        if (parts.length > 0) {return path.join(tempDir, ...parts);}
        return tempDir;
    }),
}));

let mod;

beforeAll(async () => {
    mod = await import('../../lib/PlayerStorage.js');
});

beforeEach(() => {
    cleanPlayersDir();
    fs.mkdirSync(path.join(backendData, 'players', '1'), { recursive: true });
    fs.mkdirSync(path.join(backendData, 'players', '2'), { recursive: true });
});

describe('getNewPlayerSpawnPose', () => {
    it('should return an array of 6 numbers', () => {
        const pose = mod.getNewPlayerSpawnPose({ name: 'test' });
        expect(pose).toHaveLength(6);
        expect(pose[1]).toBe(2);
        expect(pose.every(v => typeof v === 'number')).toBe(true);
    });
});

describe('getPlayerContextPose', () => {
    it('should find pose from payload first', () => {
        const ctx = { pose: [3, 4, 5, 0, 0, 0], player: { name: 'test' } };
        const pose = mod.getPlayerContextPose({ pose: [1, 2, 3] }, ctx);
        expect(pose[0]).toBe(1);
    });

    it('should fallback to ctx.pose when payload lacks pose', () => {
        const ctx = { pose: [3, 4, 5, 0, 0, 0], player: { name: 'test' } };
        const pose = mod.getPlayerContextPose({}, ctx);
        expect(pose[0]).toBe(3);
    });

    it('should pad pose to 6 elements', () => {
        const ctx = { pose: [1, 2, 3], player: { name: 'test' } };
        const pose = mod.getPlayerContextPose({}, ctx);
        expect(pose).toHaveLength(6);
        expect(pose[3]).toBe(0);
    });

    it('should generate spawn pose when no pose available', () => {
        const ctx = { player: { name: 'test' } };
        const pose = mod.getPlayerContextPose({}, ctx);
        expect(pose).toHaveLength(6);
        expect(pose[1]).toBe(2);
    });
});

describe('getPlayerIdList', () => {
    it('should return empty list when no players exist', async () => {
        const list = await mod.getPlayerIdList(true);
        expect(list).toEqual([]);
    });

    it('should return list with prepopulated IDs', async () => {
        const { appendStorageArray } = await import('../../lib/primitives/StorageObjectStore.js');
        await appendStorageArray('players', 'created', null, ['p11111']);
        const list = await mod.getPlayerIdList(true);
        expect(list).toEqual(['p11111']);
    });
});

describe('createPlayer and loadPlayer', () => {
    it('should create and then load a player', async () => {
        await mod.getPlayerIdList(true);

        const created = await mod.createPlayer({ id: 'p11111', name: 'Test' });
        expect(created.id).toBe('p11111');

        const loaded = await mod.loadPlayer('p11111');
        expect(loaded).toBeDefined();
        expect(loaded.id).toBe('p11111');
        expect(loaded.name).toBe('Test');
    });

    it('should reject duplicate creation', async () => {
        await mod.getPlayerIdList(true);
        await mod.createPlayer({ id: 'p11111', name: 'First' });
        await expect(mod.createPlayer({ id: 'p11111', name: 'Dup' })).rejects.toThrow('Player already exists');
    });

    it('should auto-prefix p to id on create', async () => {
        await mod.getPlayerIdList(true);
        const result = await mod.createPlayer({ id: '22222', name: 'Auto' });
        expect(result.id).toBe('p22222');
    });

    it('should return null for non-existent player', async () => {
        await mod.getPlayerIdList(true);
        const player = await mod.loadPlayer('p99999');
        expect(player).toBeNull();
    });
});

describe('savePlayer', () => {
    it('should save an existing player', async () => {
        await mod.getPlayerIdList(true);
        await mod.createPlayer({ id: 'p11111', name: 'Before' });

        const result = await mod.savePlayer({ id: 'p11111', name: 'After' });
        expect(result.name).toBe('After');
    });

    it('should reject save for non-existent player', async () => {
        await mod.getPlayerIdList(true);
        await expect(mod.savePlayer({ id: 'p99999' })).rejects.toThrow('Player does not exist yet');
    });
});
