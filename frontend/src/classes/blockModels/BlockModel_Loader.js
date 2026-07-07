/*
 * BlockModel_Loader
 *
 * Loads, caches, and resolves Minecraft-style block model JSON
 * files.  Supports parent-chain resolution, texture-variable
 * substitution (#all, #side, #end, etc.), and name normalisation.
 */

// CONSTANTS

const TEXTURE_VARIABLE_RE = /^#(.+)$/;

// CLASS DEFINITIONS

class BlockModel_Loader {
    /*
     * Normalise a model reference (e.g. "minecraft:block/stone")
     * into a plain model name (e.g. "stone").
     *
     * @param {string} raw_name
     * @returns {string}
     */
    static Resolve_Model_Name(raw_name) {
        let name = raw_name;

        // Strip "minecraft:" namespace prefix
        if (name.startsWith('minecraft:')) {
            name = name.slice('minecraft:'.length);
        }

        // Strip leading "block/" directory prefix
        if (name.startsWith('block/')) {
            name = name.slice('block/'.length);
        }

        return name;
    }

    /*
     * Walk the parent chain of `model`, merge ancestor data into it,
     * and return the fully resolved model object.
     *
     * Merging rules:
     *  - Parent `elements` are used if the child does not define any.
     *  - Parent `textures` are used as fallback for any variable the
     *    child does not define.
     *  - Parent `ambientocclusion` is inherited when the child does
     *    not set it.
     *
     * @param {object}          model
     * @param {object<string,object>} registry  – name → model map
     * @param {Set<string>}     [visited]  – cycle detection
     * @returns {object}
     */
    static Resolve_Parent_Chain(model, registry, visited = new Set()) {
        if (!model.parent) {
            return model;
        }

        const parent_name = BlockModel_Loader.Resolve_Model_Name(model.parent);

        if (visited.has(parent_name)) {
            throw new Error(
                `Circular parent reference detected: "${parent_name}"`,
            );
        }

        const parent_raw = registry[parent_name];
        if (!parent_raw) {
            throw new Error(
                `Parent model "${parent_name}" not found in registry`,
            );
        }

        visited.add(parent_name);

        const resolved_parent = BlockModel_Loader.Resolve_Parent_Chain(
            parent_raw, registry, visited,
        );

        // Merge parent into child (child wins)
        const merged = {};

        // Copy resolved_parent properties
        for (const key of Object.keys(resolved_parent)) {
            if (key === 'parent') {
                continue;
            }
            merged[key] = resolved_parent[key];
        }

        // Overlay child properties (elements, textures, etc.)
        for (const key of Object.keys(model)) {
            if (key === 'parent') {
                continue;
            }
            if (key === 'textures') {
                // Merge textures – child textures override parent
                merged.textures = {
                    ...(merged.textures || {}),
                    ...model.textures,
                };
            } else if (key === 'elements') {
                // Child elements completely replace parent elements
                merged.elements = model.elements;
            } else {
                merged[key] = model[key];
            }
        }

        return merged;
    }

    /*
     * Look up a model by name in the registry, resolve its parent
     * chain, and return the fully resolved model object.
     *
     * @param {string}                    model_name
     * @param {object<string,object>}     registry
     * @returns {object|null}
     */
    static Get_Resolved_Model(model_name, registry) {
        const raw = registry[model_name];
        if (!raw) {
            return null;
        }

        return BlockModel_Loader.Resolve_Parent_Chain(raw, registry);
    }

    /*
     * Replace texture variables (e.g. "#all", "#side") inside a
     * resolved model's texture map with concrete texture paths from
     * the block definition's texture array.
     *
     * Texture variable → array index mapping:
     *   "#all"     → textures[0]
     *   "#top"     → textures[0]
     *   "#side"    → textures[1]  (or textures[0] if only 1 entry)
     *   "#bottom"  → textures[2]  (or textures[1] if only 2 entries)
     *   "#end"     → textures[1]  (or textures[0] if only 1 entry)
     *   "#torch"   → textures[0]
     *   "#lever"   → textures[0]
     *   "#base"    → textures[0]
     *   "#plant"   → textures[0]
     *   "#cross"   → textures[0]
     *
     * For any other #variable, textures[0] is used as fallback.
     *
     * @param {object}          resolved_model
     * @param {string[]}        block_textures
     * @returns {object<string,string>}
     */
    static Resolve_Texture_Variables(resolved_model, block_textures) {
        if (!resolved_model || !resolved_model.textures) {
            return {};
        }

        const textures    = resolved_model.textures;
        const resolved    = {};
        const tex_count   = block_textures.length;

        for (const [face, value] of Object.entries(textures)) {
            const match = typeof value === 'string'
                ? value.match(TEXTURE_VARIABLE_RE)
                : null;

            if (!match) {
                // Already a concrete path
                resolved[face] = value;
                continue;
            }

            const variable = match[1];
            let index = 0; // default to first texture

            /*
             * Determine the index into block_textures based on the
             * variable name and the total number of textures.
             *
             * Convention (based on block-definition patterns):
             *   1 texture:  [0] = all faces
             *   2 textures: [0] = side, [1] = end/top
             *   3 textures: [0] = top,  [1] = side, [2] = bottom
             */
            switch (variable) {
                case 'all':
                case 'torch':
                case 'lever':
                case 'base':
                case 'plant':
                case 'cross':
                case 'particle':
                    index = 0;
                    break;
                case 'top':
                    index = 0;
                    break;
                case 'side':
                    index = tex_count > 2 ? 1 : 0;
                    break;
                case 'end':
                    index = tex_count > 1 ? 1 : 0;
                    break;
                case 'bottom':
                    index = tex_count > 2 ? 2 : (tex_count > 1 ? 1 : 0);
                    break;
                default:
                    index = 0;
                    break;
            }

            resolved[face] = index < tex_count
                ? block_textures[index]
                : block_textures[0];
        }

        return resolved;
    }
}

export default BlockModel_Loader;
