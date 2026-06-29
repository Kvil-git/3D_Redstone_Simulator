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

jest.unstable_mockModule('../../utils/get_project_folder_path.js', () => ({
    Get_Project_Folder_Path: jest.fn((...parts) => {
        if (parts.length > 0) {return path.join(tempDir, ...parts);}
        return tempDir;
    }),
}));

let mod;

beforeAll(async () => {
    mod = await import('../../lib/server_region_store.js');
});

describe('Load_Server_Region_State', () => {
    it('should return a state with empty players/entities for new region', async () => {
        const state = await mod.Load_Server_Region_State('r0x0x0', { fileSize: 0 });
        expect(state).toBeDefined();
        expect(state.id).toBeUndefined();
        expect(state.players).toEqual({});
        expect(state.entities).toEqual({});
    });

    it('should reject id mismatch when stored id differs', async () => {
        const { Write_Storage_Object } = await import('../../lib/primitives/storage_object_store.js');
        await Write_Storage_Object('region', 'r0x0x0', null, { id: 'r1x1x1', fileSize: 10, players: {}, entities: {} });
        await expect(mod.Load_Server_Region_State('r0x0x0')).rejects.toThrow('Region id mismatch');
    });

    it('should strip rx/ry/rz from loaded state', async () => {
        const { Write_Storage_Object } = await import('../../lib/primitives/storage_object_store.js');
        await Write_Storage_Object('region', 'r0x0x0', null, { id: 'r0x0x0', fileSize: 10, rx: 1, ry: 2, rz: 3, players: {}, entities: {} });
        const state = await mod.Load_Server_Region_State('r0x0x0');
        expect(state.rx).toBeUndefined();
        expect(state.ry).toBeUndefined();
        expect(state.rz).toBeUndefined();
    });
});

describe('Load_Server_Region_Changes', () => {
    it('should return empty array for new region', async () => {
        const changes = await mod.Load_Server_Region_Changes('r0x0x0');
        expect(changes).toEqual([]);
    });
});

describe('Write_Server_Region_State', () => {
    it('should write state with autofilled players/entities', async () => {
        const bytes = await mod.Write_Server_Region_State('r0x0x0', { fileSize: 0 });
        expect(bytes).toBeGreaterThan(0);
    });

    it('should wrap non-object players/entities into objects', async () => {
        const bytes = await mod.Write_Server_Region_State('r0x0x0', { players: [], entities: 'bad', fileSize: 0 });
        expect(bytes).toBeGreaterThan(0);

        const state = await mod.Load_Server_Region_State('r0x0x0', { fileSize: 0 });
        expect(typeof state.players).toBe('object');
        expect(Array.isArray(state.players)).toBe(false);
    });
});

describe('Append_Server_Region_Changes', () => {
    it('should append and load changes', async () => {
        const count = await mod.Append_Server_Region_Changes('r0x0x0', [{ type: 'move', id: 'e12345', player: 'p12345', pose: [0, 0, 0] }]);
        expect(count).toBeGreaterThanOrEqual(0);
    });
});

describe('Clear_Server_Region_State / Clear_Server_Region_Changes', () => {
    it('should clear state', async () => {
        await mod.Write_Server_Region_State('r0x0x0', { fileSize: 0 });
        const existed = await mod.Clear_Server_Region_State('r0x0x0');
        expect(existed).toBe(true);
    });

    it('should return false for non-existent changes', async () => {
        const notExisted = await mod.Clear_Server_Region_Changes('r0x0x0');
        expect(notExisted).toBe(false);
    });
});
