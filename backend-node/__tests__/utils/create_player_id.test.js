import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { Create_Player_Id, expected_player_id_length } from '../../utils/create_player_id.js';

describe('Create_Player_Id', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('should have the correct expected length constant', () => {
        expect(expected_player_id_length).toBe(12);
    });

    it('should return a string of the correct length', () => {
        jest.setSystemTime(new Date('2024-06-15'));
        jest.spyOn(Math, 'random').mockReturnValue(0.5);

        const id = Create_Player_Id();
        expect(id).toHaveLength(12);
    });

    it('should start with month pair from the date', () => {
        jest.setSystemTime(new Date('2024-03-15'));
        jest.spyOn(Math, 'random').mockReturnValue(0.5);

        const id = Create_Player_Id();
        expect(id.startsWith('03')).toBe(true);
    });

    it('should contain the last digit of the year', () => {
        jest.setSystemTime(new Date('2024-06-15'));
        jest.spyOn(Math, 'random').mockReturnValue(0.5);

        const id = Create_Player_Id();
        expect(id.charAt(2)).toBe('4');
    });

    it('should generate different ids for different random values', () => {
        jest.setSystemTime(new Date('2024-06-15'));

        jest.spyOn(Math, 'random').mockReturnValueOnce(0.1);
        const id1 = Create_Player_Id();

        jest.spyOn(Math, 'random').mockReturnValueOnce(0.9);
        const id2 = Create_Player_Id();

        expect(id1).not.toBe(id2);
    });
});
