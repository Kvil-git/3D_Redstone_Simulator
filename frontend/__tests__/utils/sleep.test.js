import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { Sleep } from '../../src/utils/sleep.js';

describe('Sleep', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('should return a promise', () => {
        const result = Sleep(100);
        expect(result).toBeInstanceOf(Promise);
    });

    it('should resolve after the given time', () => {
        const promise = Sleep(100);
        jest.advanceTimersByTime(100);
        return expect(promise).resolves.toBeUndefined();
    });

    it('should not resolve before the given time', () => {
        const spy = jest.fn();
        Sleep(100).then(spy);
        jest.advanceTimersByTime(99);
        expect(spy).not.toHaveBeenCalled();
    });

    it('should use default of 100ms when no argument is provided', () => {
        const promise = Sleep();
        jest.advanceTimersByTime(99);
        const notYet = jest.fn();
        promise.then(notYet);
        jest.advanceTimersByTime(1);
        return expect(promise).resolves.toBeUndefined();
    });
});
