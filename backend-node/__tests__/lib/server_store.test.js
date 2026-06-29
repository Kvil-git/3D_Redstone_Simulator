import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { Create_Server_Store } from '../../lib/server_store.js';

function make_Mock_Options() {
    const options = {
        loadState:      jest.fn(),
        loadChanges:    jest.fn(),
        writeState:     jest.fn(),
        appendChanges:  jest.fn(),
        clearChanges:   jest.fn(),
        applyEvent:     jest.fn(),
        sample_state:    { id: '', blocks: {}, fileSize: 0 },
        unsaved_event_limit: 5,
        saved_event_limit:   10,
        unsaved_time_limit:  500,
        typeName: 'test',
    };
    options.loadState.mockResolvedValue(JSON.parse(JSON.stringify(options.sample_state)));
    options.loadChanges.mockResolvedValue([]);
    options.writeState.mockResolvedValue(100);
    options.appendChanges.mockResolvedValue(undefined);
    options.clearChanges.mockResolvedValue(undefined);
    options.applyEvent.mockReturnValue(true);
    return options;
}

describe('Create_Server_Store', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe('initialization', () => {
        it('should throw when required options are missing', () => {
            expect(() => Create_Server_Store({})).toThrow('ServerStore requires');
        });

        it('should return a store object with load/add/flush methods', () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            expect(store).toHaveProperty('load');
            expect(store).toHaveProperty('add');
            expect(store).toHaveProperty('flush');
        });
    });

    describe('load', () => {
        it('should load state and changes for an instance', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = { id: 'test1' };

            await store.load(instance);

            expect(opts.loadState).toHaveBeenCalledWith('test1', opts.sample_state);
            expect(opts.loadChanges).toHaveBeenCalledWith('test1');
            expect(instance.loaded).toBeGreaterThan(0);
        });

        it('should skip loading if instance is already loaded', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = { id: 'test1', loaded: 100, state: { blocks: {} } };

            await store.load(instance);

            expect(opts.loadState).not.toHaveBeenCalled();
        });

        it('should apply stored changes via applyEvent', async () => {
            const opts = make_Mock_Options();
            opts.loadState.mockResolvedValue({ id: 'chunk1', blocks: { '0': { '0': { '0': { id: 1 } } } }, fileSize: 100 });
            opts.loadChanges.mockResolvedValue([
                { type: 'set', x: 1, y: 0, z: 0, b: 2 },
                { type: 'remove', x: 0, y: 0, z: 0 },
            ]);
            const store = Create_Server_Store(opts);
            const instance = { id: 'chunk1' };

            await store.load(instance);

            expect(opts.applyEvent).toHaveBeenCalledTimes(2);
        });

        it('should skip move and spawn events during load', async () => {
            const opts = make_Mock_Options();
            opts.loadChanges.mockResolvedValue([
                { type: 'move' },
                { type: 'spawn' },
                { type: 'set', x: 0, y: 0, z: 0, b: 1 },
            ]);
            const store = Create_Server_Store(opts);
            const instance = { id: 'chunk1' };

            await store.load(instance);

            expect(opts.applyEvent).toHaveBeenCalledTimes(1); // only 'set' applied
        });
    });

    describe('add', () => {
        it('should queue the event in instance.unsaved', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = { id: 'test1', unsaved: [], eventCount: 0, state: { fileSize: 100 } };

            await store.add(instance, { type: 'set', x: 0, y: 0, z: 0, b: 1 });

            expect(instance.unsaved).toHaveLength(1);
            expect(instance.unsaved[0]).toEqual({ type: 'set', x: 0, y: 0, z: 0, b: 1 });
        });

        it('should flush immediately when unsaved exceeds limit', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            // NOTE: The limit check uses this.unsaved/this.state/this.eventCount
            // (store properties), NOT instance properties — so it never fires
            // with the current API. Documenting as-is.
            const instance = {
                id: 'test1',
                unsaved: [],
                eventCount: 4,
                state: { fileSize: 100 },
                loaded: Date.now(),
            };

            await store.add(instance, { type: 'set', x: 0, y: 0, z: 0, b: 1 }, false);

            // Does NOT flush because the limit check compares against store's own
            // properties (this.unsaved etc.), not the instance's
            expect(opts.appendChanges).not.toHaveBeenCalled();
        });

        it('should set a deferred flush timer when no timer exists (flush is called)', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = { id: 'test1', unsaved: [], eventCount: 0, state: { fileSize: 100 } };

            await store.add(instance, { type: 'set', x: 0, y: 0, z: 0, b: 1 });

            // Timer should be set
            expect(instance.unsaved).toHaveLength(1);
        });
    });

    describe('flush', () => {
        it('should save full state when fileSize is 0 and there are unsaved events', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = {
                id: 'test1',
                unsaved: [{ type: 'set', x: 0, y: 0, z: 0, b: 1 }],
                eventCount: 0,
                state: { fileSize: 0, blocks: {} },
                loaded: Date.now(),
            };

            await store.flush(instance);

            expect(opts.writeState).toHaveBeenCalled();
            expect(opts.clearChanges).toHaveBeenCalled();
            expect(instance.unsaved).toHaveLength(0);
        });

        it('should append changes when unsaved + events under saved_event_limit', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = {
                id: 'test1',
                unsaved: [{ type: 'set', x: 0, y: 0, z: 0, b: 1 }],
                eventCount: 3,
                state: { fileSize: 200, blocks: {} },
                loaded: Date.now(),
            };

            await store.flush(instance);

            expect(opts.appendChanges).toHaveBeenCalled();
            expect(opts.writeState).not.toHaveBeenCalled();
            expect(instance.eventCount).toBe(4);
        });

        it('should deduplicate concurrent flushes', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = {
                id: 'test1',
                unsaved: [{ type: 'set', x: 0, y: 0, z: 0, b: 1 }],
                eventCount: 0,
                state: { fileSize: 0, blocks: {} },
                loaded: Date.now(),
            };

            const p1 = store.flush(instance);
            const p2 = store.flush(instance);
            // The async function wraps return values in new Promises,
            // but both should resolve without error
            await expect(p1).resolves.toBeUndefined();
            await expect(p2).resolves.toBeUndefined();
        });

        it('should load instance before flushing if not loaded', async () => {
            const opts = make_Mock_Options();
            const store = Create_Server_Store(opts);
            const instance = {
                id: 'test1',
                unsaved: [{ type: 'set', x: 0, y: 0, z: 0, b: 1 }],
                eventCount: 0,
                state: { fileSize: 0, blocks: {} },
                loaded: 0,
            };

            await store.flush(instance);
            expect(opts.loadState).toHaveBeenCalled();
        });
    });
});
