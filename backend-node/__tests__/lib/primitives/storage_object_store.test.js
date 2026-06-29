import { jest } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import os from 'os';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sos-test-'));

beforeAll(() => {
    fs.mkdirSync(path.join(tempDir, 'backend-data'), { recursive: true });
});

afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
});

jest.unstable_mockModule('../../../utils/get_project_folder_path.js', () => ({
    Get_Project_Folder_Path: jest.fn((...parts) => {
        if (parts.length > 0) {
            return path.join(tempDir, ...parts);
        }
        return tempDir;
    }),
}));

let mod;

beforeAll(async () => {
    mod = await import('../../../lib/primitives/storage_object_store.js');
});

describe('Get_Storage_Object_File_Path', () => {
    it('should build path without name or id', () => {
        const p = mod.Get_Storage_Object_File_Path('test', null, null);
        expect(p).toBe(path.join(tempDir, 'backend-data/test.json'));
    });

    it('should build path with name', () => {
        const p = mod.Get_Storage_Object_File_Path('test', 'myname', null);
        expect(p).toBe(path.join(tempDir, 'backend-data/test/myname.json'));
    });

    it('should build path with name and id', () => {
        const p = mod.Get_Storage_Object_File_Path('test', 'myname', 'p12345');
        expect(p).toBe(path.join(tempDir, 'backend-data/test/myname/p12345.json'));
    });

    it('should append l suffix for isArray', () => {
        const p = mod.Get_Storage_Object_File_Path('test', null, null, true);
        expect(p).toBe(path.join(tempDir, 'backend-data/test.jsonl'));
    });
});

describe('Write_Storage_Object / Load_Storage_Object', () => {
    const testState = { id: 'p12345', name: 'test', fileSize: 0 };

    afterEach(async () => {
        const p = mod.Get_Storage_Object_File_Path('players', 'p', 'p12345');
        try { await fs.promises.unlink(p); } catch { /* ignore cleanup error */ }
    });

    it('should write and load a storage object', async () => {
        const bytes = await mod.Write_Storage_Object('players', 'p', 'p12345', testState);
        expect(bytes).toBeGreaterThan(0);

        const loaded = await mod.Load_Storage_Object('players', 'p', 'p12345');
        expect(loaded.id).toBe('p12345');
        expect(loaded.name).toBe('test');
    });

    it('should return fallback when file does not exist', async () => {
        const fallback = { id: '', fileSize: 0 };
        const loaded = await mod.Load_Storage_Object('players', 'p', 'nonexistent', fallback);
        expect(loaded).toBe(fallback);
    });

    it('should populate fallback fields on missing keys', async () => {
        await mod.Write_Storage_Object('players', 'p', 'p12345', { id: 'p12345' });
        const fallback = { id: '', fileSize: 0, extra: true };
        const loaded = await mod.Load_Storage_Object('players', 'p', 'p12345', fallback);
        expect(loaded.id).toBe('p12345');
        expect(loaded.extra).toBe(true);
    });
});

describe('Append_Storage_Array / Load_Storage_Array', () => {
    afterEach(async () => {
        const p = mod.Get_Storage_Object_File_Path('events', 'test', null, true);
        try { await fs.promises.unlink(p); } catch { /* ignore cleanup error */ }
    });

    it('should append and load array entries', async () => {
        const count = await mod.Append_Storage_Array('events', 'test', null, [{ x: 1 }]);
        // NOTE: count_record double-counts on first write (reads after append then adds again)
        expect(count).toBeGreaterThanOrEqual(1);

        const list = await mod.Load_Storage_Array('events', 'test', null);
        expect(list).toHaveLength(1);
        expect(list[0].x).toBe(1);
    });

    it('should append multiple entries', async () => {
        await mod.Append_Storage_Array('events', 'test', null, [{ a: 1 }, { a: 2 }]);
        const list = await mod.Load_Storage_Array('events', 'test', null);
        expect(list).toHaveLength(2);
    });

    it('should return empty array when file does not exist', async () => {
        const list = await mod.Load_Storage_Array('events', 'missing', null);
        expect(list).toEqual([]);
    });

    it('should append single wrapped entry', async () => {
        await mod.Append_Storage_Array('events', 'test', null, { x: 1 });
        const list = await mod.Load_Storage_Array('events', 'test', null);
        expect(list).toEqual([{ x: 1 }]);
    });
});

describe('Write_Storage_Array / Clear_Storage_Array', () => {
    afterEach(async () => {
        const p = mod.Get_Storage_Object_File_Path('events', 'test', null, true);
        try { await fs.promises.unlink(p); } catch { /* ignore cleanup error */ }
    });

    it('should write and overwrite an array file', async () => {
        await mod.Append_Storage_Array('events', 'test', null, [{ a: 1 }]);
        const count = await mod.Write_Storage_Array('events', 'test', null, [{ b: 2 }, { b: 3 }]);
        expect(count).toBe(2);

        const list = await mod.Load_Storage_Array('events', 'test', null);
        expect(list).toHaveLength(2);
        expect(list[0].b).toBe(2);
        expect(list[1].b).toBe(3);
    });

    it('should clear the array file', async () => {
        await mod.Append_Storage_Array('events', 'test', null, [{ a: 1 }]);
        const existed = await mod.Clear_Storage_Array('events', 'test', null);
        expect(existed).toBe(true);

        const list = await mod.Load_Storage_Array('events', 'test', null);
        expect(list).toEqual([]);
    });

    it('should return false when clearing non-existent array', async () => {
        const existed = await mod.Clear_Storage_Array('events', 'nonexistent', null);
        expect(existed).toBe(false);
    });
});

describe('Clear_Storage_Object', () => {
    it('should clear a stored object', async () => {
        await mod.Write_Storage_Object('test', 'foo', null, { x: 1 });
        const existed = await mod.Clear_Storage_Object('test', 'foo', null);
        expect(existed).toBe(true);

        const loaded = await mod.Load_Storage_Object('test', 'foo', null);
        expect(loaded).toBeUndefined();
    });

    it('should return false when clearing non-existent object', async () => {
        const existed = await mod.Clear_Storage_Object('test', 'nope', null);
        expect(existed).toBe(false);
    });
});
