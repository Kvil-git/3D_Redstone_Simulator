import child_process from 'node:child_process';
import { sfs } from '../utils/sfs.js';

const ssh_private_key_path = 'C:/Users/user/.ssh/id_ed25519';
const s = await sfs.stat(ssh_private_key_path);

if (s.size) {
    const child = child_process.spawn('ssh', ['-i', ssh_private_key_path, '-p', '8197', 'backend@camisadoavesso.com.br', '-tt'], {
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe'],
    });
    child.on('spawn', () => {
        console.log('Child process spawned');
    });

    child.stdout.on('data', (data) => {
        console.log(`stdout: ${data}`);
    });

    child.stderr.on('data', (data) => {
        console.log(`stderr: ${data}`);
    });

    child.stdout.on('error', (err) => {
        console.error('stdout error:', err);
    });

    child.stderr.on('error', (err) => {
        console.error('stderr error:', err);
    });

    child.on('close', (code) => {
        console.log(`Child process closed with code ${code}`);
    });

    child.on('exit', (code) => {
        console.log(`Child process exited with code ${code}`);
    });
    async function Send_Command(child, command) {
        return new Promise((resolve, reject) => {
            try {
                const output = [];

                // Handler to collect data from stdout.
                const On_Error = (error) => {reject(error);
                    if (child.stdout) {
                        child.stdout.off('data', On_Data);
                        child.stdout.off('error', On_Error);
                    } else {
                        console.log('child.stdout undefined');
                    }};
                const On_Data = (data) => {
                    try {
                        output.push(data);
                        // Check if the last two characters are ":~$"
                        if (output.toString().trim().endsWith(':~$')) {
                            // Remove the listener once the condition is met.
                            if (child.stdout) {
                                child.stdout.off('data', On_Data);
                                child.stdout.off('error', On_Error);
                            } else {
                                console.log('child.stdout undefined');
                            }
                            resolve(Buffer.concat(output));
                        }
                    } catch (error) {
                        reject(error);
                    }
                };

                // Listen on stdout for the prompt.
                if (child.stdout) {
                    child.stdout.on('data', On_Data);
                    child.stdout.on('error', On_Error);
                } else {
                    reject(new Error('child.stdout undefined'));
                }

                // Write the command to stdin.
                if (child.stdin) {
                    child.stdin.write(`${command}\n`);
                } else {
                    reject(new Error('child.stdin undefined'));
                }
            } catch (error) {
                reject(error);
            }
        });
    }
    await new Promise(resolve => setTimeout(resolve, 100));
    console.log(JSON.stringify(await Send_Command('ls')));
}

