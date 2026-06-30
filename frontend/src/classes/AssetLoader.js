/*
 * AssetLoader
 *
 * Static helpers for loading text files, blobs, and images from the
 * server.
 */

// CLASS DEFINITIONS

export default class AssetLoader {
    /**
     * Parse a JSONL string into an array of objects.
     * @param {string} jsonl
     * @returns {object[]}
     */
    static Parse_JSONL(jsonl) {
        const lines = jsonl
            .split('\n')
            .map(a => a.trim())
            .map(
                a => a.endsWith('},')
                    ? a.substring(0, a.length - 1)
                    : a,
            )
            .filter(line => line.length);
        return lines.map(line => JSON.parse(line));
    }

    /**
     * Load a text file from the server.
     * @param {string} target
     * @returns {Promise<string>}
     */
    static async Load_Text(target) {
        const response = await fetch(target, {
            cache: 'no-store',
        });
        if (!response.ok) {
            const text = await response.text();
            throw new Error(
                text || `Could not load text file "${target}"`,
            );
        }
        return response.text();
    }

    /**
     * Load a binary file (blob) from the server.
     * @param {string} target
     * @returns {Promise<Blob>}
     */
    static async Load_Blob(target) {
        const response = await fetch(target, {
            cache: 'no-store',
        });
        if (!response.ok) {
            const text = await response.text();
            throw new Error(
                text || `Could not load blob file "${target}"`,
            );
        }
        return response.blob();
    }

    /**
     * Load an image from the given filename.
     * @param {string} filename
     * @returns {Promise<HTMLImageElement>}
     */
    static Load_Image(filename) {
        return new Promise((resolve, reject) => {
            if (!filename || filename.trim().length === 0) {
                reject(
                    new Error(
                        'Required parameter \'filename\' not '
                        + 'provided for Load_Image',
                    ),
                );
                return;
            }
            try {
                const image = new Image();
                image.onload  = () => resolve(image);
                image.onerror = () => reject(
                    new Error(
                        'Could not load image "' + filename + '"',
                    ),
                );
                image.src = filename;
            } catch (err) {
                console.log('caught before');
                console.log(err);
                reject(err);
            }
            window.setTimeout(
                reject.bind(
                    this,
                    new Error(
                        'Timeout on image load (' + filename + ')',
                    ),
                ),
                8000,
            );
        });
    }
}
