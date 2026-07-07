// SECTION: Block Model Mesh Builder
// Converts resolved block model elements into renderable vertex/UV data.

const FACE_INFO = {
    down:  { normal: [ 0, -1,  0] },
    up:    { normal: [ 0,  1,  0] },
    north: { normal: [ 0,  0, -1] },
    south: { normal: [ 0,  0,  1] },
    west:  { normal: [-1,  0,  0] },
    east:  { normal: [ 1,  0,  0] },
};

// Vertex order: CCW when viewed from outside the face.
// Each entry returns the 4 corner positions for a box [from] → [to].
const VERTEX_ORDER = {
    down:  (f, t) => [
        [f[0], f[1], f[2]], [t[0], f[1], f[2]], [t[0], f[1], t[2]], [f[0], f[1], t[2]],
    ],
    up:    (f, t) => [
        [f[0], t[1], t[2]], [t[0], t[1], t[2]], [t[0], t[1], f[2]], [f[0], t[1], f[2]],
    ],
    north: (f, t) => [
        [f[0], f[1], f[2]], [t[0], f[1], f[2]], [t[0], t[1], f[2]], [f[0], t[1], f[2]],
    ],
    south: (f, t) => [
        [t[0], f[1], t[2]], [f[0], f[1], t[2]], [f[0], t[1], t[2]], [t[0], t[1], t[2]],
    ],
    west:  (f, t) => [
        [f[0], f[1], t[2]], [f[0], f[1], f[2]], [f[0], t[1], f[2]], [f[0], t[1], t[2]],
    ],
    east:  (f, t) => [
        [t[0], f[1], f[2]], [t[0], f[1], t[2]], [t[0], t[1], t[2]], [t[0], t[1], f[2]],
    ],
};

// UV order for unrotated face, per vertex in CCW order from outside:
//   V0 = (u1, v2) — bottom-left
//   V1 = (u2, v2) — bottom-right
//   V2 = (u2, v1) — top-right
//   V3 = (u1, v1) — top-left
// Each entry is [u_idx, v_idx] into uv_values = [u1, u2, v1, v2]
const BASE_UV_ORDER = [
    [0, 1], // V0: u1, v2
    [1, 1], // V1: u2, v2
    [1, 0], // V2: u2, v1
    [0, 0], // V3: u1, v1
];

// Rotation shifts (clockwise, per MC convention):
//   key = rotation in degrees,
//   value = for each vertex position, which original vertex's UV to use
//   e.g. 90° CW: V0 gets V1's UV, V1 gets V2's UV, etc.
const ROTATION_SHIFT = {
    0:   [0, 1, 2, 3],
    90:  [1, 2, 3, 0],
    180: [2, 3, 0, 1],
    270: [3, 0, 1, 2],
};

class BlockModel_Mesh_Builder {

    // Builds one quad per face defined on the element.
    // Returns an array of { face, vertices, normal, uvs, texture_name }.
    static Build_Element_Quads(element, face_textures) {
        const from = element.from;
        const to   = element.to;
        const quads = [];

        for (const [face, face_data] of Object.entries(element.faces)) {
            if (!FACE_INFO[face]) {
                continue;
            }

            // Use the pre-resolved per-face texture name from face_textures.
            // Fall back to the variable reference (stripped of #) as a key
            // into face_textures for backwards compatibility.
            let texture_name = face_textures[face] || null;
            if (!texture_name) {
                const tex_ref = face_data.texture || '';
                const tex_var = tex_ref.startsWith('#') ? tex_ref.slice(1) : null;
                texture_name = tex_var ? (face_textures[tex_var] || null) : (tex_ref || null);
            }

            const normal     = FACE_INFO[face].normal;
            const vertices   = VERTEX_ORDER[face](from, to);
            const uv         = face_data.uv || [0, 0, 16, 16];
            const rotation   = face_data.rotation || 0;

            const [u1, v1, u2, v2] = uv;
            const uv_values = [u1, u2, v1, v2];

            const shift = ROTATION_SHIFT[rotation] || [0, 1, 2, 3];
            const uvs = [];
            for (let i = 0; i < 4; i++) {
                const src_v        = shift[i];
                const [u_idx, v_idx] = BASE_UV_ORDER[src_v];
                uvs.push([uv_values[u_idx], uv_values[2 + v_idx]]);
            }

            quads.push({
                face,
                vertices,
                normal,
                uvs,
                texture_name,
            });
        }

        return quads;
    }

