import { Load_Block_Metadata } from '../../lib/blocks/block_metadata_storage.js';
import { getBlockTypeKeyDataFrom } from '../../lib/blocks/block_shared_storage.js';

export default async function define(payload, _ctx) {
    const subject = payload.id || payload.key;
    if (!subject) {
        throw new Error('Missing subject id or key in "define" packet');
    }
    const info = await getBlockTypeKeyDataFrom(subject);
    const metadata = await Load_Block_Metadata(subject);
    return {
        info,
        metadata,
    };
}
