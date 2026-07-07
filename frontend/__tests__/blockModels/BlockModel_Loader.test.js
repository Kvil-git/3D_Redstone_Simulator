import { describe, it, expect, beforeEach } from '@jest/globals';

let BlockModel_Loader;

beforeEach(async () => {
    BlockModel_Loader = (await import('../../src/classes/blockModels/BlockModel_Loader.js')).default;
});

describe('BlockModel_Loader', () => {
    describe('Resolve_Model_Name', () => {
        it('should strip minecraft: namespace prefix', () => {
            const result = BlockModel_Loader.Resolve_Model_Name('minecraft:block/stone');
            expect(result).toBe('stone');
        });

        it('should strip block/ directory prefix', () => {
            const result = BlockModel_Loader.Resolve_Model_Name('block/cube_all');
            expect(result).toBe('cube_all');
        });

        it('should handle model names without prefix', () => {
            const result = BlockModel_Loader.Resolve_Model_Name('stone');
            expect(result).toBe('stone');
        });

        it('should handle full minecraft:block/X path', () => {
            const result = BlockModel_Loader.Resolve_Model_Name('minecraft:block/cube_column');
            expect(result).toBe('cube_column');
        });
    });

    describe('Resolve_Parent_Chain', () => {
        it('should return a model with no parent as-is', () => {
            const model = {
                textures: { particle: 'block/stone' },
            };
            const registry = {};
            const result = BlockModel_Loader.Resolve_Parent_Chain(model, registry);
            expect(result).toEqual(model);
        });

        it('should merge parent data into child model', () => {
            const parent_model = {
                elements: [
                    { from: [0, 0, 0], to: [16, 16, 16], faces: {} },
                ],
            };
            const child_model = {
                parent: 'block/parent',
                textures: { all: 'block/stone' },
            };
            const registry = {
                parent: parent_model,
            };
            const result = BlockModel_Loader.Resolve_Parent_Chain(child_model, registry);
            expect(result.elements).toEqual(parent_model.elements);
            expect(result.textures).toEqual(child_model.textures);
        });

        it('should deeply resolve parent chains', () => {
            const grandparent = {
                elements: [
                    { from: [0, 0, 0], to: [16, 16, 16], faces: {} },
                ],
                textures: { particle: 'block/particle' },
            };
            const parent = {
                parent: 'block/grandparent',
                textures: { all: 'block/something' },
            };
            const child = {
                parent: 'block/parent',
                textures: { all: 'block/stone' },
            };
            const registry = {
                grandparent: grandparent,
                parent: parent,
            };
            const result = BlockModel_Loader.Resolve_Parent_Chain(child, registry);
            expect(result.elements).toEqual(grandparent.elements);
            expect(result.textures.all).toBe('block/stone');
            expect(result.textures.particle).toBe('block/particle');
        });

        it('should throw on circular parent references', () => {
            const model_a = { parent: 'block/b' };
            const model_b = { parent: 'block/a' };
            const registry = { a: model_a, b: model_b };
            expect(() => {
                BlockModel_Loader.Resolve_Parent_Chain(model_a, registry);
            }).toThrow();
        });

        it('should throw on missing parent model', () => {
            const model = { parent: 'block/nonexistent' };
            const registry = {};
            expect(() => {
                BlockModel_Loader.Resolve_Parent_Chain(model, registry);
            }).toThrow();
        });
    });

    describe('Get_Resolved_Model', () => {
        it('should resolve a full model with parent chain', () => {
            const registry = {
                cube: {
                    elements: [
                        { from: [0, 0, 0], to: [16, 16, 16], faces: {} },
                    ],
                    textures: { particle: 'block/particle' },
                },
                cube_all: {
                    parent: 'block/cube',
                    textures: {
                        down: '#all', up: '#all',
                        north: '#all', south: '#all',
                        west: '#all', east: '#all',
                    },
                },
                stone: {
                    parent: 'minecraft:block/cube_all',
                    textures: { all: 'block/stone' },
                },
            };
            const result = BlockModel_Loader.Get_Resolved_Model('stone', registry);
            expect(result.elements).toBeDefined();
            expect(result.textures.down).toBe('#all');
            expect(result.textures.all).toBe('block/stone');
        });

        it('should return null for unknown model', () => {
            const result = BlockModel_Loader.Get_Resolved_Model('nonexistent', {});
            expect(result).toBeNull();
        });
    });

    describe('Resolve_Texture_Variables', () => {
        it('should replace #variable references with concrete textures', () => {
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
                elements: [],
            };
            const block_textures = ['block/stone'];
            const result = BlockModel_Loader.Resolve_Texture_Variables(
                resolved_model, block_textures,
            );
            expect(result.down).toBe('block/stone');
            expect(result.up).toBe('block/stone');
            expect(result.north).toBe('block/stone');
            expect(result.particle).toBe('block/stone');
        });

        it('should map #side and #end for column models', () => {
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
            const block_textures = ['block/oak_log', 'block/oak_log_top'];
            const result = BlockModel_Loader.Resolve_Texture_Variables(
                resolved_model, block_textures,
            );
            expect(result.down).toBe('block/oak_log_top');
            expect(result.up).toBe('block/oak_log_top');
            expect(result.north).toBe('block/oak_log');
        });

        it('should resolve #top, #side, #bottom for grass_block style', () => {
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
            const result = BlockModel_Loader.Resolve_Texture_Variables(
                resolved_model, block_textures,
            );
            expect(result.up).toBe('grass_path_top.png');
            expect(result.down).toBe('dirt.png');
            expect(result.north).toBe('grass_block_side.png');
        });
    });
});
