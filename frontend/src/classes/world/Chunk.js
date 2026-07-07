/*
 * Chunk
 *
 * A 16×16×16 volume of blocks with mesh generation, occlusion
 * culling, and face batching.
 */

import * as THREE from '../../libs/three.module.js';
import * as WorldHandler from '../../world/WorldHandler.js';
import * as BlockHandler from '../../modules/BlockHandler.js';
import { Get_Material } from '../../modules/GraphicsHandler.js';
import SIDE_DISPLACEMENT from '../../data/SideDisplacement.js';
import * as TextureHandler from '../../modules/TextureHandler.js';
import { Set_Global } from '../../utils/g.js';
import { Get_Model_For_Block } from '../blockModels/BlockModel_Resolver.js';
import BlockModel_Mesh_Builder from '../blockModels/BlockModel_Mesh_Builder.js';
import { Get_Registry } from '../blockModels/BlockModel_Registry.js';

// MODULE-LEVEL VARIABLES

const LOADED_CHUNKS = [];

const PRIMITIVE = new THREE.PlaneBufferGeometry(1, 1);

/** @type {Record<number, {id: number, rot: number}>} */
const REDSTONE_TEXTURE_LOOKUP = {
    0:  { id: 0, rot: 446 },
    1:  { id: 1, rot: 646 },
    2:  { id: 1, rot: 646 },
    3:  { id: 1, rot: 646 },
    4:  { id: 1, rot: 446 },
    5:  { id: 3, rot: 446 },
    6:  { id: 3, rot: 646 },
    7:  { id: 2, rot: 646 },
    8:  { id: 1, rot: 446 },
    9:  { id: 3, rot: 246 },
    10: { id: 3, rot: 846 },
    11: { id: 2, rot: 246 },
    12: { id: 1, rot: 446 },
    13: { id: 2, rot: 446 },
    14: { id: 2, rot: 846 },
    15: { id: 0, rot: 446 },
};

// CLASS DEFINITIONS

export default class Chunk {
    /**
     * @param {number} cx
     * @param {number} cy
     * @param {number} cz
     */
    constructor(cx, cy, cz) {
        this.cx = cx;
        this.cy = cy;
        this.cz = cz;

        /**
         * Record of z,x,y coordinates to block data objects.
         * Note: This structure is not optimized for performance,
         * but for simplicity. Each key is a relative position in
         * the chunk; minimum is 0, maximum is 15.
         * @type {{ [z: number]: { [x: number]: { [y: number]: WorldHandler.blockDefinitions } } }}
         */
        this.blocks = {};

        /** @type {object[]} */
        this.blockList = [];

        /** @type {any | THREE.Mesh} */
        this.mesh = undefined;

        /**
         * Special block definitions of which the block id is negative.
         * @type {any[]}
         */
        this.definitions = null;

        this.Rebuild_Mesh = this.Rebuild_Mesh.bind(this);
    }

    /**
     * @param {THREE.Scene} scene
     */
    Assign_To(scene) {
        if (!scene) {
            throw new Error('Cannot assign chunk to invalid scene');
        }
        this.scene = scene;
        if (this.blockList.length !== 0) {
            return this.Request_Mesh_Update();
        }
        return null;
    }

