import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';

describe('Game_Tick', () => {
    let mod;

    beforeAll(async () => {
        mod = await import('../../lib/Game_Tick.js');
    });

    beforeEach(() => {
        jest.useFakeTimers();
        mod.Stop();
    });

    afterEach(() => {
        mod.Stop();
        jest.useRealTimers();
    });

    it('should start and call registered handler at 50ms intervals', () => {
        const handler = jest.fn();
        mod.Register(handler);
        mod.Start();

        jest.advanceTimersByTime(50);
        expect(handler).toHaveBeenCalledTimes(1);

        jest.advanceTimersByTime(50);
        expect(handler).toHaveBeenCalledTimes(2);

        jest.advanceTimersByTime(100);
        expect(handler).toHaveBeenCalledTimes(4);
    });

    it('should pass the current tick number to the handler', () => {
        const received_ticks = [];
        mod.Register((tick) => { received_ticks.push(tick); });
        mod.Start();

        jest.advanceTimersByTime(200); // 4 ticks
        expect(received_ticks).toEqual([1, 2, 3, 4]);
    });

    it('should support multiple registered handlers', () => {
        const handler1 = jest.fn();
        const handler2 = jest.fn();
        mod.Register(handler1);
        mod.Register(handler2);
        mod.Start();

        jest.advanceTimersByTime(50);
        expect(handler1).toHaveBeenCalledTimes(1);
        expect(handler2).toHaveBeenCalledTimes(1);
    });

    it('should stop firing handlers after Stop() is called', () => {
        const handler = jest.fn();
        mod.Register(handler);
        mod.Start();

        jest.advanceTimersByTime(100); // 2 ticks
        expect(handler).toHaveBeenCalledTimes(2);

        mod.Stop();
        jest.advanceTimersByTime(200); // should not fire
        expect(handler).toHaveBeenCalledTimes(2);
    });

    it('should return 0 before Start()', () => {
        expect(mod.Get_Current_Tick()).toBe(0);
    });

    it('should return the correct tick number', () => {
        mod.Start();
        jest.advanceTimersByTime(150);
        expect(mod.Get_Current_Tick()).toBe(3);
        mod.Stop();
    });

    it('should not throw if Stopped without Start', () => {
        expect(() => mod.Stop()).not.toThrow();
    });

    it('should not throw if Start is called twice', () => {
        mod.Start();
        expect(() => mod.Start()).not.toThrow();
        mod.Stop();
    });
});