    // Converts all quads from all elements into flat vertex arrays suitable
    // for building a THREE.BufferGeometry.
    // Returns { positions: Float64Array, normals: Float64Array, uvs: Float64Array, indices: Uint16Array }.
    // Builds flattened vertex data for a set of model elements.
    // If tile_lookup_fn is provided, model-space UVs (0-16) are
    // converted to atlas UVs (0-1) using that function.
    // tile_lookup_fn(texture_name) should return { tx, ty } or null.
    static Build_Model_Vertex_Data(elements, face_textures, tile_lookup_fn) {
        const positions = [];
        const normals   = [];
        const uvs       = [];
        const indices   = [];
        let vertex_offset = 0;

        for (const element of elements) {
            const quads = BlockModel_Mesh_Builder.Build_Element_Quads(
                element, face_textures,
            );

            for (const quad of quads) {
                let tx = -1;
                let ty = -1;
                let has_tile = false;

                if (tile_lookup_fn && quad.texture_name) {
                    const tile = tile_lookup_fn(quad.texture_name);
                    if (tile) {
                        tx = tile.tx;
                        ty = tile.ty;
                        has_tile = true;
                    }
                }

                for (let i = 0; i < 4; i++) {
                    const pos = quad.vertices[i];
                    positions.push(pos[0], pos[1], pos[2]);
                    normals.push(quad.normal[0], quad.normal[1], quad.normal[2]);

                    let u = quad.uvs[i][0];
                    let v = quad.uvs[i][1];
                    if (has_tile) {
                        u = BlockModel_Mesh_Builder._Model_UV_To_Atlas(u, 16, tx);
                        v = BlockModel_Mesh_Builder._Model_UV_To_Atlas(v, 16, ty);
                    }
                    uvs.push(u, v);
                }

                // Two triangles per quad: V0-V1-V2, V0-V2-V3
                indices.push(
                    vertex_offset,     vertex_offset + 1, vertex_offset + 2,
                    vertex_offset,     vertex_offset + 2, vertex_offset + 3,
                );
                vertex_offset += 4;
            }
        }

        return {
            positions: new Float64Array(positions),
            normals:   new Float64Array(normals),
            uvs:       new Float64Array(uvs),
            indices:   new Uint16Array(indices),
        };
    }

    // Convert a model-space UV coordinate (0-16 range) to atlas UV
    // given the tile position and the tile size (default 16 for
    // full-tile, but can be partial).
    static _Model_UV_To_Atlas(model_uv, tile_uv_size, tile_index) {
        const ATLAS_TILES = 8;
        const tile_w = 1 / ATLAS_TILES;
        return tile_index * tile_w + (model_uv / tile_uv_size) * tile_w;
    }

    // Converts model-space UV rect [u1, v1, u2, v2] (range 0-16) to atlas
    // tile UV rect (range 0-1), given the tile_x / tile_y position in the
    // 8×8 texture atlas.
    static Convert_UV_To_Atlas(model_uv, tile_x, tile_y) {
        const [u1, v1, u2, v2] = model_uv;
        return [
            BlockModel_Mesh_Builder._Model_UV_To_Atlas(u1, 16, tile_x),
            BlockModel_Mesh_Builder._Model_UV_To_Atlas(v1, 16, tile_y),
            BlockModel_Mesh_Builder._Model_UV_To_Atlas(u2, 16, tile_x),
            BlockModel_Mesh_Builder._Model_UV_To_Atlas(v2, 16, tile_y),
        ];
    }

}

export default BlockModel_Mesh_Builder;