    /**
     * Get the ambient-occlusion ID for a face.
     * @param {number} gx
     * @param {number} gy
     * @param {number} gz
     * @param {number} side
     * @returns {number}
     */
    _Get_Occlusion_Id(gx, gy, gz, side) {
        let t, tr, r, br, b, bl, l, tl;
        const is_solid_block = WorldHandler.Is_Solid_Block;

        if (side === 0) {
            t  = is_solid_block(gx,     gy + 1, gz + 1);
            r  = is_solid_block(gx + 1, gy,     gz + 1);
            b  = is_solid_block(gx,     gy - 1, gz + 1);
            l  = is_solid_block(gx - 1, gy,     gz + 1);
            tr = is_solid_block(gx + 1, gy + 1, gz + 1);
            br = is_solid_block(gx + 1, gy - 1, gz + 1);
            bl = is_solid_block(gx - 1, gy - 1, gz + 1);
            tl = is_solid_block(gx - 1, gy + 1, gz + 1);
        } else if (side === 1) {
            t  = is_solid_block(gx,     gy + 1, gz - 1);
            r  = is_solid_block(gx - 1, gy,     gz - 1);
            b  = is_solid_block(gx,     gy - 1, gz - 1);
            l  = is_solid_block(gx + 1, gy,     gz - 1);
            tr = is_solid_block(gx - 1, gy + 1, gz - 1);
            br = is_solid_block(gx - 1, gy - 1, gz - 1);
            bl = is_solid_block(gx + 1, gy - 1, gz - 1);
            tl = is_solid_block(gx + 1, gy + 1, gz - 1);
        } else if (side === 2) {
            t  = is_solid_block(gx + 1, gy + 1, gz);
            r  = is_solid_block(gx + 1, gy,     gz - 1);
            b  = is_solid_block(gx + 1, gy - 1, gz);
            l  = is_solid_block(gx + 1, gy,     gz + 1);
            tr = is_solid_block(gx + 1, gy + 1, gz - 1);
            br = is_solid_block(gx + 1, gy - 1, gz - 1);
            bl = is_solid_block(gx + 1, gy - 1, gz + 1);
            tl = is_solid_block(gx + 1, gy + 1, gz + 1);
        } else if (side === 3) {
            t  = is_solid_block(gx - 1, gy + 1, gz);
            r  = is_solid_block(gx - 1, gy,     gz + 1);
            b  = is_solid_block(gx - 1, gy - 1, gz);
            l  = is_solid_block(gx - 1, gy,     gz - 1);
            tr = is_solid_block(gx - 1, gy + 1, gz + 1);
            br = is_solid_block(gx - 1, gy - 1, gz + 1);
            bl = is_solid_block(gx - 1, gy - 1, gz - 1);
            tl = is_solid_block(gx - 1, gy + 1, gz - 1);
        } else if (side === 4) {
            t  = is_solid_block(gx,     gy + 1, gz - 1);
            r  = is_solid_block(gx + 1, gy + 1, gz);
            b  = is_solid_block(gx,     gy + 1, gz + 1);
            l  = is_solid_block(gx - 1, gy + 1, gz);
            tr = is_solid_block(gx + 1, gy + 1, gz - 1);
            br = is_solid_block(gx + 1, gy + 1, gz + 1);
            bl = is_solid_block(gx - 1, gy + 1, gz + 1);
            tl = is_solid_block(gx - 1, gy + 1, gz - 1);
        } else if (side === 5) {
            t  = is_solid_block(gx,     gy - 1, gz + 1);
            r  = is_solid_block(gx + 1, gy - 1, gz);
            b  = is_solid_block(gx,     gy - 1, gz - 1);
            l  = is_solid_block(gx - 1, gy - 1, gz);
            tr = is_solid_block(gx + 1, gy - 1, gz + 1);
            br = is_solid_block(gx + 1, gy - 1, gz - 1);
            bl = is_solid_block(gx - 1, gy - 1, gz - 1);
            tl = is_solid_block(gx - 1, gy - 1, gz + 1);
        } else {
            return 0;
        }
        // @ts-ignore
        return tl + t * 2 + tr * 4
            + (r + (br + (b + (bl + l * 2) * 2) * 2) * 2) * 8;
    }

