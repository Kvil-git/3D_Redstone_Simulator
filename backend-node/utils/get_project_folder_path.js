import fs from 'fs';
import path from 'path';
import process from 'process';

let self_project_path = '';

/**
 * Checks if the given folder path is a valid project path.
 */
export function Is_Valid_Project_Path(folder) {
    const required_files = ['package.json', 'README.md', '.gitignore'];

    // Check required files
    for (const file of required_files) {
        const file_path = path.join(folder, file);
        if (!fs.existsSync(file_path) || !fs.statSync(file_path).isFile()) {
            return false;
        }

        if (fs.statSync(file_path).size === 0) {
            // Check if the file is empty
            return false;
        }
    }

    // Check that at least one backend variant exists
    const backend_variants = ['backend', 'backend-node'];
    const backend_exists = backend_variants.some(dir => {
        const dir_path = path.join(folder, dir);
        if (!fs.existsSync(dir_path) || !fs.statSync(dir_path).isDirectory()) {return false;}
        return fs.readdirSync(dir_path).length > 0;
    });
    if (!backend_exists) {return false;}

    // Check frontend directory exists
    const frontend_path = path.join(folder, 'frontend');
    if (!fs.existsSync(frontend_path) || !fs.statSync(frontend_path).isDirectory()) {
        return false;
    }
    if (fs.readdirSync(frontend_path).length === 0) {
        return false;
    }

    return true;
}

/**
 * Get this project's root folder path.
 */
export function Get_Project_Folder_Path(...extraPaths) {
    if (extraPaths.length > 0 && typeof extraPaths[0] !== 'string') {
        throw new Error('Invalid project folder path: The first argument must be a valid subdirectory name');
    }
    if (!self_project_path) {
        const script = path.resolve(process.cwd(), process.argv[1]);
        let folder = fs.statSync(script).isFile()
            ? path.dirname(script)
            : script;
        if (!fs.existsSync(folder)) {
            throw new Error(`Invalid project folder: Path ${folder} does not exist`);
        }
        if (!fs.statSync(folder).isDirectory()) {
            throw new Error(`Invalid project folder: Path ${folder} is not a directory`);
        }
        for (let i = 0; i < 4 && folder.length > 4; i++) {
            if (Is_Valid_Project_Path(folder)) {
                break;
            }
            folder = path.dirname(folder);
        }
        if (!Is_Valid_Project_Path(folder)) {
            throw new Error(`Could not determine project folder path from: ${process.cwd()}`);
        }
        self_project_path = folder;
    }
    if (extraPaths.length > 0) {
        return path.join(self_project_path, ...extraPaths);
    }
    return self_project_path;
}
