import { describe, it, expect } from '@jest/globals';
import { Set_Global } from '../../src/utils/g.js';

describe('Set_Global', () => {
    beforeEach(() => {
        delete window.testKey;
    });

    it('should store the value on window', () => {
        Set_Global('testKey', 'storedValue');
        expect(window.testKey).toBe('storedValue');
    });

    it('should store any type of value on window', () => {
        const obj = { a: 1 };
        Set_Global('objKey', obj);
        expect(window.objKey).toBe(obj);

        Set_Global('numKey', 42);
        expect(window.numKey).toBe(42);

        Set_Global('nullKey', null);
        expect(window.nullKey).toBeNull();
    });

    it('should return the assigned value', () => {
        const result = Set_Global('testKey', 'returnValue');
        expect(result).toBe('returnValue');
    });

    it('should overwrite an existing window property', () => {
        window.testKey = 'oldValue';
        Set_Global('testKey', 'newValue');
        expect(window.testKey).toBe('newValue');
    });
});