    /**
     * Get all visible faces for this chunk.
     * @param {boolean} useCached
     * @param {boolean} skipAo
     * @param {boolean} skipFaceOcclusion
     * @param {boolean} resetTextureFaces
     * @returns {object[]}
     */
    Get_Faces(
        useCached             = false,
        skipAo                = false,
        skipFaceOcclusion     = false,
        resetTextureFaces     = false,
    ) {
        if (useCached && this._cachedFaces) {
            return this._cachedFaces;
        }

        /** @type {{ ref: object, x: number, y: number, z: number, rotationId: number, lightness: number, occlusionId: number, textureX: number, textureY: number, sideId: number }[]} */
        const faces = [];
        const get   = WorldHandler.Get;
        const texture_rec = {};

        Set_Global('textureRec', texture_rec);

        /** @type {object[]} */
        const non_cube_blocks = [];

        for (let i = this.blockList.length - 1; i >= 0; i--) {
            const block = this.blockList[i];

            const gx = this.cx * 16 + block.x;
            const gy = this.cy * 16 + block.y;
            const gz = this.cz * 16 + block.z;

            // Check if block has a non-cube model
            const block_def = block?.data || block;
            if (block_def?.model) {
                const model_info = Get_Model_For_Block(block_def, Get_Registry());
                if (model_info && !model_info.is_full_cube) {
                    non_cube_blocks.push({ block, model_info, gx, gy, gz });
                    continue;
                }
            }

            const sides = typeof block?.data?.faceCount === 'number'
                ? block.data?.faceCount
                : 6;

            for (let j = 0; j < sides; j++) {
                // Face culling
                if (!skipFaceOcclusion) {
                    if (block.data?.isSolid !== false) {
                        const inverse_block = get(
                            gx + SIDE_DISPLACEMENT[j].inverse[0],
                            gy + SIDE_DISPLACEMENT[j].inverse[1],
                            gz + SIDE_DISPLACEMENT[j].inverse[2],
                        );
                        if (inverse_block && inverse_block.data?.isSolid !== false) {
                            continue;
                        }
                    }
                }

                let face_texture = texture_rec[`${block.id}|${j}`];

                if (
                    !face_texture
                    || face_texture === BlockHandler.FALLBACK_TEXTURE
                    || resetTextureFaces
                ) {
                    face_texture = BlockHandler.Get_Texture_From_Block(
                        block, j, gx, gy, gz,
                    );
                    texture_rec[`${block.id}|${j}`] = face_texture;
                }

                let rotation_id;
                if (block.data?.isRedstone) {
                    const right_block        = get(gx + 1, gy,     gz);
                    const right_above_block  = (!right_block || !right_block.data.isRedstone)
                        ? get(gx + 1, gy + 1, gz)
                        : null;
                    const right_below_block  = !right_block
                        ? get(gx + 1, gy - 1, gz)
                        : null;

                    const left_block         = get(gx - 1, gy,     gz);
                    const left_above_block   = (!left_block || !left_block.data.isRedstone)
                        ? get(gx - 1, gy + 1, gz)
                        : null;
                    const left_below_block   = !left_block
                        ? get(gx - 1, gy - 1, gz)
                        : null;

                    const up_block           = get(gx,     gy, gz - 1);
                    const up_above_block     = (!up_block || !up_block.data.isRedstone)
                        ? get(gx, gy + 1, gz - 1)
                        : null;
                    const up_below_block     = !up_block
                        ? get(gx, gy - 1, gz - 1)
                        : null;

                    const down_block         = get(gx,     gy, gz + 1);
                    const down_above_block   = (!down_block || !down_block.data.isRedstone)
                        ? get(gx, gy + 1, gz + 1)
                        : null;
                    const down_below_block   = !down_block
                        ? get(gx, gy - 1, gz + 1)
                        : null;

                    const above_block        = get(gx, gy + 1, gz);

                    const r_red = (right_block && right_block.data?.isRedstone)
                        || (right_above_block && right_above_block.data?.isRedstone && !above_block)
                        || (right_below_block && right_below_block.data?.isRedstone);
                    const l_red = (left_block && left_block.data?.isRedstone)
                        || (left_above_block && left_above_block.data?.isRedstone && !above_block)
                        || (left_below_block && left_below_block.data?.isRedstone);
                    const u_red = (up_block && up_block.data?.isRedstone)
                        || (up_above_block && up_above_block.data?.isRedstone && !above_block)
                        || (up_below_block && up_below_block.data?.isRedstone);
                    const d_red = (down_block && down_block.data?.isRedstone)
                        || (down_above_block && down_above_block.data?.isRedstone && !above_block)
                        || (down_below_block && down_below_block.data?.isRedstone);
                    const lookup_id = (r_red ? 8 : 0)
                        + (l_red ? 4 : 0)
                        + (u_red ? 2 : 0)
                        + (d_red ? 1 : 0);

                    if (!REDSTONE_TEXTURE_LOOKUP[lookup_id]) {
                        face_texture = BlockHandler.FALLBACK_TEXTURE;
                        rotation_id  = 446;
                        console.warn(
                            'Unknown texture for', lookup_id, 'at',
                            gx, gy, gz,
                        );
                    } else {
                        face_texture = block.data?.textureList[
                            REDSTONE_TEXTURE_LOOKUP[lookup_id].id
                        ];
                        rotation_id = REDSTONE_TEXTURE_LOOKUP[lookup_id].rot;
                    }
                } else {
                    rotation_id = SIDE_DISPLACEMENT[j].rotationId;
                }

                const { tx, ty } = TextureHandler.Get_Texture_Position_From_Name(face_texture);
                const obj = {
                    ref:        block,
                    sideId:     j,
                    x:          block.x,
                    y:          block.y,
                    z:          block.z,
                    rotationId: rotation_id,
                    lightness:  SIDE_DISPLACEMENT[j].lightness,
                    occlusionId: (skipAo || block.data?.isRedstone)
                        ? 0
                        : this._Get_Occlusion_Id(gx, gy, gz, j),
                    textureX:   tx,
                    textureY:   ty,
                };
                if (block.data?.isRedstone) {
                    obj.y -= 7.5 / 16;
                } else if (block.data?.isTorch && j !== 5) {
                    obj.lightness = 1;
                    obj[SIDE_DISPLACEMENT[j].originAxis]
                        += SIDE_DISPLACEMENT[j].originValue
                        * (j === 4 ? 2 : 1) / 16;
                } else {
                    obj[SIDE_DISPLACEMENT[j].originAxis]
                        += SIDE_DISPLACEMENT[j].originValue / 2;
                }
                faces.push(obj);
            }
        }

        this._cachedFaces = faces;
        this._non_cube_blocks = non_cube_blocks;
        return faces;
    }

