import { describe, it, expect, beforeEach } from '@jest/globals';

let BlockModel_Resolver;

beforeEach(async () => {
    BlockModel_Resolver = (await import('../../src/classes/blockModels/BlockModel_Resolver.js')).default;
});

describe('BlockModel_Resolver', () => {
    describe('Is_Full_Cube', () => {
        it('should return true for a model with a single [0,0,0]->[16,16,16] element', () => {
            const model = {
                elements: [
                    { from: [0, 0, 0], to: [16, 16, 16], faces: {} },
                ],
            };
            expect(BlockModel_Resolver.Is_Full_Cube(model)).toBe(true);
        });

        it('should return false for a model with no elements', () => {
            const model = { textures: {} };
            expect(BlockModel_Resolver.Is_Full_Cube(model)).toBe(false);
        });

        it('should return false for a slab-height element', () => {
            const model = {
                elements: [
                    { from: [0, 0, 0], to: [16, 8, 16], faces: {} },
                ],
            };
            expect(BlockModel_Resolver.Is_Full_Cube(model)).toBe(false);
        });

        it('should return false for multi-element models (e.g. lever)', () => {
            const model = {
                elements: [
                    { from: [5, 0, 4], to: [11, 3, 12], faces: {} },
                    { from: [7, 1, 7], to: [9, 11, 9], faces: {} },
                ],
            };
            expect(BlockModel_Resolver.Is_Full_Cube(model)).toBe(false);
        });
    });

    describe('Get_Face_Textures_From_Model', () => {
        it('should return resolved textures for each face of a cube_all model', () => {
            const resolved_model = {
                textures: {
                    particle: '#all',
                    down: '#all',
                    up: '#all',
                    north: '#all',
                    south: '#all',
                    west: '#all',
                    east: '#all',
                },
                elements: [
                    { from: [0, 0, 0], to: [16, 16, 16], faces: {} },
                ],
            };
            const block_textures = ['stone0.png'];
            const result = BlockModel_Resolver.Get_Face_Textures_From_Model(
                resolved_model, block_textures,
            );
            expect(result.down).toBe('stone0.png');
            expect(result.up).toBe('stone0.png');
            expect(result.north).toBe('stone0.png');
            expect(result.south).toBe('stone0.png');
            expect(result.west).toBe('stone0.png');
            expect(result.east).toBe('stone0.png');
        });

        it('should return correct textures for cube_column (log)', () => {
            const resolved_model = {
                textures: {
                    particle: '#side',
                    down: '#end',
                    up: '#end',
                    north: '#side',
                    south: '#side',
                    west: '#side',
                    east: '#side',
                },
                elements: [],
            };
            const block_textures = ['oak_log.png', 'oak_log_top.png'];
            const result = BlockModel_Resolver.Get_Face_Textures_From_Model(
                resolved_model, block_textures,
            );
            expect(result.up).toBe('oak_log_top.png');
            expect(result.down).toBe('oak_log_top.png');
            expect(result.north).toBe('oak_log.png');
            expect(result.east).toBe('oak_log.png');
        });

        it('should return correct textures for grass_block (top/side/bottom)', () => {
            const resolved_model = {
                textures: {
                    particle: '#top',
                    down: '#bottom',
                    up: '#top',
                    north: '#side',
                    south: '#side',
                    west: '#side',
                    east: '#side',
                },
                elements: [],
            };
            const block_textures = ['grass_path_top.png', 'grass_block_side.png', 'dirt.png'];
            const result = BlockModel_Resolver.Get_Face_Textures_From_Model(
                resolved_model, block_textures,
            );
            expect(result.up).toBe('grass_path_top.png');
            expect(result.down).toBe('dirt.png');
            expect(result.north).toBe('grass_block_side.png');
            expect(result.west).toBe('grass_block_side.png');
        });
    });

    describe('Get_Model_For_Block', () => {
        const mock_registry = {
            cube: {
                elements: [
                    { from: [0, 0, 0], to: [16, 16, 16], faces: {} },
                ],
                textures: { particle: '#all' },
            },
            cube_all: {
                parent: 'block/cube',
                textures: {
                    particle: '#all',
                    down: '#all', up: '#all',
                    north: '#all', south: '#all',
                    west: '#all', east: '#all',
                },
            },
            cube_column: {
                parent: 'block/cube',
                textures: {
                    particle: '#side',
                    down: '#end', up: '#end',
                    north: '#side', south: '#side',
                    west: '#side', east: '#side',
                },
            },
            stone: {
                parent: 'minecraft:block/cube_all',
                textures: { all: 'block/stone' },
            },
            oak_log: {
                parent: 'minecraft:block/cube_column',
                textures: { end: 'block/oak_log_top', side: 'block/oak_log' },
            },
        };

        it('should resolve model and textures for a stone block', () => {
            const block_def = {
                id: 1, key: 'stone', textures: ['stone0.png'],
                model: 'stone',
            };
            const result = BlockModel_Resolver.Get_Model_For_Block(
                block_def, mock_registry,
            );
            expect(result).not.toBeNull();
            expect(result.is_full_cube).toBe(true);
            expect(result.face_textures.up).toBe('stone0.png');
            expect(result.face_textures.down).toBe('stone0.png');
        });

        it('should resolve model and textures for an oak_log block', () => {
            const block_def = {
                id: 6, key: 'oak_log', textures: ['oak_log.png', 'oak_log_top.png'],
                model: 'oak_log',
            };
            const result = BlockModel_Resolver.Get_Model_For_Block(
                block_def, mock_registry,
            );
            expect(result).not.toBeNull();
            expect(result.is_full_cube).toBe(true);
            expect(result.face_textures.up).toBe('oak_log_top.png');
            expect(result.face_textures.north).toBe('oak_log.png');
        });

        it('should return null for a block with no model', () => {
            const block_def = { id: 99, key: 'unknown', textures: ['unknown.png'] };
            const result = BlockModel_Resolver.Get_Model_For_Block(
                block_def, mock_registry,
            );
            expect(result).toBeNull();
        });

        it('should handle blocks without a model field by using the key', () => {
            const block_def = {
                id: 1, key: 'stone', textures: ['stone0.png'],
            };
            const result = BlockModel_Resolver.Get_Model_For_Block(
                block_def, mock_registry,
            );
            expect(result).not.toBeNull();
            expect(result.is_full_cube).toBe(true);
        });
    });
});
