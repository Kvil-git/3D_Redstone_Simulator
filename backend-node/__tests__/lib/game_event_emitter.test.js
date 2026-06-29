import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { GameEventEmitter } from '../../lib/GameEventEmitter.js';

function clear_Listeners() {
    for (const kind of Object.keys(GameEventEmitter.listeners)) {
        for (const target of Object.keys(GameEventEmitter.listeners[kind])) {
            delete GameEventEmitter.listeners[kind][target];
        }
    }
}

describe('GameEventEmitter', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
        clear_Listeners();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('on / off', () => {
        it('should register a callback with a section target', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.on('message', 'abc', callback);
            expect(contexts).toHaveLength(1);
            expect(contexts[0].kind).toBe('message');
            expect(contexts[0].target).toBe('abc');
        });

        it('should register and then dispatch to that callback', () => {
            const callback = jest.fn();
            GameEventEmitter.on('message', 'abc', callback);
            GameEventEmitter.dispatch('message', 'abc', 'data');
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it('should unregister a previously registered callback', () => {
            const callback = jest.fn();
            GameEventEmitter.on('message', 'abc', callback);
            GameEventEmitter.off('message', 'abc', callback);
            GameEventEmitter.dispatch('message', 'abc', 'data');
            expect(callback).not.toHaveBeenCalled();
        });

        it('should do nothing when unregistering a non-existent callback', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.off('message', 'abc', callback);
            expect(contexts).toHaveLength(0);
        });

        it('should handle multiple callbacks for the same target', () => {
            const cb1 = jest.fn();
            const cb2 = jest.fn();
            GameEventEmitter.on('message', 'abc', cb1);
            GameEventEmitter.on('message', 'abc', cb2);
            GameEventEmitter.dispatch('message', 'abc', 'data');
            expect(cb1).toHaveBeenCalledTimes(1);
            expect(cb2).toHaveBeenCalledTimes(1);
        });

        it('should throw on invalid kind', () => {
            expect(() => {
                GameEventEmitter.on('invalid', 'abc', jest.fn());
            }).toThrow('Invalid type');
        });

        it('should throw on invalid target', () => {
            expect(() => {
                GameEventEmitter.on('message', '!!!!', jest.fn());
            }).toThrow('Invalid id format');
        });

        it('should handle array of kinds', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.on(['message', 'action'], 'abc', callback);
            expect(contexts).toHaveLength(2);
        });

        it('should handle array of places', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.on('message', ['abc', 'def'], callback);
            expect(contexts).toHaveLength(2);
        });

        it('should register by chunk id', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.on('chunk', 'c1/2/3', callback);
            expect(contexts).toHaveLength(1);
        });

        it('should register by position coordinates string', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.on('entity', '1,2,3', callback);
            expect(contexts).toHaveLength(1);
        });

        it('should register by coordinate array (3 elements)', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.on('entity', [1, 2, 3], callback);
            expect(contexts).toHaveLength(1);
        });

        it('should register by coordinate array (4 elements = sphere)', () => {
            const callback = jest.fn();
            const contexts = GameEventEmitter.on('entity', [10, 20, 30, 5], callback);
            expect(contexts).toHaveLength(1);
        });
    });

    describe('dispatch', () => {
        it('should call registered callbacks with data and context', () => {
            const callback = jest.fn();
            GameEventEmitter.on('message', 'abc', callback);
            GameEventEmitter.dispatch('message', 'abc', { hello: 'world' });
            expect(callback).toHaveBeenCalledWith(
                { hello: 'world' },
                expect.objectContaining({ kind: 'message', target: 'abc' }),
            );
        });

        it('should return true if a callback returns true', () => {
            const callback = jest.fn().mockReturnValue(true);
            GameEventEmitter.on('message', 'abc', callback);
            const result = GameEventEmitter.dispatch('message', 'abc', {});
            expect(result).toBe(true);
        });

        it('should stop callback from future dispatches when it returns false', () => {
            const callback = jest.fn().mockReturnValue(false);
            GameEventEmitter.on('message', 'abc', callback);
            const result1 = GameEventEmitter.dispatch('message', 'abc', {});
            const result2 = GameEventEmitter.dispatch('message', 'abc', {});
            expect(callback).toHaveBeenCalledTimes(1);
            expect(result1).toBe(false);
            expect(result2).toBe(false);
        });

        it('should return false for unregistered kind', () => {
            const result = GameEventEmitter.dispatch('nonexistent', 'abc', {});
            expect(result).toBe(false);
        });

        it('should handle dispatch to multiple targets', () => {
            const cb1 = jest.fn();
            const cb2 = jest.fn();
            GameEventEmitter.on('message', 'abc', cb1);
            GameEventEmitter.on('message', 'def', cb2);
            GameEventEmitter.dispatch('message', ['abc', 'def'], {});
            expect(cb1).toHaveBeenCalled();
            expect(cb2).toHaveBeenCalled();
        });

        it('should catch and rethrow callback errors', () => {
            const callback = jest.fn().mockImplementation(() => {
                throw new Error('callback error');
            });
            GameEventEmitter.on('message', 'abc', callback);
            expect(() => {
                GameEventEmitter.dispatch('message', 'abc', {});
            }).toThrow('callback error');
        });
    });

    describe('getListenersArray', () => {
        it('should return the listeners array for a valid kind and target', () => {
            const callback = jest.fn();
            GameEventEmitter.on('message', 'abc', callback);
            const arr = GameEventEmitter.getListenersArray('message', 'abc');
            expect(arr).toHaveLength(1);
            expect(arr[0].callback).toBe(callback);
        });

        it('should throw for invalid kind', () => {
            expect(() => {
                GameEventEmitter.getListenersArray('invalid', 'abc');
            }).toThrow('Invalid kind or target');
        });
    });
});