    /**
     * Build (or rebuild) the instanced mesh for this chunk.
     * @returns {THREE.Mesh | null}
     */
    _Build_Mesh() {
        if (this.mesh) {
            this.scene.remove(this.mesh);
            delete this.instanced.attributes.position;
            delete this.instanced.attributes.uv;
            this.instanced.index = null;

            this.instanced.dispose();
            this.mesh       = null;
            this.instanced  = null;
        }

        const material = Get_Material();
        const geometry = PRIMITIVE;

        if (!material || !geometry) {
            console.warn(
                'Could not generate chunk mesh because material '
                + 'or geometry are missing',
            );
            return null;
        }

        /** @type {any} */
        const instanced = new THREE.InstancedBufferGeometry();

        instanced.boundingSphere = new THREE.Sphere(
            new THREE.Vector3(0, 0, 0),
            28,
        );

        instanced.attributes.position = geometry.attributes.position;
        instanced.attributes.uv       = geometry.attributes.uv;
        instanced.index               = geometry.index;

        const faces = this.Get_Faces(
            false, false, false, TextureHandler.flags.resetTextures,
        );
        TextureHandler.flags.resetTextures = false;
        const face_count = faces.length;

        if (face_count === 0) {
            return null;
        }

        const array_pos    = new Float32Array(face_count * 3);
        const array_visual = new Float32Array(face_count * 3);
        const array_tile   = new Float32Array(face_count * 2);

        let i1 = 0;
        let i2 = 0;
        let i3 = 0;
        for (let i = faces.length - 1; i >= 0; i--) {
            array_pos[i1++]    = faces[i].x;
            array_pos[i1++]    = faces[i].y;
            array_pos[i1++]    = faces[i].z;
            array_visual[i2++] = faces[i].rotationId;
            array_visual[i2++] = faces[i].lightness;
            array_visual[i2++] = faces[i].occlusionId;
            array_tile[i3++]   = faces[i].textureX;
            array_tile[i3++]   = faces[i].textureY;
        }

        const attribute_pos = new THREE.InstancedBufferAttribute(array_pos, 3);
        instanced.setAttribute('instancePosition', attribute_pos);

        const attribute_rotation = new THREE.InstancedBufferAttribute(
            array_visual, 3,
        );
        instanced.setAttribute('instanceVisual', attribute_rotation);

        const attribute_tile = new THREE.InstancedBufferAttribute(array_tile, 2);
        instanced.setAttribute('instanceTile', attribute_tile);

        /** @type {any} */ // @ts-ignore
        const mesh = new THREE.Mesh(instanced, material);
        Set_Global('mesh', mesh);
        mesh.name = `${this.cx}x${this.cy}x${this.cz}`;
        mesh.position.set(this.cx * 16, this.cy * 16, this.cz * 16);

        // Build custom meshes for non-cube blocks and add as children
        this._Build_Non_Cube_Children(mesh);

        this.instanced = instanced;
        this.mesh      = mesh;
        if (!LOADED_CHUNKS.includes(this)) {
            LOADED_CHUNKS.push(this);
        }
        return mesh;
    }

