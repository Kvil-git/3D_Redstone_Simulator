import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { Apply_Event_On_Entity_Data, Create_Entity_Pair } from '../../../lib/entities/entity_utils.js';

describe('Apply_Event_On_Entity_Data', () => {
    it('should add event to entity events array', () => {
        const entity = { id: 'e1' };
        const event = { key: 'health', value: 100, time: Date.now() };
        Apply_Event_On_Entity_Data(entity, event);
        expect(entity.events).toHaveLength(1);
        expect(entity.events[0]).toEqual(event);
    });

    it('should set the value on the entity', () => {
        const entity = { id: 'e1' };
        Apply_Event_On_Entity_Data(entity, { key: 'health', value: 100, time: 1 });
        expect(entity.health).toBe(100);
    });

    it('should delete the key when value is null', () => {
        const entity = { id: 'e1', health: 100 };
        Apply_Event_On_Entity_Data(entity, { key: 'health', value: null, time: 1 });
        expect(entity.health).toBeUndefined();
    });

    it('should delete the key when value is undefined', () => {
        const entity = { id: 'e1', health: 100 };
        Apply_Event_On_Entity_Data(entity, { key: 'health', value: undefined, time: 1 });
        expect(entity.health).toBeUndefined();
    });

    it('should delete the key when value is empty string', () => {
        const entity = { id: 'e1', health: 100 };
        Apply_Event_On_Entity_Data(entity, { key: 'health', value: '', time: 1 });
        expect(entity.health).toBeUndefined();
    });

    it('should delete the key when value is empty array', () => {
        const entity = { id: 'e1', items: [1, 2] };
        Apply_Event_On_Entity_Data(entity, { key: 'items', value: [], time: 1 });
        expect(entity.items).toBeUndefined();
    });

    it('should throw on missing id', () => {
        expect(() => {
            Apply_Event_On_Entity_Data({}, { key: 'health', value: 100, time: 1 });
        }).toThrow('Invalid event update');
    });

    it('should throw on reserved key "id"', () => {
        expect(() => {
            Apply_Event_On_Entity_Data({ id: 'e1' }, { key: 'id', value: 'e2', time: 1 });
        }).toThrow('Invalid event update');
    });

    it('should throw on missing key', () => {
        expect(() => {
            Apply_Event_On_Entity_Data({ id: 'e1' }, { value: 100, time: 1 });
        }).toThrow('Invalid event update');
    });

    it('should throw on missing time', () => {
        expect(() => {
            Apply_Event_On_Entity_Data({ id: 'e1' }, { key: 'health', value: 100 });
        }).toThrow('Invalid event update');
    });

    it('should initialize events array if missing', () => {
        const entity = { id: 'e1' };
        Apply_Event_On_Entity_Data(entity, { key: 'health', value: 100, time: 1 });
        expect(entity.events).toBeInstanceOf(Array);
    });

    it('should return the entity object', () => {
        const entity = { id: 'e1' };
        const result = Apply_Event_On_Entity_Data(entity, { key: 'health', value: 100, time: 1 });
        expect(result).toBe(entity);
    });
});

describe('Create_Entity_Pair', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('should return an object with id and section', () => {
        jest.setSystemTime(new Date('2024-06-15'));
        jest.spyOn(Math, 'random').mockReturnValue(0.5);

        const result = Create_Entity_Pair({});
        expect(result).toHaveProperty('id');
        expect(result).toHaveProperty('section');
    });

    it('should generate 3-char section codes', () => {
        const result = Create_Entity_Pair({ x: 100, y: 200, z: 300 });
        expect(result.section).toHaveLength(3);
        expect(result.section).toMatch(/^[a-z]{3}$/);
    });

    it('should use provided section if valid', () => {
        const result = Create_Entity_Pair({ section: 'abc' });
        expect(result.section).toBe('abc');
    });

    it('should use section from pose array elements', () => {
        const result = Create_Entity_Pair({ pose: [100, 200, 300] });
        expect(result.section).toHaveLength(3);
        expect(result.section).toMatch(/^[a-z]{3}$/);
    });
});
