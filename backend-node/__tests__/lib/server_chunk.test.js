import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';
import fs from 'fs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'schunk-test-'));
const backendData = path.join(tempDir, 'backend-data');

beforeAll(() => {
    fs.mkdirSync(path.join(backendData, 'chunks'), { recursive: true });
});

afterAll(() => {
    // Clean up server_chunk_record by clearing the temp dir
    fs.rmSync(tempDir, { recursive: true, force: true });
});

jest.unstable_mockModule('../../utils/get_project_folder_path.js', () => ({
    Get_Project_Folder_Path: jest.fn((...parts) => {
        if (parts.length > 0) {return path.join(tempDir, ...parts);}
        return tempDir;
    }),
}));

let mod;
let Server_Chunk;

beforeAll(async () => {
    mod = await import('../../lib/server_chunk.js');
    Server_Chunk = mod.Server_Chunk;
});

beforeEach(() => {
    // Clear the module-level server_chunk_record between tests
    Object.keys(mod.server_chunk_record).forEach(k => delete mod.server_chunk_record[k]);
});

describe('constructor', () => {
    it('should create a chunk with correct properties', () => {
        const chunk = new Server_Chunk(0, 0, 0);
        expect(chunk.id).toBe('c0/0x0');
        expect(chunk.cx).toBe(0);
        expect(chunk.cy).toBe(0);
        expect(chunk.cz).toBe(0);
        expect(chunk.eventCount).toBe(0);
        expect(chunk.unsaved).toEqual([]);
    });

    it('should register chunk in server_chunk_record', () => {
        const chunk = new Server_Chunk(1, 2, 3);
        expect(mod.server_chunk_record[chunk.id]).toBe(chunk);
    });
});

describe('Server_Chunk.get', () => {
    it('should return existing chunk from record', () => {
        const c1 = Server_Chunk.get(0, 0, 0);
        const c2 = Server_Chunk.get(0, 0, 0);
        expect(c1).toBe(c2);
    });

    it('should create new chunk if not in record', () => {
        const chunk = Server_Chunk.get(5, 10, -3);
        expect(chunk.id).toBe('c10/5x-3');
        expect(chunk.cx).toBe(5);
        expect(chunk.cy).toBe(10);
        expect(chunk.cz).toBe(-3);
    });
});

describe('Server_Chunk.from', () => {
    it('should return same instance when passed a Server_Chunk', () => {
        const c = Server_Chunk.get(1, 1, 1);
        expect(Server_Chunk.from(c)).toBe(c);
    });

    it('should parse string id "c0/0x0"', () => {
        const c = Server_Chunk.from('c0/0x0');
        expect(c.cx).toBe(0);
        expect(c.cy).toBe(0);
        expect(c.cz).toBe(0);
    });

    it('should parse numeric coordinates', () => {
        const c = Server_Chunk.from(2, 3, 4);
        expect(c.cx).toBe(2);
        expect(c.cy).toBe(3);
        expect(c.cz).toBe(4);
    });

    it('should throw for invalid arguments', () => {
        expect(() => Server_Chunk.from()).toThrow('Invalid arguments');
        expect(() => Server_Chunk.from(null, null, null)).toThrow('Invalid arguments');
    });
});

describe('Server_Chunk.fromAbsolute', () => {
    it('should convert absolute coordinates to chunk coords', () => {
        const c = Server_Chunk.fromAbsolute(32, 16, 64);
        expect(c.cx).toBe(2);  // Math.floor(32/16) = 2
        expect(c.cy).toBe(1);  // Math.floor(16/16) = 1
        expect(c.cz).toBe(4);  // Math.floor(64/16) = 4
    });

    it('should accept array of 3 numbers', () => {
        const c = Server_Chunk.fromAbsolute([32, 16, 64]);
        expect(c.cx).toBe(2);
    });

    it('should accept object with pose array', () => {
        const c = Server_Chunk.fromAbsolute({ pose: [32, 16, 64] });
        expect(c.cx).toBe(2);
    });

    it('should handle negative coordinates', () => {
        const c = Server_Chunk.fromAbsolute(-1, -1, -1);
        expect(c.cx).toBe(-1);
        expect(c.cy).toBe(-1);
        expect(c.cz).toBe(-1);
    });
});
