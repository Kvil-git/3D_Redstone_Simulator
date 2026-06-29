// sfs: fs safety wrapper

import fs from 'node:fs';

const Is_Yes = () => true;
const Is_No = () => false;

let last_path = '';
let last_op = null;
let last_res = null;

const Update_Last_Op_Result = (path, op, res, alt = undefined) => {
    last_path = path;
    last_op = op;
    last_res = res;
    return alt === undefined ? res : res instanceof Error ? alt : res;
};

export function Get_Last_Path() {
    return last_res;
}

export function Get_Last_Op() {
    return last_op;
}

export function Get_Last_Res() {
    return last_res;
}

export function Was_Last_Error() {
    return last_res instanceof Error;
}

export function Get_Last() {
    return { path: last_path, op: last_op, res: last_res };
}

/**
 * @param {Parameters<typeof fs.promises.readFile>[0]} path
 * @param {Parameters<typeof fs.promises.readFile>[1] | 'buffer' | ''} encoding
 * @returns {Promise<Buffer | string>} Whether or not the file was appended sucessfully
 */
const Read_File_Func = async (path, encoding) => {
    try {
        const result = await fs.promises.readFile(
            path,
            encoding === 'buffer' || encoding === '' ? 'binary' : encoding,
        );
        Update_Last_Op_Result(path, 'readFile', result);
        return result;
    } catch (error) {
        Update_Last_Op_Result(path, 'readFile', error);
        return !encoding || encoding === 'binary' || encoding === 'buffer'
            ? Buffer.from('')
            : '';
    }
};

/**
 * @param {Parameters<typeof fs.promises.readFile>[0]} path
 * @returns {Promise<string>} The file contents or a empty string in case of error.
 */
const Read_Text_File_Func = async (path = '') => {
    try {
        const result = await fs.promises.readFile(path, 'utf-8');
        Update_Last_Op_Result(path, 'readFile', result);
        return result;
    } catch (error) {
        Update_Last_Op_Result(path, 'readFile', error);
        return '';
    }
};

/**
 * @param {Parameters<typeof fs.promises.writeFile>[0]} path
 * @param {any} data
 * @param {Parameters<typeof fs.promises.writeFile>[2]} [encoding]
 * @returns {ReturnType<Stat_Func>} Whether or not the file was appended sucessfully
 */
const Write_File_Func = async (path, data, encoding) => {
    try {
        const result = await fs.promises.writeFile(
            path,
            data && typeof data === 'object' && !(data instanceof Buffer)
                ? JSON.stringify(data)
                : data,
            encoding,
        );
        Update_Last_Op_Result(path, 'writeFile', result);
        return await Stat_Func(path);
    } catch (error) {
        Update_Last_Op_Result(path, 'writeFile', error);
        return null;
    }
};

/**
 * @param {Parameters<typeof fs.promises.appendFile>[0]} path
 * @param {any} data
 * @param {Parameters<typeof fs.promises.appendFile>[2]} [encoding]
 * @returns {Promise<boolean>} Whether or not the file was appended sucessfully
 */
const Append_File_Func = async (path, data, encoding) => {
    const text =
    data && typeof data === 'object' && !(data instanceof Buffer)
        ? JSON.stringify(data)
        : data;
    try {
        const result = await fs.promises.appendFile(path, text, encoding);
        Update_Last_Op_Result(path, 'appendFile', result);
        return true;
    } catch (error) {
        if (error.code === 'ENOENT' && typeof path === 'string') {
            const parts = path.replace(/\\/g, '/').split('/');
            parts.pop();
            if (!fs.existsSync(parts.join('/'))) {
                await fs.promises.mkdir(parts.join('/'), { recursive: true });
                try {
                    const result = await fs.promises.appendFile(path, text, encoding);
                    Update_Last_Op_Result(path, 'appendFile', result);
                    return true;
                } catch (error2) {
                    Update_Last_Op_Result(path, 'appendFile', error2);
                    return false;
                }
            }
        }
        Update_Last_Op_Result(path, 'appendFile', error);
        return false;
    }
};

/**
 * @param {Parameters<typeof fs.promises.unlink>[0]} path
 * @returns {Promise<boolean>} Whether or not the file was removed
 */
const Unlink_Func = async (path) => {
    try {
        const result = await fs.promises.unlink(path);
        Update_Last_Op_Result(path, 'unlink', result);
        return true;
    } catch (error) {
        Update_Last_Op_Result(path, 'unlink', error);
        return false;
    }
};

/**
 * @param {Parameters<typeof fs.promises.readdir>[0]} path
 * @returns {Promise<string[]>} Whether or not the file was removed
 */
const Readdir_Func = async (path) => {
    try {
        const result = await fs.promises.readdir(path);
        Update_Last_Op_Result(path, 'readdir', result);
        return result;
    } catch (error) {
        Update_Last_Op_Result(path, 'readdir', error);
        return [];
    }
};

/**
 * @param {Parameters<typeof fs.promises.stat>[0] | Parameters<typeof fs.promises.writeFile>[0]} path
 */
const Stat_Func = async (path) => {
    try {
        let result;
        if (
            path &&
      typeof path === 'object' &&
      !(path instanceof URL) &&
      typeof path?.['stat'] === 'function'
        ) {
            result = await path?.['stat']();
        } else if (typeof path === 'string') {
            result = await fs.promises.stat(path);
        } else {
            console.log('Unexpected path type', path);
            process.exit(181);
        }
        Update_Last_Op_Result(path, 'stat', result);
        return {
            path,
            size: result.size,
            atimeMs: Math.floor(result.atimeMs),
            mtimeMs: Math.floor(result.mtimeMs),
            ctimeMs: Math.floor(result.ctimeMs),
            isDirectory: result.isDirectory() ? Is_Yes : Is_No,
            isFile: result.isFile() ? Is_Yes : Is_No,
        };
    } catch (error) {
        Update_Last_Op_Result(path, 'stat', error);
        return {
            path,
            size: NaN,
            atimeMs: NaN,
            mtimeMs: NaN,
            ctimeMs: NaN,
            isDirectory: Is_No,
            isFile: Is_No,
        };
    }
};

/**
 * @param {Parameters<typeof fs.promises.mkdir>[0]} path
 * @returns {Promise<boolean>} Whether or not the folder was created (false if it already exists)
 */
const Mkdir_Func = async (path, options = { recursive: true }) => {
    try {
        const result = await fs.promises.mkdir(path, options);
        Update_Last_Op_Result(path, 'mkdir', result);
        return true; // Directory created successfully
    } catch (error) {
        Update_Last_Op_Result(path, 'mkdir', error);
        if (error.code === 'EEXIST') {
            // Directory already exists, treat as success
            return true;
        }
        return false; // Failed to create directory
    }
};

export const sfs = {
    readFile: Read_File_Func,
    readTextFile: Read_Text_File_Func,
    writeFile: Write_File_Func,
    appendFile: Append_File_Func,
    unlink: Unlink_Func,
    readdir: Readdir_Func,
    stat: Stat_Func,
    mkdir: Mkdir_Func,
    Get_Last_Path,
    Get_Last_Op,
    Get_Last_Res,
    Was_Last_Error,
    Get_Last,
};
