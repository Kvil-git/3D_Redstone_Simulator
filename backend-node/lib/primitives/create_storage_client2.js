import { sfs } from '../../utils/sfs.js';
import { Is_Process_Running_By_Pid } from '../is_process_running_by_pid.js';
import Get_Date_Time_String from '../../utils/get_date_time_string.js';
const backend_path = './backend';

const debug_save = true;
const debug = false;

/**
 * @template {{[name: string]: unknown}} T A template to constrain T to be an object with string keys
 * @param {string} type The string type of the store. This is used to create a unique store for each type.
 * @param {(t?: any)=>T} [parser] Method used to parse each entry. Also used to infer the type of T.
 * @param {Partial<{maxLoaded: number, writeDelay: number, combineLimit: number, countEntries: boolean, manualSave: boolean, maxPerFile: number, limitState: boolean}>} [storeConfig]
 */
export async function Create_Storage_Client(
    type = '',
    _parser = (t) => t,
    storeConfig = {},
) {
    const log = debug ? (...args) => console.log([type], ...args) : () => {};
    /** @type {typeof store_obj} */
    const cached = Create_Storage_Client[`cached-${type}`];
    if (cached) {
        return cached;
    }
    /** @type {{id: string, saved: number, created: number, updated: number, state: T, file?: string, snaps: ({t: number} & Record<string, any>)[], update: typeof update}[]} */
    const entry_list = [];
    const root = `${backend_path}/data/${type}`;
    await sfs.mkdir(root, { recursive: true });
    const meta_path = `${root}/meta.json`;
    let first_metadata = false;
    let locked_metadata = false;
    let meta_text = '';
    let m = undefined;

    let current_time = 0;
    let current_file = '';
    let current_count = 0;

    let metadata_busy = false;

    const metadata_promises = [];

    let operate_count = 0;

    /**
   * Returns the metadata object, optionally transforming it with an operate method (if it changes then it is saved to disk).
   * @param {(meta: Record<string, any>) => any} [operate] Optional operate method that receives the current meta data object and can alter its keys to update it.
   * @param {boolean} [checkLock=true] Whether to check if the metadata is locked by another process and throw an exception if it is.
   */
    const Operate_Metadata = async (operate, checkLock = true) => {
        const oid = operate_count++;
        /** @type {any} */
        let resolve = () => {};
        const promise = new Promise((r) => (resolve = r));
        metadata_promises.push({ oid, promise });
        let last_promise;
        while (metadata_promises.length) {
            if (last_promise === metadata_promises[0].promise) {
                log(
                    'Operate id',
                    oid,
                    'is removing promise of',
                    metadata_promises[0].oid,
                );
                metadata_promises.shift();
            }
            last_promise = metadata_promises[0].promise;
            if (!last_promise || last_promise === promise) {
                break;
            }
            log(
                'Operate id',
                oid,
                'is waiting',
                metadata_promises.length - 1,
                'promises to write to metadata',
            );
            await last_promise;
        }
        const finalize = () => {
            if (metadata_promises[0]?.promise === promise) {
                metadata_promises.shift();
                metadata_promises.length &&
          log('There are', metadata_promises.length, 'promises after', oid);
                resolve();
                return;
            }
            resolve();
            throw new Error('First metadata promise does not maatch the current');
        };

        if (metadata_busy) {
            finalize();
            throw new Error('Metadata operation is busy (incorrect promise handling');
        }
        if (operate && typeof operate !== 'function') {
            finalize();
            throw new Error('Metadata operation argument is not a function');
        }
        if (operate) {
            metadata_busy = true;
        }
        try {
            meta_text = await sfs.readTextFile(meta_path);
            m = JSON.parse(meta_text || '{}');
            if (!m.created) {
                m.created = Date.now();
            }
            if (!m.prop_types) {
                m.prop_types = {};
            }
            if (!m.config) {
                m.config = {};
            }
            if (
                checkLock &&
        m.lock &&
        (m.lock.owner !== process.pid || m.lock.parent !== process.ppid)
            ) {
                const is_running = await Is_Process_Running_By_Pid(m.lock.owner);
                if (is_running) {
                    log('Metadata is locked by another process', m.lock);

                    finalize();
                    throw new Error(
                        `Could not operate metadata because it is locked by ${m.lock.owner} (parent: ${m.lock.parent})`,
                    );
                }
                const same_update_date = m.lock.created === m.lock.updated;
                log(
                    'Metadata is not locked by the process',
                    m.lock.owner,
                    'created at',
                    m.lock.created,
                    same_update_date ? '' : 'last updated at',
                    same_update_date ? '' : m.lock.updated,
                );
            } else if (checkLock && !m.lock && first_metadata) {
                log('Metadata is not locked by any process');
            }
            if (!operate) {
                metadata_busy = false;

                finalize();
                return m;
            }

            let r;
            try {
                r = operate(m);
                if (r instanceof Promise) {
                    r = await r;
                }
            } catch (err) {
                log('Failed operating on', [type], 'metadata:', err.message);

                finalize();
                throw err;
            }
            if (r && r !== m && r !== true) {
                finalize();
                throw new Error(`Operation on metadata returned: ${JSON.stringify(r)}`);
            }
            if (!locked_metadata && m?.lock?.owner === process.pid) {
                locked_metadata = true;
                log('Metadata has been locked by the current process:', process.pid);
                m.lock.created = Get_Date_Time_String();
                m.lock.updated = m.lock.created;
            }
            const pretty = JSON.stringify(m, null, '  ');
            const unchanged = pretty === meta_text;
            if (first_metadata) {
                first_metadata = false;
                if (unchanged) {
                    log('Warning: First metadata operation did not change stored data');

                    metadata_busy = false;

                    finalize();
                    return m;
                }
                log('First metadata operation changed stored object data');
            } else if (unchanged) {
                log('Metadata operation did not change stored object data');

                metadata_busy = false;

                finalize();
                return m;
            }
            m.lock.updated = Get_Date_Time_String();
            if (debug_save) {
                console.log('[storage.js] Saving to', meta_path);
            }
            await sfs.writeFile(meta_path, pretty);
            metadata_busy = false;
            finalize();
        } catch (err) {
            log('Failed processing metadata:', err.message);

            metadata_busy = false;
            finalize();
        }
        return m;
    };

    // Lock, Update config
    await Operate_Metadata((m) => {
        log('Started initial operating on', [type], 'metadata:', m);
        m.lock = {
            parent: process.ppid,
            owner: process.pid,
            locked: Date.now(),
        };
        if (storeConfig && typeof storeConfig === 'object') {
            if (!m.config) {
                m.config = {};
            }
            for (const key in storeConfig) {
                if (
                    storeConfig[key] === undefined ||
          storeConfig[key] === m.config[key]
                ) {
                    continue;
                }
                if (storeConfig[key] === null) {
                    delete storeConfig[key];
                    delete m.config[key];
                    continue;
                }
                m.config[key] = storeConfig[key];
            }
            for (const key in m.config) {
                if (storeConfig[key] === undefined) {
                    storeConfig[key] = m.config[key];
                }
            }
            if (m.count !== undefined && storeConfig.countEntries === false) {
                delete m.count;
            } else if (
                !m.count &&
        (storeConfig.countEntries === true || m.config.countEntries === true)
            ) {
                m.count = 0;
            }
        }
        log('Finished initial operating on', [type], 'metadata:', m);
    });

    /** @type {Map<string, number>} */
    const dirty = new Map();

    let save_timeout = null;

    /** @type {Map<string, typeof entry_list[number]>} */
    const active = new Map();

    /** @type {Map<string, string>} */
    const cold = new Map();

    const Add_Active = (entry, strict = true) => {
        if (!entry?.id || !(entry?.snaps instanceof Array)) {
            throw new Error('Invalid entry');
        }
        if (active.has(entry.id)) {
            if (strict) {
                throw new Error('Entry already on active list');
            }
            return entry;
        }
        active.set(entry.id, entry);
        entry_list.push(entry);
        return entry;
    };

    const Remove_Active = (entry, strict = true) => {
        try {
            if (!entry?.id || !(entry?.snaps instanceof Array)) {
                throw new Error('Invalid entry');
            }
            const match = active.get(entry.id);
            if (!match) {
                throw new Error('Entry not found in active list');
            }
            const i = entry_list.indexOf(match);
            if (i === -1) {
                throw new Error('Entry found in active list but not entry list');
            }
            entry_list.splice(i, 1);
            return true;
        } catch (err) {
            if (strict) {
                throw err;
            }
            log('[Ignored] Failure to remove entry from active list:', err.message);
            return false;
        }
    };

    const Save_Dirty = async () => {
        save_timeout = null;
        const now = Date.now();
        const to_save = [];
        dirty.forEach((time, id) => {
            if (now - time < (storeConfig.writeDelay || 1000)) {
                return;
            }
            dirty.delete(id);
            let entry = entry_list.find((a) => a.id === id);
            if (!entry) {
                entry = active.get(id);
                log(
                    'Could not find entry on entry_list',
                    entry ? 'but found on active set' : 'and neither active set',
                );
            }
            if (entry) {
                to_save.push(entry);
                return;
            }
            log('Could not find entry of id', id, 'to update (it was dirty)');
        });
        if (to_save.length) {
            await save(...to_save);
        }
    };

    const Set_Dirty = (id, time) => {
        if (!id || dirty.has(id)) {
            return;
        }
        dirty.set(id, time);
        if (!storeConfig?.manualSave && !save_timeout) {
            save_timeout = setTimeout(Save_Dirty, storeConfig.writeDelay || 1000);
        }
    };

    /**
   * Method present on each object used to update selected object keys.
   * @param {Record<string, any>} keyValueRecord
   * @param {boolean} [markDirty=true] Whether or not to add the object to the dirty list to be eventually saved to disk.
   */
    function update(keyValueRecord, markDirty = true) {
    /** @type {typeof entry_list[number]} */ // @ts-ignore
        const entry = this;
        if (!(entry.snaps instanceof Array)) {
            throw new Error('Invalid self');
        }
        if (
            !entry.id &&
      keyValueRecord.id &&
      typeof keyValueRecord.id === 'string'
        ) {
            entry.id = keyValueRecord.id;
        }
        if (!entry.id) {
            throw new Error('Cannot update object without id');
        }
        const last_snap = entry.snaps[entry.snaps.length - 1];
        const now_relative = Date.now() - entry.created;
        /** @type {[string, unknown][]} */
        let snap = [];
        if (last_snap) {
            if (
                last_snap.t > entry.saved &&
        now_relative - last_snap.t < storeConfig.combineLimit
            ) {
                log(
                    'Combining',
                    entry.id,
                    'update with',
                    now_relative - last_snap.t,
                    'elapsed',
                );
            }
            snap = Object.entries(last_snap);
        } else {
            snap = [['t', now_relative]];
        }
        const parent_keys = ['id', 'saved', 'state', 'snaps'];
        const parents_list = parent_keys.flatMap((key) =>
            Object.entries(keyValueRecord).filter(
                (p) => p[0] === key && p[1] !== undefined,
            ),
        );
        const key_values = Object.entries(
            parents_list.length === parent_keys.length && keyValueRecord.state
                ? keyValueRecord.state
                : keyValueRecord,
        ).filter((p) => p[1] !== undefined);
        const updates = [];
        const prop_types = m.prop_types || {};
        const new_props_type = [];
        for (const [key, value] of key_values) {
            if (key === 'id' && (!value || value === entry.id)) {
                continue;
            }
            if (key === 'id' && entry.id && value && value !== entry.id) {
                throw new Error(
                    `Cannot change key ${key} from ${JSON.stringify(
                        entry[key],
                    )} to ${JSON.stringify(value)}`,
                );
            }
            const prop_type = prop_types[key];
            if (
                prop_type === undefined &&
        (value === undefined || value === null || key[0] === '_')
            ) {
                continue;
            }
            if (prop_type === undefined) {
                if (storeConfig.limitState) {
                    throw new Error(
                        `Cannot add property "${key}" to "${type}" on update because strict mode is active`,
                    );
                }
                new_props_type.push([
                    key,
                    value && typeof value === 'object' && value instanceof Array
                        ? 'array'
                        : typeof value,
                ]);
            }
            const index = snap.findIndex(([k]) => k === key);
            if (index !== -1 && value === snap[index][1]) {
                continue;
            }
            if (index !== -1) {
                snap.splice(index, 1);
            }
            if (entry.state[key] === value) {
                continue;
            }
            updates.push([key, value]);
            // @ts-ignore
            entry.state[key] = value;
        }
        if (!updates.length) {
            log('Entry not altered (every key value matches)');
            return entry;
        }
        if (new_props_type.length) {
            log(
                `Object update`,
                `added`,
                new_props_type.length,
                `new properties:`,
                new_props_type.map((a) => a[0]),
            );
            Operate_Metadata((m) => {
                const prop_types = m.prop_types || (m.prop_types = {});
                for (const [key, typeDesc] of new_props_type) {
                    prop_types[key] = typeDesc;
                }
            })
                .then(() => {
                    log(
                        'Updated metadata with new properties:',
                        new_props_type.map((a) => a[0]),
                    );
                })
                .catch((err) => {
                    console.error(
                        'Failed to update metadata with new properties:',
                        new_props_type.map((a) => a[0]),
                        'because of:',
                        err.message,
                    );
                });
        }

        for (const [key, value] of updates) {
            const match = snap.find(([k]) => k === key);
            if (match) {
                match[1] = value;
            } else {
                snap.push([key, value]);
            }
            // @ts-ignore
            entry.state[key] = value;
        }
        if (markDirty && snap.length > 0) {
            Set_Dirty(entry.id, now_relative);
            const ti = snap.findIndex(([k]) => k === 't');
            if (ti === -1) {
                snap.unshift(['t', now_relative]);
            }
            /** @type {any} */
            const snap_obj = Object.fromEntries(snap);
            entry.snaps.push(snap_obj);
        }
        entry.updated = Date.now() - (entry.created || 0);
        return entry;
    }
    async function Reset_File(reason) {
        if (!reason) {
            return;
        }
        log('Resetting file because of:', reason);
        const now = Date.now();
        const date_str = Get_Date_Time_String(now);
        const year_month_folder = `${root}/${date_str.substring(0, '2000-01'.length)}`;
        const stat = await sfs.stat(year_month_folder);
        if (!stat || !stat.isDirectory()) {
            log('Creating store year-month folder:', year_month_folder);
            await sfs.mkdir(year_month_folder, { recursive: true });
        }
        current_time = now;
        current_file = `${year_month_folder}/${date_str
            .substring('2000-00-'.length, '2000-01-01 00:00:00'.length)
            .replace(/\D/g, '-')}.txt`;
        current_count = 0;
        log('Set store file to', current_file);
        const f = await sfs.stat(current_file);
        if (f.isFile()) {
            log('Target file already exists:', current_file);
        } else {
            if (!current_file) {
                throw new Error('Invalid current file');
            }
            if (debug_save) {
                console.log('[storage.js] Appending to', current_file);
            }
            await sfs.appendFile(current_file, `\n`);
        }
    }

    /**
   * @param {...(typeof entry_list[number] | (typeof entry_list[number][]))} args
   */
    async function save(...args) {
        debug_save && console.log('Saving started to', args);
        const now = Date.now();
        if (
            !current_time ||
      now - current_time > 12 * 60 * 60 * 1000 ||
      (storeConfig.maxPerFile && current_count > storeConfig.maxPerFile)
        ) {
            await Reset_File();
        }
        const nodes = args.flat();
        for (const entry of nodes) {
            if (!entry?.id || !entry?.snaps?.length) {
                throw new Error('Cannot save invalid entry: ${JSON.stringify(entry)}');
            }
            entry.snaps = entry.snaps.filter((s) => s.t > entry.saved);
            if (!entry.snaps.length) {
                console.log(`Saving entry with no snapshots: ${entry.id}`);
            }
            entry.saved = now - (entry.created || 0);
            delete entry.file;
            if (!current_file) {
                console.log('Initializing current file for', root);
                const now = Date.now();
                const date_str = Get_Date_Time_String(now);
                const year_month_folder = `${root}/${date_str.substring(
                    0,
                    '2000-01'.length,
                )}`;
                current_file = `${year_month_folder}/${date_str
                    .substring('2000-00-'.length, '2000-01-01 00:00:00'.length)
                    .replace(/\D/g, '-')}.txt`;
            }
            if (!current_file) {
                throw new Error('Invalid current file');
            }
            if (debug_save) {
                console.log('[storage.js] Appending to', current_file);
            }
            await sfs.appendFile(
                current_file,
                `${entry.id}: ${JSON.stringify(entry)}\n`,
            );
            entry.file = current_file;
            current_count++;
            if (storeConfig.maxPerFile && current_count > storeConfig.maxPerFile) {
                await Reset_File();
            }
        }
        return {
            nodes,
            file: current_file,
            count: current_count,
        };
    }

    async function unload(count) {
        if (!(this.list instanceof Array)) {
            throw new Error('Invalid context to unload');
        }
        const slice = [];
        const to_save = [];
        for (let i = Math.min(count, this.list.length) - 1; i >= 0; i--) {
            const entry = this.list[i];
            slice.push(entry);
        }
        for (const entry of slice) {
            Remove_Active(entry, true);
            if (entry.file) {
                cold.set(entry.id, entry.file);
            }
            if (entry.snaps[entry.snaps.length - 1].t > entry.saved) {
                to_save.push(entry);
            }
        }
        if (to_save.length) {
            await save(...to_save);
        }
        return slice;
    }

    /**
   * Finds and loads entries using a query object.
   * @param {number} limit Maximum number of entries returnes
   * @param {Record<string, any>} query
   * @param {boolean} [strict=false]
   * @param {boolean} [markLoaded=true]
   * @returns {Promise<typeof entry_list>}
   */
    async function load(limit, query, strict = false, markLoaded = true) {
        if (!limit || isNaN(limit)) {
            limit = 1;
        } else if (
            storeConfig.maxLoaded &&
      typeof storeConfig.maxLoaded === 'number' &&
      limit > storeConfig.maxLoaded
        ) {
            limit = storeConfig.maxLoaded;
        }
        let year_month_list = [];
        const format = Object.keys(query).sort().join(',');
        if (
            format === 'id' &&
      typeof query.id !== 'object' &&
      active.has(query.id)
        ) {
            return this.list.filter((item) => item.id === query.id);
        }
        if (format === 'id' && typeof query.id !== 'object' && cold.has(query.id)) {
            const file = cold.get(query.id);
            const path = `${root}/${file}`;
            const text = await sfs.readTextFile(path);
            const entry = await Find_Data_File_Entry_By_Id(query.id, text);
            if (!entry) {
                cold.delete(query.id);
                throw new Error(
                    `Failed to find "${query.id}" of type "${type}" in "${file}"`,
                );
            }
            cold.delete(query.id);
            if (markLoaded) {
                Add_Active(entry);
            }
            return [entry];
        }
        if (format === 'id' && typeof query.id !== 'object') {
            if (!year_month_list.length) {
                year_month_list = await Get_Year_Month_List();
            }
            for (const year_month of year_month_list) {
                log('Looking for id', query.id, 'in', year_month);
                const ids = await sfs.readTextFile(`${root}/${year_month}/ids.txt`);
                const i = ids.startsWith(`${query.id}\n`)
                    ? 0
                    : ids.indexOf(`\n${query.id}\n`);
                if (i === -1) {
                    continue;
                }
                const datas = await Get_Data_File_Name_List(year_month);
                for (const file of datas) {
                    log(
                        'Looking for id',
                        query.id,
                        'in',
                        `./data/${type}/${year_month}/${file}`,
                    );
                    const text = await sfs.readTextFile(`${root}/${year_month}/${file}`);
                    if (!text || text.length < query.id.length) {
                        continue;
                    }
                    if (!file.endsWith('.txt')) {
                        throw new Error(`File "${file}" is not a text file`);
                    }
                    const entry = await Find_Data_File_Entry_By_Id(query.id, text);
                    if (!entry) {
                        continue;
                    }
                    if (markLoaded) {
                        Add_Active(entry);
                    }
                    return [entry];
                }
            }
            if (strict) {
                throw new Error(`Failed to find "${query.id}" of type "${type}"`);
            }
            return [];
        }
        const is_fetched = false;
        let c = 0;
        const list = [];
        year_month_list = await Get_Year_Month_List();
        let data_file_name_list = [];
        let entries = [...this.list].reverse();
        const set = new Set();
        while (c < limit) {
            if (entries.length) {
                const entry = entries.shift();
                const state = entry.state;
                if (
                    state &&
          !set.has(entry.id) &&
          Object.entries(query).every(
              ([key, value]) =>
                  (key === 'id' &&
                (value === undefined ||
                  value === null ||
                  (typeof value === 'string' && value === entry.id) ||
                  (value &&
                    value instanceof Array &&
                    value.includes(entry.id)))) ||
              value === undefined ||
              (value === null && state[key] === undefined) ||
              (value === undefined && state[key] === null) ||
              (value === true && state[key] === 1) ||
              (value === 1 && state[key] === true) ||
              (value === false && state[key] === 0) ||
              (value === 0 && state[key] === false) ||
              state[key] === value ||
              (value &&
                typeof value === 'object' && // @ts-ignore
                value instanceof Array && // @ts-ignore
                value.includes(state[key])),
          )
                ) {
                    set.add(state.id);
                    list.push(state);
                    if (is_fetched && markLoaded) {
                        Add_Active(entry);
                    }
                    c++;
                }
                continue;
            }
            if (!data_file_name_list.length) {
                const year_month = year_month_list.shift();
                if (!year_month) {
                    break;
                }
                const names = await Get_Data_File_Name_List(year_month);
                data_file_name_list = names.map((f) => `${year_month}/${f}`);
                continue;
            }
            const file = data_file_name_list.shift();
            if (!file) {
                break;
            }
            const text = await sfs.readTextFile(`${root}/${file}`);
            entries = await Get_Data_File_Entries(text, file);
        }
        if (strict && !list.length) {
            throw new Error(
                `Failed to find entry of type "${type}" with query "${JSON.stringify(
                    query,
                )}"`,
            );
        }
        if (storeConfig.maxLoaded && storeConfig.maxLoaded < this.list.length) {
            this.unload(this.list.length - storeConfig.maxLoaded);
        }
        return list;
    }

    /**
   * @param {T} state The state of the object to create
   * @param {boolean} [markDirty=true] Whether or not to include the element in the dirty list.
   * @param {boolean} [includeActive=true] Whether or not to add the element in the active list.
   * @param {boolean} [expandUndef=true] Whether to expand the state by ádding empty typed values from prop types.
   */
    async function create(
        state,
        markDirty = true,
        includeActive = true,
        expandUndef = true,
    ) {
        log('Creating object with state:', state);
        /** @type {any} */
        const any = !state || typeof state !== 'object' ? {} : state;

        /** @type {Record<string, string>} */
        const prop_types = m.prop_types || {};
        const new_props_type = [];
        const keys = new Set([...Object.keys(any), ...Object.keys(prop_types)]);

        for (const key of keys) {
            const value = any[key];
            const prop_type = prop_types[key];
            if (
                prop_type !== undefined ||
        value === undefined ||
        value === null ||
        key[0] === '_'
            ) {
                continue;
            }
            if (storeConfig.limitState) {
                throw new Error(
                    `Cannot add property "${key}" to "${type}" on create because strict mode is active`,
                );
            }
            new_props_type.push([
                key,
                value && typeof value === 'object' && value instanceof Array
                    ? 'array'
                    : typeof value,
            ]);
        }

        for (const key of keys) {
            const value = any[key];
            const prop_type = prop_types[key];
            if (value === undefined && expandUndef && prop_type) {
                any[key] = {
                    string: '',
                    number: 0,
                    boolean: false,
                    array: [],
                    object: {},
                }[prop_type];
            }
            if (typeof value === 'function') {
                log(`Unexpected function as value for state property "${key}"`, value);
            }
        }
        const { prevId } = await Operate_Metadata((m) => {
            if (new_props_type.length) {
                log(
                    `Object create`,
                    `added`,
                    new_props_type.length,
                    `new properties:`,
                    new_props_type.map((a) => a[0]),
                );
                const prop_types = m.prop_types || (m.prop_types = {});
                for (const [key, typeDesc] of new_props_type) {
                    prop_types[key] = typeDesc;
                }
            }
            if (typeof m.count === 'number') {
                m.count++;
            }
            if (state.id) {
                m.prevId = state.id;
            } else {
                const num = m.nextNum || 0;
                m.nextNum = num + 1;
                const num_str = num.toString();
                if (m.prevId && num_str.length > m.prevId.length - 2) {
                    m.prevId = `${m.prevId.replace(/\d/g, '0')}0`;
                }
                m.prevId = `${type[0].toLowerCase()}-${num_str.padStart(
                    (m.prevId?.length || 5) - 2,
                    '0',
                )}`;
            }
        });
        if (markDirty && !dirty.has(prevId)) {
            Set_Dirty(prevId, Date.now());
        }
        const entry = {
            id: prevId,
            saved: 0,
            state: any,
            file: '',
            created: Date.now(),
            updated: 0,
            snaps: [{ t: 1 }],
            update,
        };
        if (entry.snaps[0].id) {
            delete entry.snaps[0].id;
        }
        if (entry.state.id === entry.id) {
            delete entry.state.id;
        }
        if (includeActive) {
            Add_Active(entry);
        }
        return entry;
    }
    async function Get_Year_Month_List() {
        const nodes = await sfs.readdir(root);
        return nodes
            .filter((f) => f.length === '2000-01'.length && /^\d{4}-\d{2}$/.test(f))
            .sort()
            .reverse();
    }
    async function Get_Data_File_Entries(text, file = '') {
        return text
            .split('\n')
            .reverse()
            .flatMap((line, k, arr) => {
                const i = line.indexOf(`: {`);
                if (i === -1) {
                    return [];
                }
                const id = line.substring(0, i).trim();
                const j = line.lastIndexOf('}');
                if (j === -1) {
                    return [];
                }
                try {
                    const json = line.substring(
                        i + 1 + id.length + 2,
                        j === -1 ? line.indexOf('}', i + 1) : j + 1,
                    );
                    const obj = JSON.parse(json);
                    if (!obj.id) {
                        obj.id = id;
                    }
                    return [obj];
                } catch (err) {
                    console.error(
                        'Failed to parse JSON on line',
                        arr.length - k,
                        'of',
                        file,
                        'because of:',
                        err.message,
                    );
                    return [];
                }
            });
    }
    async function Find_Data_File_Entry_By_Id(id, text) {
        const i = text.startsWith(`${id}: {`) ? 0 : text.indexOf(`\n${id}: {`);
        if (i === -1) {
            return;
        }
        const j = text.indexOf('}\n', i + 1);
        const json = text.substring(
            i + 1 + id.length + 2,
            j === -1 ? text.indexOf('}', i + 1) : j + 1,
        );
        const obj = JSON.parse(json);
        if (!obj.id) {
            obj.id = id;
        }
        return obj;
    }
    async function Get_Data_File_Name_List(year_month) {
        const nodes = await sfs.readdir(`${root}/${year_month}`);
        return nodes
            .filter(
                (f) =>
                    f.length >= 'dd-hh-mm-ss'.length &&
          f.includes('.') &&
          /^\d{2}-\d{2}-\d{2}-\d{2}\./.test(f),
            )
            .sort()
            .reverse();
    }
    const store_obj = {
        metadata: Operate_Metadata,
        root,
        list: entry_list,
        load,
        unload,
        create,
        setLimitState(value) {
            storeConfig.limitState = value;
            return this;
        },
    };
    return store_obj;
}
