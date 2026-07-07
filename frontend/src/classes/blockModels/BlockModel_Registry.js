// SECTION: Block Model Registry
// Manages lazy loading and caching of block model JSON files.
// Supports bracket notation (registry[name]) for compatibility with
// BlockModel_Loader.

class BlockModel_Registry {

    constructor() {
        // Raw store for bracket access
        this._data = {};
    }

    // Bracket access: registry[name]
    get [Symbol.for('nodejs.util.inspect.custom')]() { return undefined; }

    has(name) {
        return name in this._data;
    }

    // Used by BlockModel_Loader: registry[name] or registry[parent_name]
    get(name) {
        return this._data[name] || null;
    }

    set(name, model) {
        this._data[name] = model;
    }

    // Async load a single model from the server.
    async Load(name) {
        if (this._data[name]) {
            return this._data[name];
        }

        const p      = window.location.pathname;
        const prefix = p.substring(0, p.indexOf('/3D-Redstone-Simulator/'))
            + '/3D-Redstone-Simulator/frontend';
        const base   = `${prefix}/static/block-models/`;

        try {
            const resp = await fetch(`${base}${name}.json`);
            if (!resp.ok) {
                return null;
            }
            const model = await resp.json();
            this._data[name] = model;
            return model;
        } catch {
            return null;
        }
    }

    // Get all entries for iteration.
    Entries() {
        return Object.entries(this._data);
    }

    Size() {
        return Object.keys(this._data).length;
    }

}

// Proxy to support bracket notation: registry[name] → registry.get(name)
function Create_Registry() {
    const registry = new BlockModel_Registry();
    return new Proxy(registry, {
        get(target, prop) {
            if (prop === '__is_proxy') return true;
            if (prop === 'get') return target.get.bind(target);
            if (prop === 'set') return target.set.bind(target);
            if (prop === 'has') return target.has.bind(target);
            if (prop === 'Load') return target.Load.bind(target);
            if (prop === 'Entries') return target.Entries.bind(target);
            if (prop === 'Size') return target.Size.bind(target);
            if (typeof prop === 'string' && prop in target._data) {
                return target._data[prop];
            }
            return target[prop];
        },
        set(target, prop, value) {
            if (typeof prop === 'string') {
                target._data[prop] = value;
                return true;
            }
            return false;
        },
    });
}

let S_INSTANCE = null;

export function Get_Registry() {
    if (!S_INSTANCE) {
        S_INSTANCE = Create_Registry();
    }
    return S_INSTANCE;
}

export default Get_Registry;
