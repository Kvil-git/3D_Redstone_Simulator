import { describe, it, expect } from '@jest/globals';

import {
    Get_Component_Type,
    Is_Redstone_Component,
    Is_Power_Source,
    Is_Directional,
    COMPONENT_WIRE,
    COMPONENT_TORCH,
    COMPONENT_REPEATER,
    COMPONENT_COMPARATOR,
    COMPONENT_LAMP,
    COMPONENT_LEVER,
    COMPONENT_SOURCE_BLOCK,
} from '../../lib/Redstone_Component_Types.js';

describe('Get_Component_Type', () => {
    it('should return COMPONENT_WIRE for block ID 24', () => {
        expect(Get_Component_Type(24)).toBe(COMPONENT_WIRE);
    });

    it('should return COMPONENT_TORCH for block ID 25', () => {
        expect(Get_Component_Type(25)).toBe(COMPONENT_TORCH);
    });

    it('should return COMPONENT_REPEATER for block ID 26', () => {
        expect(Get_Component_Type(26)).toBe(COMPONENT_REPEATER);
    });

    it('should return COMPONENT_COMPARATOR for block ID 27', () => {
        expect(Get_Component_Type(27)).toBe(COMPONENT_COMPARATOR);
    });

    it('should return COMPONENT_SOURCE_BLOCK for block ID 28', () => {
        expect(Get_Component_Type(28)).toBe(COMPONENT_SOURCE_BLOCK);
    });

    it('should return COMPONENT_LAMP for block ID 29', () => {
        expect(Get_Component_Type(29)).toBe(COMPONENT_LAMP);
    });

    it('should return COMPONENT_LEVER for block ID 30', () => {
        expect(Get_Component_Type(30)).toBe(COMPONENT_LEVER);
    });

    it('should return null for non-redstone block IDs', () => {
        expect(Get_Component_Type(1)).toBeNull();
        expect(Get_Component_Type(5)).toBeNull();
        expect(Get_Component_Type(23)).toBeNull();
    });

    it('should return null for unknown IDs', () => {
        expect(Get_Component_Type(9999)).toBeNull();
        expect(Get_Component_Type(-1)).toBeNull();
        expect(Get_Component_Type(0)).toBeNull();
    });

    it('should return null for null or undefined', () => {
        expect(Get_Component_Type(null)).toBeNull();
        expect(Get_Component_Type(undefined)).toBeNull();
    });
});

describe('Is_Redstone_Component', () => {
    it('should return true for all redstone block IDs', () => {
        expect(Is_Redstone_Component(24)).toBe(true);
        expect(Is_Redstone_Component(25)).toBe(true);
        expect(Is_Redstone_Component(26)).toBe(true);
        expect(Is_Redstone_Component(27)).toBe(true);
        expect(Is_Redstone_Component(28)).toBe(true);
        expect(Is_Redstone_Component(29)).toBe(true);
        expect(Is_Redstone_Component(30)).toBe(true);
    });

    it('should return false for non-redstone block IDs', () => {
        expect(Is_Redstone_Component(1)).toBe(false);
        expect(Is_Redstone_Component(0)).toBe(false);
    });

    it('should return false for null or undefined', () => {
        expect(Is_Redstone_Component(null)).toBe(false);
        expect(Is_Redstone_Component(undefined)).toBe(false);
    });
});

describe('Is_Power_Source', () => {
    it('should return true for redstone torch (25)', () => {
        expect(Is_Power_Source(25)).toBe(true);
    });

    it('should return true for redstone block (28)', () => {
        expect(Is_Power_Source(28)).toBe(true);
    });

    it('should return true for lever (30)', () => {
        expect(Is_Power_Source(30)).toBe(true);
    });

    it('should return false for wire, repeater, comparator, lamp', () => {
        expect(Is_Power_Source(24)).toBe(false);
        expect(Is_Power_Source(26)).toBe(false);
        expect(Is_Power_Source(27)).toBe(false);
        expect(Is_Power_Source(29)).toBe(false);
    });

    it('should return false for non-redstone blocks', () => {
        expect(Is_Power_Source(1)).toBe(false);
    });

    it('should return false for null or undefined', () => {
        expect(Is_Power_Source(null)).toBe(false);
        expect(Is_Power_Source(undefined)).toBe(false);
    });
});

describe('Is_Directional', () => {
    it('should return true for repeater and comparator', () => {
        expect(Is_Directional(26)).toBe(true);
        expect(Is_Directional(27)).toBe(true);
    });

    it('should return false for non-directional components', () => {
        expect(Is_Directional(24)).toBe(false);
        expect(Is_Directional(25)).toBe(false);
        expect(Is_Directional(28)).toBe(false);
        expect(Is_Directional(29)).toBe(false);
        expect(Is_Directional(30)).toBe(false);
    });

    it('should return false for non-redstone blocks', () => {
        expect(Is_Directional(1)).toBe(false);
    });
});
