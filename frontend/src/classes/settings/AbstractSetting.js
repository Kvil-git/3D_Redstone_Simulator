/*
 * AbstractSetting
 *
 * Primitive settings class that other objects can subscribe to for
 * change notifications.
 *
 * Usage:
 *     (Some Setting class).Attach(this, 'jumpKey');
 *     When the value of the setting changes, so will the object's
 *     jumpKey property. If a function is passed as second parameter
 *     to Attach, each change will call that function with the new
 *     value.
 */

// CLASS DEFINITIONS

/**
 * Defines a primitive 'Settings' class that other objects can
 * subscribe for changes.
 */
export default class AbstractSetting {
    /**
     * @param {any} value
     * @param {(any) => any} [processFunc] Optional function to
     *     overwrite a value change.
     */
    constructor(value, processFunc) {
        const listeners = [];

        Object.defineProperty(this, 'value', {
            get: () => value,
            set: (v) => {
                if (v === value) {
                    return;
                }
                if (processFunc) {
                    v = processFunc(v);
                }
                if (typeof v !== typeof value) {
                    console.warn(
                        'Unexpected setting value type change: '
                        + `Original was '${typeof value}', `
                        + `new is "${typeof v}"`,
                    );
                }
                listeners.forEach(f => f(v));
                value = v;
            },
        });

        /** @type {any} */
        this.value;

        this.Add_Listener = function (fn) {
            return listeners.push(fn);
        };

        this.Remove_Listener = function (fn) {
            const index = listeners.indexOf(fn);
            if (index === -1) {
                return false;
            }
            return listeners.splice(index, 1);
        };

        this.Dispose = function () {
            listeners.length = 0;
        };
    }

    /**
     * Subscribe a callback to value changes.
     * @param {Function} fn
     * @returns {boolean}
     */
    Attach(f) {
        if (!(f instanceof Function)) {
            console.warn('Unhandled parameter types');
            return false;
        }
        this.Add_Listener(f);
        return true;
    }

    /**
     * Bind a setting to an object property so the property stays
     * in sync with the setting value.
     * @param {any} obj Object in which the property exists
     * @param {string} key The property key in the object
     * @returns {boolean}
     */
    Attach_On_Property(obj, key) {
        if (obj[key] !== this.value) {
            obj[key] = this.value;
        }
        this.Attach(this._Setter_Function.bind(this, obj, key));
        return true;
    }

    /**
     * Unsubscribe a callback.
     * @param {Function} fn
     */
    Detach(fn) {
        if (!this.Remove_Listener(fn)) {
            console.warn('Could not find function on listeners');
        }
    }

    /**
     * Internal helper – set an object property to match the setting
     * value.
     * @param {any} obj
     * @param {string} key
     * @param {any} newValue
     * @returns {any}
     */
    _Setter_Function(obj, key, newValue) {
        return (obj[key] = newValue);
    }
}
