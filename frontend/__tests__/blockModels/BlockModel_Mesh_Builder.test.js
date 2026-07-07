import { describe, it, expect, beforeEach } from '@jest/globals';

let BlockModel_Mesh_Builder;

beforeEach(async () => {
    BlockModel_Mesh_Builder = (
        await import('../../src/classes/blockModels/BlockModel_Mesh_Builder.js')
    ).default;
});

describe('BlockModel_Mesh_Builder', () => {

    describe('Build_Element_Quads', () => {
        it('should generate 6 face objects for a full cube element', () => {
            const element = {
                from: [0, 0, 0],
                to: [16, 16, 16],
                faces: {
                    down:  { uv: [0, 0, 16, 16], texture: '#all' },
                    up:    { uv: [0, 0, 16, 16], texture: '#all' },
                    north: { uv: [0, 0, 16, 16], texture: '#all' },
                    south: { uv: [0, 0, 16, 16], texture: '#all' },
                    west:  { uv: [0, 0, 16, 16], texture: '#all' },
                    east:  { uv: [0, 0, 16, 16], texture: '#all' },
                },
            };
            const face_textures = { all: 's0' };
            const quads = BlockModel_Mesh_Builder.Build_Element_Quads(element, face_textures);
            expect(quads.length).toBe(6);
            for (const quad of quads) {
                expect(quad.face).toBeDefined();
                expect(quad.vertices).toHaveLength(4);
                expect(quad.normal).toHaveLength(3);
                expect(quad.uvs).toHaveLength(4);
                expect(quad.texture_name).toBe('s0');
            }
        });

        it('should handle an element with only specific faces (e.g. slab top)', () => {
            const element = {
                from: [0, 0, 0],
                to: [16, 8, 16],
                faces: {
                    up:    { uv: [0, 0, 16, 16], texture: '#top' },
                },
            };
            const face_textures = { top: 'planks.png' };
            const quads = BlockModel_Mesh_Builder.Build_Element_Quads(element, face_textures);
            expect(quads.length).toBe(1);
            expect(quads[0].face).toBe('up');
            expect(quads[0].texture_name).toBe('planks.png');
        });

        it('should generate correct vertex positions for a slab element', () => {
            const element = {
                from: [0, 0, 0],
                to: [16, 8, 16],
                faces: {
                    up: { uv: [0, 0, 16, 16], texture: '#top' },
                },
            };
            const face_textures = { up: 'planks.png' };
            const quads = BlockModel_Mesh_Builder.Build_Element_Quads(element, face_textures);
            const up_quad = quads.find(q => q.face === 'up');
            expect(up_quad).toBeDefined();

            // Up face normal should point up
            expect(up_quad.normal).toEqual([0, 1, 0]);

            // Up face vertices should be at y=8
            for (const v of up_quad.vertices) {
                expect(v[1]).toBe(8);
            }
        });

        it('should generate correct UVs for a face with specific UV coords', () => {
            const element = {
                from: [0, 0, 0],
                to: [16, 16, 16],
                faces: {
                    north: { uv: [0, 0, 8, 16], texture: '#all' },
                },
            };
            const face_textures = { all: 'test.png' };
            const quads = BlockModel_Mesh_Builder.Build_Element_Quads(element, face_textures);
            const quad = quads.find(q => q.face === 'north');
            expect(quad).toBeDefined();
            // UV order: V0=(u1,v2), V1=(u2,v2), V2=(u2,v1), V3=(u1,v1)
            expect(quad.uvs).toEqual([
                [0, 16], [8, 16], [8, 0], [0, 0],
            ]);
        });

        it('should handle rotated UVs (90-degree rotation)', () => {
            const element = {
                from: [0, 0, 0],
                to: [16, 16, 16],
                faces: {
                    north: { uv: [0, 0, 16, 16], texture: '#all', rotation: 90 },
                },
            };
            const face_textures = { all: 'test.png' };
            const quads = BlockModel_Mesh_Builder.Build_Element_Quads(element, face_textures);
            const quad = quads.find(q => q.face === 'north');
            expect(quad).toBeDefined();
            // Base UV: V0=[0,16], V1=[16,16], V2=[16,0], V3=[0,0]
            // 90° CW: V0 gets V1's, V1 gets V2's, V2 gets V3's, V3 gets V0's
            expect(quad.uvs).toEqual([
                [16, 16], [16, 0], [0, 0], [0, 16],
            ]);
        });
    });

    describe('Build_Model_Vertex_Data', () => {
        it('should combine quads from all elements into flat arrays', () => {
            const elements = [
                {
                    from: [0, 0, 0],
                    to: [16, 16, 16],
                    faces: {
                        up:    { uv: [0, 0, 16, 16], texture: '#top' },
                        down:  { uv: [0, 0, 16, 16], texture: '#bottom' },
                    },
                },
            ];
            const face_textures = { up: 'top.png', down: 'bottom.png' };
            const data = BlockModel_Mesh_Builder.Build_Model_Vertex_Data(elements, face_textures);
            expect(data.positions).toBeDefined();
            expect(data.normals).toBeDefined();
            expect(data.uvs).toBeDefined();
            expect(data.indices).toBeDefined();

            // 2 quads = 8 vertices = 24 position floats
            expect(data.positions.length).toBe(8 * 3);
            expect(data.normals.length).toBe(8 * 3);
            // 8 vertices × 2 UV coords
            expect(data.uvs.length).toBe(8 * 2);
            // 2 quads × 2 triangles × 3 indices = 12
            expect(data.indices.length).toBe(12);
        });

        it('should handle multiple elements (e.g. torch)', () => {
            const elements = [
                {
                    from: [5, 0, 4],
                    to: [11, 3, 12],
                    faces: {
                        up:    { uv: [0, 0, 6, 8],  texture: '#torch' },
                        down:  { uv: [0, 0, 6, 8],  texture: '#torch' },
                        north: { uv: [0, 0, 6, 8],  texture: '#torch' },
                        south: { uv: [0, 0, 6, 8],  texture: '#torch' },
                        west:  { uv: [0, 0, 6, 8],  texture: '#torch' },
                        east:  { uv: [0, 0, 3, 12], texture: '#torch' },
                    },
                },
            ];
            const face_textures = { torch: 'torch.png' };
            const data = BlockModel_Mesh_Builder.Build_Model_Vertex_Data(elements, face_textures);
            expect(data.positions.length).toBeGreaterThan(0);
            expect(data.indices.length).toBeGreaterThan(0);
        });
    });

    describe('Convert_UV_To_Atlas', () => {
        it('should convert model-space UV to atlas tile UV', () => {
            // Model-space UV is 0-16, atlas is 0-1 with 8×8 tiles.
            // Full tile at (0,0): [0,0,1/8,1/8]
            const result = BlockModel_Mesh_Builder.Convert_UV_To_Atlas(
                [0, 0, 16, 16],
                0, 0,
            );
            expect(result).toEqual([0, 0, 0.125, 0.125]);
        });

        it('should apply tile offset for non-zero tile position', () => {
            const result = BlockModel_Mesh_Builder.Convert_UV_To_Atlas(
                [0, 0, 16, 16],
                2, 3,
            );
            expect(result[0]).toBeCloseTo(2 / 8);      // 0.25
            expect(result[1]).toBeCloseTo(3 / 8);      // 0.375
            expect(result[2]).toBeCloseTo(3 / 8);      // 0.375
            expect(result[3]).toBeCloseTo(4 / 8);      // 0.5
        });

        it('should convert partial model UVs correctly', () => {
            // Left half of texture at tile (0,0)
            const result = BlockModel_Mesh_Builder.Convert_UV_To_Atlas(
                [0, 0, 8, 16],
                0, 0,
            );
            expect(result).toEqual([0, 0, 0.0625, 0.125]);
        });
    });

});
