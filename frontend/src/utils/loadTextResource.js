/*
 * Text resource loader
 *
 * Fetches a text file from the given path and returns its content.
 */

/**
 * Fetch and return the text content of a resource.
 * @param {string} file_path - Path to the resource.
 * @returns {Promise<string>} The text content.
 */
export default async function Load_Text_Resource(file_path) {
    const response = await fetch(file_path);
    const text     = await response.text();

    return text;
}
