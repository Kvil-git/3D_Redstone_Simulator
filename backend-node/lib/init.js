import fs from 'node:fs';
import process from 'node:process';

import { Get_Project_Folder_Path } from '../utils/get_project_folder_path.js';

// Load environment variables from the .env file in the backend folder
const env_file_path = Get_Project_Folder_Path('backend', '.env');

if (fs.existsSync(env_file_path)) {
    if (typeof process.loadEnvFile === 'function') {
        console.log(
            'Loading environment variables with native loadEnvFile from:',
            env_file_path,
        );
        process.loadEnvFile(env_file_path);
    } else {
        console.log(
            'Loading environment variables with custom Load_Env_Sync from:',
            env_file_path,
        );
        const mod = await import('../utils/load_env_sync.js');
        mod.Load_Env_Sync([env_file_path], process.env);
    }
} else {
    console.log(
        'Skipping loading of environment variables as (.env file not found)',
    );
}

// Check if the URL environment variable is set
let url_param = process.env.URL || process.env.HOST || process.env.IP || process.env.ADDRESS;

if (!url_param) {
    console.log(
        'No server address provided. Please provide a URL for the server using a URL env variable.',
    );
    process.exit(4);
}

if (url_param) {
    if (url_param.startsWith('http://') || url_param.startsWith('https://')) {
        url_param = url_param.substring(url_param.indexOf('//') + 2);
    }
    if (url_param.includes('/')) {
        url_param = url_param.split('/')[0];
    }
}
if (url_param.endsWith('/')) {
    url_param = url_param.substring(url_param.length - 1);
}

const q = url_param.indexOf(':');

export const url = url_param;
export const host = url_param.substring(0, q === -1 ? url_param.length : q);
export const port =
  q === -1 ? process.env.PORT || '8080' : url_param.substring(q + 1);
