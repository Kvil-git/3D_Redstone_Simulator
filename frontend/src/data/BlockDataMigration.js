/*
 * Block Data Migration
 *
 * Migration helpers for updating old array-style BlockData usage to the
 * new object-style API.
 */

import {
    Get_Block_Data,
    Get_Block_Texture,
    Get_Block_Name,
    Is_Block_Solid,
    BlockDataLegacyProxy,
} from './LegacyBlockData.js';

// PUBLIC API

/**
 * Migrate old code patterns to the new function-based API.
 * @param {string} code
 * @returns {string}
 */
export function Migrate_Code_To_New_Format(code) {
    let migrated_code = code;

    migrated_code = migrated_code.replace(
        /BlockData\[([^\]]+)\]\.texture/g,
        'Get_Block_Texture($1)',
    );

    migrated_code = migrated_code.replace(
        /BlockData\[([^\]]+)\]\.name/g,
        'Get_Block_Name($1)',
    );

    migrated_code = migrated_code.replace(
        /BlockData\[([^\]]+)\]\.isSolid/g,
        'Is_Block_Solid($1)',
    );

    migrated_code = migrated_code.replace(
        /BlockData\[([^\]]+)\](?!\.|\.)/g,
        'Get_Block_Data($1)',
    );

    return migrated_code;
}

/**
 * Log the migration guide to the console.
 */
export function Log_Migration_Help() {
    console.log(`
=== BlockData Migration Guide ===

Old Usage -> New Usage:
BlockData[id] -> Get_Block_Data(id)
BlockData[id].texture -> Get_Block_Texture(id)
BlockData[id].name -> Get_Block_Name(id)
BlockData[id].isSolid -> Is_Block_Solid(id)

Available Functions:
- Get_Block_Data(blockId): Get full block data object
- Get_Block_Texture(blockId): Get block texture(s)
- Get_Block_Name(blockId): Get block display name
- Is_Block_Solid(blockId): Check if block is solid

Legacy Compatibility:
- Use BlockDataLegacyProxy for immediate compatibility
- Legacy adapter automatically converts format

Network Integration:
- Block data now loads from backend /api/blocks
- Automatic fallback to hardcoded data
- Real-time updates supported
  `);
}

// Export for development/debugging
window.BlockDataMigration = {
    Migrate_Code_To_New_Format,
    Log_Migration_Help,
    Get_Block_Data,
    Get_Block_Texture,
    Get_Block_Name,
    Is_Block_Solid,
};

export default {
    Migrate_Code_To_New_Format,
    Log_Migration_Help,
    Get_Block_Data,
    Get_Block_Texture,
    Get_Block_Name,
    Is_Block_Solid,
    BlockDataLegacyProxy,
};
