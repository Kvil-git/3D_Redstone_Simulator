import { Normalize_Pose } from '../utils/normalize_pose.js';
import {
    Append_Raw_Entity_Data,
    Append_Raw_Entity_Meta,
    Create_New_Entity_Id,
    Load_Raw_Entity_Data,
    Remove_Raw_Entity_Data,
    Save_Raw_Entity_Data,
} from './entities/raw_entity_store.js';


export async function Load_Server_Entity(id) {
    const data = await Load_Raw_Entity_Data(id);
    return data;
}

/**
 * Create a new server entity and save it to the storage.
 * @template {Record<string, unknown>&Partial<typeof sample>} T
 * @param {T} obj
 * @returns {Promise<T & typeof sample>}
 */
export async function Create_Server_Entity(obj) {
    obj.pose = Normalize_Pose(obj);
    obj.created = Date.now();
    obj.id = await Create_New_Entity_Id(obj);
    obj.events = 0;
    const meta = {
        id: obj.id,
        section: obj.section,
        created: obj.created,
        type: obj.type || '',
        pose: obj.pose || [],
    };
    await Append_Raw_Entity_Meta(meta);
    await Save_Raw_Entity_Data(obj);
    return Wrap_Entity_Object(obj);
}

function Wrap_Entity_Object(obj) {
    if (!obj.update) {
        obj.update = (...args) => {
            const now = Date.now();
            if (args.length === 1 && args[0] instanceof Array) {
                args = args[0];
            }
            if (args.length === 2 && typeof args[0] === 'string' && args[1] !== undefined) {
                args = [{ key: args[0], value: args[1] }];
            }
            for (let i = 0; i < args.length; i++) {
                if (!args[i].time) {
                    args[i].time = now;
                }
                obj.events++;
            }
            return Append_Raw_Entity_Data(obj, args);
        };
    }
    if (!obj.remove) {
        obj.remove = Remove_Entity.bind(null, obj);
    }
    return obj;
}

export async function Load_Entity(id_or_obj) {
    return await Load_Raw_Entity_Data(id_or_obj);
}

export async function Remove_Entity(id_or_obj) {
    Update_Nearby_Entities([], typeof id_or_obj === 'object' ? [id_or_obj] : [{id: id_or_obj}]);
    return await Remove_Raw_Entity_Data(id_or_obj);
}

/**
 * The last chunk string by entity id
 * @type {Map<string, string>}
 */
const nearby_id_cache = new Map();

/**
 * The list of entities by chunk string
 * @type {Map<string, any[]>}
 */
const nearby_entity_cache = new Map();

export function Update_Nearby_Entities(entities = [], removed = []) {
    let updates = 0;
    // Remove entities from the maps
    for (const entity of removed) {
        const chunk = nearby_id_cache.get(entity.id);
        if (chunk) {
            updates++;
            nearby_id_cache.delete(entity.id);
            const list = nearby_entity_cache.get(chunk);
            if (list) {
                const updated = list.filter((e) => e.id !== entity.id);
                if (updated.length === 0) {
                    updates++;
                    nearby_entity_cache.delete(chunk);
                } else if (updated.length !== list.length) {
                    updates++;
                    nearby_entity_cache.set(chunk, updated);
                }
            }
        }
    }
    // Add entities to the maps
    for (const entity of entities) {
        const chunk = nearby_id_cache.get(entity.id);
        entity.chunk = entity.pose
            .slice(0, 3)
            .map((v) => Math.floor(v / 16))
            .join(',');
        // Double check list at chunk has this entity
        if (entity.chunk === chunk) {
            // Verify if the previous chunk must be added.
            const list = nearby_entity_cache.get(entity.chunk);
            if (!list?.length) {
                updates++;
                nearby_entity_cache.set(entity.chunk, [entity]);
            } else if (
                list[entity.chunkIndex]?.id !== entity.id &&
        !list.find((e) => e.id === entity.id)
            ) {
                updates++;
                list.push(entity);
                nearby_entity_cache.set(entity.chunk, [entity]);
            }
        } else {
            // Verify if the previous chunk must be removed.
            if (chunk) {
                const list = nearby_entity_cache.get(chunk);
                if (list) {
                    const updated = list.filter((e) => e.id !== entity.id);
                    if (updated.length === 0) {
                        updates++;
                        nearby_entity_cache.delete(chunk);
                    } else if (updated.length !== list.length) {
                        updates++;
                        nearby_entity_cache.set(chunk, updated);
                    }
                }
            }
            // Update the cached chunk for this entity
            updates++;
            nearby_id_cache.set(entity.id, entity.chunk);
            // Add the entity to the new chunk list if it not already exists
            const list = nearby_entity_cache.get(entity.chunk) || [];
            const i =
        list[entity.chunkIndex]?.id === entity.id
            ? entity.chunkIndex
            : list.findIndex((e) => e.id === entity.id);
            if (i === -1) {
                updates++;
                entity.chunkIndex = list.length;
                list.push(entity);
                nearby_entity_cache.set(entity.chunk, list);
            } else {
                entity.chunkIndex = i;
            }
        }
    }
    return updates;
}

export async function Get_Entities_Nearby(pos, offset) {
    const entities = [];
    const ids = new Set();
    const chunks = new Set();
    const [xr, yr, zr] = pos
        .slice(0, 3)
        .map((p) =>
            [Math.min(p + offset, p - offset), Math.max(p + offset, p - offset)].map(
                (v) => Math.floor(v / 16),
            ),
        );
    for (let x = xr[0]; x <= xr[1]; x++) {
        for (let y = yr[0]; y <= yr[1]; y++) {
            for (let z = zr[0]; z <= zr[1]; z++) {
                const chunk = [x, y, z].join(',');
                if (chunks.has(chunk)) {
                    continue;
                }
                chunks.add(chunk);
                const list = nearby_entity_cache.get(chunk);
                if (!list?.length) {
                    continue;
                }
                for (const entity of list) {
                    if (!ids.has(entity.id)) {
                        ids.add(entity.id);
                        entities.push(entity);
                    }
                }
            }
        }
    }
    return {entities, chunks: Array.from(chunks) };
}
