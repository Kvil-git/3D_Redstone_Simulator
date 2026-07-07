// SECTION: Block Model Resolver
// Maps block definitions + model JSON to resolved face textures and geometry info.

import BlockModel_Loader from './BlockModel_Loader.js';

const CUBE_FROM = [0, 0, 0];
const CUBE_TO = [16, 16, 16];

class BlockModel_Resolver {

    // Determines whether a resolved model represents a full 1×1×1 cube.
    static Is_Full_Cube(resolved_model) {
        const elements = resolved_model.elements;
        if (!elements || elements.length !== 1) {
            return false;
        }
        const el = elements[0];
        return (
            el.from[0] === CUBE_FROM[0] &&
            el.from[1] === CUBE_FROM[1] &&
            el.from[2] === CUBE_FROM[2] &&
            el.to[0] === CUBE_TO[0] &&
            el.to[1] === CUBE_TO[1] &&
            el.to[2] === CUBE_TO[2]
        );
    }

    // Resolves the #variable references in the model's face texture entries
    // against the block definition's ordered texture array.
    static Get_Face_Textures_From_Model(resolved_model, block_textures) {
        const all_resolved = BlockModel_Loader.Resolve_Texture_Variables(
            resolved_model, block_textures,
        );

        const face_keys = ['down', 'up', 'north', 'south', 'west', 'east', 'particle'];
        const face_textures = {};

        for (const face of face_keys) {
            face_textures[face] = all_resolved[face] != null
                ? all_resolved[face]
                : null;
        }

        return face_textures;
    }

    // Loads the model chain for a block, resolves textures, and categorizes it.
    // Returns { face_textures, is_full_cube, elements } or null.
    static Get_Model_For_Block(block_def, model_registry) {
        const model_name = block_def.model || block_def.key;
        if (!model_name) {
            return null;
        }

        const resolved_model = BlockModel_Loader.Get_Resolved_Model(
            model_name, model_registry,
        );
        if (!resolved_model) {
            return null;
        }

        const block_textures = block_def.textures || [];
        const face_textures = BlockModel_Resolver.Get_Face_Textures_From_Model(
            resolved_model, block_textures,
        );
        const is_full_cube = BlockModel_Resolver.Is_Full_Cube(resolved_model);

        return {
            face_textures,
            is_full_cube,
            elements: resolved_model.elements || [],
            model: resolved_model,
        };
    }

}

export default BlockModel_Resolver;
