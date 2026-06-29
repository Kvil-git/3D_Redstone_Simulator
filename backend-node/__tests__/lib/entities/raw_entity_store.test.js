import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';
import fs from 'fs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'entity-test-'));
const backendData = path.join(tempDir, 'backend-data');

beforeAll(() => {
    fs.mkdirSync(path.join(backendData, 'entities', 'data-000'), { recursive: true });
    fs.mkdirSync(path.join(backendData, 'entities', 'meta-000'), { recursive: true });
});

afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
});

jest.unstable_mockModule('../../../utils/get_project_folder_path.js', () => ({
    Get_Project_Folder_Path: jest.fn((...parts) => {
        if (parts.length > 0) {return path.join(tempDir, ...parts);}
        return tempDir;
    }),
}));

let mod;

beforeAll(async () => {
    mod = await import('../../../lib/entities/raw_entity_store.js');
});

describe('Create_New_Entity_Id', () => {
    it('should generate a unique entity id', async () => {
        const entity = { pose: [0, 2, 0] };
        const id = await mod.Create_New_Entity_Id(entity);
        expect(typeof id).toBe('string');
        expect(id.length).toBeGreaterThanOrEqual(5);
        expect(entity.section).toBeDefined();
    });
});

describe('Append_Raw_Entity_Meta and Load_Raw_Entity_Meta', () => {
    it('should append and load entity metadata', async () => {
        const meta = { id: 'e00000-test', section: '000', created: Date.now(), type: 'test', pose: [0, 0, 0] };
        const count = await mod.Append_Raw_Entity_Meta(meta);
        expect(count).toBeGreaterThanOrEqual(1);

        const loaded = await mod.Load_Raw_Entity_Meta({ section: '000' });
        expect(loaded.entities).toBeGreaterThanOrEqual(1);
        expect(loaded['e00000-test']).toBeDefined();
    });
});

describe('Save_Raw_Entity_Data and Load_Raw_Entity_Data', () => {
    it('should save and load entity data', async () => {
        const entity = {
            id: 'e00000-test',
            section: '000',
            type: 'test',
            pose: [0, 0, 0],
            created: Date.now(),
        };
        await mod.Save_Raw_Entity_Data(entity);
        const result = await mod.Load_Raw_Entity_Data(entity.id);
        expect(result).toBeDefined();
        expect(result.state.id).toBe('e00000-test');
        expect(result.state.pose).toEqual([0, 0, 0]);
    });

    it('should return null for missing entity', async () => {
        const result = await mod.Load_Raw_Entity_Data('e99999-nonexistent');
        expect(result).toBeNull();
    });
});

describe('Append_Raw_Entity_Data', () => {
    it('should append events to entity data', async () => {
        const entity = {
            id: 'e00000-test2',
            section: '000',
            type: 'test',
            pose: [0, 0, 0],
            created: Date.now(),
        };
        await mod.Save_Raw_Entity_Data(entity);

        const count = await mod.Append_Raw_Entity_Data(entity, [{ key: 'pose', value: [1, 2, 3], time: Date.now() }]);
        expect(count).toBeGreaterThanOrEqual(1);

        const result = await mod.Load_Raw_Entity_Data(entity.id);
        expect(result.state.pose).toEqual([1, 2, 3]);
    });
});

describe('Remove_Raw_Entity_Data', () => {
    it('should remove entity data', async () => {
        const entity = {
            id: 'e00000-temp',
            section: '000',
            type: 'temp',
            pose: [0, 0, 0],
            created: Date.now(),
        };
        await mod.Save_Raw_Entity_Data(entity);
        const existed = await mod.Remove_Raw_Entity_Data(entity);
        expect(existed).toBe(true);

        const result = await mod.Load_Raw_Entity_Data(entity.id);
        expect(result).toBeNull();
    });
});