    /**
     * Build custom BufferGeometry meshes for non-cube blocks and add them
     * as children of the given parent object.
     * @param {THREE.Object3D} parent
     */
    _Build_Non_Cube_Children(parent) {
        const non_cube = this._non_cube_blocks || [];
        if (non_cube.length === 0) {
            return;
        }

        const material = new THREE.MeshLambertMaterial({
            map: TextureHandler.Get_Main_Texture(),
        });

        // Lookup function for texture filename → atlas tile position
        const tile_lookup = (tex_name) => {
            const pos = TextureHandler.Get_Texture_Position_From_Name(tex_name);
            return pos || null;
        };

        for (const entry of non_cube) {
            const { block, model_info, gx, gy, gz } = entry;
            const elements = model_info.elements;
            const face_textures = model_info.face_textures;

            if (elements.length === 0) {
                continue;
            }

            // Build vertex data with atlas UV conversion
            const vertex_data = BlockModel_Mesh_Builder.Build_Model_Vertex_Data(
                elements, face_textures, tile_lookup,
            );

            if (vertex_data.indices.length === 0) {
                continue;
            }

            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position',
                new THREE.BufferAttribute(vertex_data.positions, 3),
            );
            geometry.setAttribute('normal',
                new THREE.BufferAttribute(vertex_data.normals, 3),
            );
            geometry.setAttribute('uv',
                new THREE.BufferAttribute(vertex_data.uvs, 2),
            );
            geometry.setIndex(
                new THREE.BufferAttribute(vertex_data.indices, 1),
            );

            const child_mesh = new THREE.Mesh(geometry, material);
            child_mesh.position.set(gx, gy, gz);
            parent.add(child_mesh);
        }
    }

    /**
     * Schedule a mesh rebuild on the next tick.
     * @returns {null}
     */
    Request_Mesh_Update() {
        const parent = this.scene;
        if (!parent) {
            return null;
        }
        if (this.willRebuildMesh) {
            return null;
        }
        if (!this.mesh) {
            if (
                !TextureHandler.flags.hasLoaded
                && !TextureHandler.flags.pendingMeshUpdates.includes(this)
            ) {
                console.warn(
                    'Texture is not loaded yet, delaying mesh build '
                    + `for chunk ${this.cx},${this.cy},${this.cz}`,
                );
                TextureHandler.flags.pendingMeshUpdates.push(this);
            } else if (TextureHandler.flags.hasLoaded) {
                console.log(
                    `Requesting mesh update for chunk ${this.cx},${this.cy},${this.cz} `
                    + `with ${this.blockList.length} blocks, `
                    + 'but mesh is not built yet. Building immediately...',
                );
                this.Rebuild_Mesh();
            }
        } else {
            this.willRebuildMesh = true;
            const delay = WorldHandler.blockDefinitions
                ? Math.floor(1 + Math.random() * 30)
                : 100 + Math.floor(Math.random() * 200);
            this.updateMeshTimer = setTimeout(this.Rebuild_Mesh, delay);
        }
    }

    /**
     * Immediately rebuild the chunk mesh.
     * @returns {THREE.Mesh | null}
     */
    Rebuild_Mesh() {
        this.willRebuildMesh = false;
        if (this.updateMeshTimer) {
            this.updateMeshTimer = null;
        }
        const parent = this.scene;
        if (!parent) {
            return null;
        }
        const mesh = this._Build_Mesh();
        if (!mesh) {
            return null;
        }
        // @ts-ignore
        parent.add(mesh);
        return mesh;
    }

    /**
     * Set a block in the chunk.
     * @param {number|string} x
     * @param {number|string} y
     * @param {number|string} z
     * @param {number} id
     * @returns {number}
     */
    Set(x, y, z, id) {
        if (
            (typeof x === 'number' && x < 0)
            || (typeof y === 'number' && y < 0)
            || (typeof z === 'number' && z < 0)
        ) {
            throw new Error(
                `Local chunk position for setting is outside `
                + `(${x},${y},${z}) of the chunk buffer`,
            );
        }
        if (
            (typeof x === 'number' && x >= 16)
            || (typeof y === 'number' && y >= 16)
            || (typeof z === 'number' && z >= 16)
        ) {
            throw new Error(
                `Local chunk position for setting is outside `
                + `(${x},${y},${z}) of the chunk buffer`,
            );
        }
        const r = (window['blockRec'] || (window['blockRec'] = {}));
        r[id] = (r[id] || 0) + 1;

        if (id === 0) {
            this.Clear_Block(x, y, z);
        } else if (
            this.blocks[y]
            && this.blocks[y][x]
            && this.blocks[y][x][z]
        ) {
            if (
                Object.keys(WorldHandler.blockDefinitions).length
                && !WorldHandler.blockDefinitions[id]
            ) {
                throw new Error(
                    `Block id ${id} does not exist on `
                    + 'WorldHandler.blockDefinitions',
                );
            }
            this.Replace_Block(x, y, z, id);
        } else {
            if (
                Object.keys(WorldHandler.blockDefinitions).length
                && !WorldHandler.blockDefinitions[id]
            ) {
                const m = (
                    typeof id === 'string'
                        ? Object.values(WorldHandler.blockDefinitions)
                            .find(a => a.key === id)
                        : null
                );
                if (!m) {
                    throw new Error(
                        `Block id ${id} does not exist on `
                        + 'WorldHandler.blockDefinitions',
                    );
                }
                id = m.id;
            }
            this.Add_Block(x, y, z, id);
        }

        this.Request_Mesh_Update();
        return 1;
    }

    /**
     * Get a block in the chunk.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {object | null}
     */
    Get(x, y, z) {
        return this.blocks[y] && this.blocks[y][x]
            ? this.blocks[y][x][z]
            : null;
    }

    /**
     * Remove a block from the chunk.
     * @param {number | string} x
     * @param {number | string} y
     * @param {number | string} z
     */
    Clear_Block(x, y, z) {
        if (!this.blocks[y] || !this.blocks[y][x] || !this.blocks[y][x][z]) {
            return;
        }
        const index = this.blockList.indexOf(this.blocks[y][x][z]);
        if (index === -1) {
            console.warn(
                'Cannot clear block because it was not found in the '
                + 'chunk block list, but is at the block tree',
            );
            return;
        }

        this.blockList.splice(index, 1);
        this.blocks[y][x][z] = undefined;
    }

    /**
     * Replace a block's ID in-place.
     * @param {number | string} x
     * @param {number | string} y
     * @param {number | string} z
     * @param {number} id
     */
    Replace_Block(x, y, z, id) {
        this.blocks[y][x][z].id      = id;
        this.blocks[y][x][z].data    = WorldHandler.blockDefinitions[id];
        this.blocks[y][x][z].texture = WorldHandler.blockDefinitions[id].texture;
    }

    /**
     * Add a new block to the chunk.
     * @param {number|string} x
     * @param {number|string} y
     * @param {number|string} z
     * @param {number|any} id
     */
    Add_Block(x, y, z, id) {
        const def = WorldHandler.blockDefinitions?.[id];
        const block_obj = {
            id,
            data: WorldHandler.blockDefinitions[id],
            x: typeof x === 'number' ? x : parseInt(x, 10),
            y: typeof y === 'number' ? y : parseInt(y, 10),
            z: typeof z === 'number' ? z : parseInt(z, 10),
            texture: null,
        };
        if (def.textures instanceof Array && def.textures.length === 1) {
            block_obj.texture = def.textures[0];
        }
        if (
            def.data
            && def.data.textures instanceof Array
            && def.data.textures.length === 1
        ) {
            block_obj.texture = def.data.textures[0];
        }
        if (def.data && def.data.texture && typeof def.data.texture === 'string') {
            block_obj.texture = def.data.texture;
        }
        if (!block_obj.texture) {
            block_obj.texture = BlockHandler.FALLBACK_TEXTURE;
        }
        if (!this.blocks[y]) {
            this.blocks[y] = {};
        }
        if (!this.blocks[y][x]) {
            this.blocks[y][x] = {};
        }
        this.blocks[y][x][z] = block_obj;
        this.blockList.push(block_obj);
    }

    /**
     * Extract a packed 16-bit position into global coords + metadata.
     * @param {Int16Array} array
     * @param {number} index
     * @returns {[number, number, number, boolean, boolean, boolean, boolean]}
     */
    _Unpack_Global_Position(array, index = 0) {
        const v = array[index];
        const [is_solid, is_collidable, is_custom, is_protected] = [
            (v & 0x1000) !== 0,
            (v & 0x2000) !== 0,
            (v & 0x4000) !== 0,
            (v & 0x8000) !== 0,
        ];
        const x = (v >> 8) & 0xF;
        const y = (v >> 4) & 0xF;
        const z = v & 0xF;
        return [
            this.cx * 16 + x,
            this.cy * 16 + y,
            this.cz * 16 + z,
            is_solid,
            is_collidable,
            is_custom,
            is_protected,
        ];
    }

    /**
     * Pack a global position + metadata into 16 bits.
     * @param {number} gx
     * @param {number} gy
     * @param {number} gz
     * @param {boolean} isSolid
     * @param {boolean} isCollidable
     * @param {boolean} isCustom
     * @param {boolean} isProtected
     * @returns {number}
     */
    _Pack_Global_Position(
        gx, gy, gz,
        isSolid      = false,
        isCollidable = false,
        isCustom     = false,
        isProtected  = false,
    ) {
        const x = gx - this.cx * 16;
        const y = gy - this.cy * 16;
        const z = gz - this.cz * 16;
        if (x < 0 || x > 15 || y < 0 || y > 15 || z < 0 || z > 15) {
            throw new Error(
                `Global position (${gx}, ${gy}, ${gz}) is out of `
                + 'bounds for this chunk.',
            );
        }
        return (x << 8)
            | (y << 4)
            | z
            | (isSolid      ? 0x1000 : 0)
            | (isCollidable ? 0x2000 : 0)
            | (isCustom     ? 0x4000 : 0)
            | (isProtected  ? 0x8000 : 0);
    }
}
