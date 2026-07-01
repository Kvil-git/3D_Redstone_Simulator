// CLASS DEFINITIONS

export default class ResourceLoader {
    /**
     * @param {string} filename
     * @returns {Promise<string>}
     */
    static async Load(filename) {
        const response = await fetch(filename);
        const text = await response.text();
        return text;
    }
}
