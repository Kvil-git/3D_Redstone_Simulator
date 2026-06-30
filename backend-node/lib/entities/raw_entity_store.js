import {
    Append_Storage_Array,
    Clear_Storage_Array,
    Load_Storage_Array,
    Write_Storage_Array,
} from '../primitives/storage_object_store.js';
import { Apply_Event_On_Entity_Data, Create_Entity_Pair } from './entity_utils.js';

const id_set = new Set();
const moved_id_set_map = new Map();

export async function Create_New_Entity_Id(obj) {
    const pair = Create_Entity_Pair(obj);
    let {id} = pair;
    const {section} = pair;
    obj.section = section;

    const list = await Load_Storage_Array('entities', `meta-${obj.section}`);

    list.forEach((entry) => id_set.add(entry.id));

    for (let i = 0; i < 32; i++) {
        if (!id_set.has(id)) {
            const data = await Load_Storage_Array(
                'entities',
                `data-${obj.section}`,
                id,
            );
            if (data.length === 0) {
                return id;
            }
        }
        id = Create_Entity_Pair(obj).id;
    }
    throw new Error(
        `Failed to create new entity id on section ${obj.section} (with ${list.length} entries)`,
    );
}

export async function Load_Raw_Entity_Meta(meta_or_section) {
    const meta =
    typeof meta_or_section === 'object'
        ? meta_or_section
        : {
            section:
            meta_or_section.length === 3
                ? meta_or_section
                : meta_or_section
                    .substring(meta_or_section.indexOf('-') - 3)
                    .substring(0, 3),
        };
    const list = await Load_Storage_Array('entities', `meta-${meta.section}`);
    meta.loaded = Date.now();
    meta.entities = list.length;
    for (const entry of list) {
        meta[entry.id] = entry;
    }
    return meta;
}

export async function Save_Raw_Entity_Meta(meta, entries = undefined) {
    meta.entries = await Write_Storage_Array(
        'entries',
        `meta-${meta.section}`,
        null,
        (entries || Object.values(meta)).filter(
            (v) => typeof v === 'object' && v?.id?.length,
        ),
    );
    return meta;
}

export async function Append_Raw_Entity_Meta(meta, ...entries) {
    const list =
    meta.id && entries.length === 0
        ? [meta]
        : entries.length === 1 && entries[0] instanceof Array
            ? entries[0]
            : entries;
    const count = await Append_Storage_Array(
        'entities',
        `meta-${meta.section}`,
        null,
        list,
    );
    if (!meta.id || entries.length !== 0) {
        meta.entries = count;
    }
    return count;
}

export async function Load_Raw_Entity_Data(id_or_obj) {
    const obj =
    id_or_obj &&
    typeof id_or_obj === 'object' &&
    typeof id_or_obj.state === 'object'
        ? id_or_obj.state
        : id_or_obj &&
        typeof id_or_obj === 'object' &&
        typeof id_or_obj.id === 'string'
            ? id_or_obj
            : {
                id: id_or_obj,
            };
    if (!obj.section) {
        obj.section = obj.id.substring(obj.id.indexOf('-') - 3).substring(0, 3);
    }
    const list = await Load_Storage_Array(
        'entities',
        `data-${obj.section}`,
        obj.id,
    );
    if (!list.length) {return null;}
    obj.loaded = Date.now();
    obj.events = list.length - 1;
    for (const key in list[0]) {
        if (['id', 'loaded', 'events'].includes(key)) {
            continue;
        }
        obj[key] = list[0][key];
    }
    for (const event of list.slice(1)) {
        Apply_Event_On_Entity_Data(obj, event);
    }
    // Add to moved because it was loaded
    let moved_id_set = moved_id_set_map.get(obj.section);
    if (!moved_id_set) {
        moved_id_set = new Set(obj.id);
        moved_id_set_map.set(obj.section, moved_id_set);
    } else if (!moved_id_set.has(obj.id)) {
        moved_id_set.add(obj.id);
    }
    return {
        state: obj,
        stored: list[0],
        events: list.slice(1),
    };
}

export async function Save_Raw_Entity_Data(obj, events = []) {
    const section = obj.id.substring(obj.id.indexOf('-') - 3).substring(0, 3);
    const filtered = events.filter(
        (v, i, a) =>
            (i === 0 ||
        typeof v.value === 'object' ||
        !v.key ||
        a[i - 1].key !== v.key ||
        a[i - 1].value !== v.value) &&
      !isNaN(v.time || (v.time = Date.now())),
    );
    const count = await Write_Storage_Array('entities', `data-${section}`, obj.id, [
        {
            ...obj,
            stored: undefined,
            loaded: undefined,
            saved: Date.now(),
            events: filtered.length,
        },
        ...filtered,
    ]);
    if (count !== filtered.length + 1) {
        throw new Error(
            `Failed to save entity data on section ${section} (with ${count} entries)`,
        );
    }
}

export async function Append_Raw_Entity_Data(id_or_obj, ...events) {
    const obj =
    typeof id_or_obj === 'object'
        ? id_or_obj
        : {
            id: id_or_obj,
        };
    if (!obj.section) {
        obj.section = obj.id.substring(obj.id.indexOf('-') - 3).substring(0, 3);
    }
    const list = events.length === 1 && events[0] instanceof Array ? events[0] : events;

    // Add to moved if at least one append is a position update
    let moved_id_set = moved_id_set_map.get(obj.section);
    if ((!moved_id_set || !moved_id_set.has(obj.id)) && list.find(e => e.key === 'pose')) {
        moved_id_set = new Set(obj.id);
        moved_id_set_map.set(obj.section, moved_id_set);
    }
    if (!moved_id_set) {
        moved_id_set = new Set(obj.id);
        moved_id_set_map.set(obj.section, moved_id_set);
    } else if (!moved_id_set.has(obj.id)) {
        moved_id_set.add(obj.id);
    }
    if (!moved_id_set.has(obj.id)) {
        moved_id_set.add(obj.id);
    }
    return await Append_Storage_Array(
        'entities',
        `data-${obj.section}`,
        obj.id,
        list,
    );
}

export async function Remove_Raw_Entity_Data(id_or_obj) {
    const obj =
    typeof id_or_obj === 'object'
        ? id_or_obj
        : {
            id: id_or_obj,
        };
    if (!obj.section) {
        obj.section = obj.id.substring(obj.id.indexOf('-') - 3).substring(0, 3);
    }
    return await Clear_Storage_Array('entities', `data-${obj.section}`, obj.id);
}
