import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';

function launchService(label, npmArgs, cwd) {
  const command = isWindows ? 'cmd.exe' : 'npm';
  const args = isWindows ? ['/c', 'npm', ...npmArgs] : npmArgs;

  const child = spawn(command, args, {
    cwd,
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: false,
  });

  const prefixLine = (stream, chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) {
        stream.write(`[${label}] ${line}\n`);
      }
    }
  };

  child.stdout.on('data', (d) => prefixLine(process.stdout, d));
  child.stderr.on('data', (d) => prefixLine(process.stderr, d));
  return child;
}

console.log('Starting Personal Expense Tracker (Backend :5000 + Frontend :3000)...');

const backend = launchService('Backend', ['run', 'dev'], path.join(rootDir, 'backend'));
const frontend = launchService('Frontend', ['start'], path.join(rootDir, 'frontend'));

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\nStopping Backend and Frontend...');
  if (!backend.killed) backend.kill();
  if (!frontend.killed) frontend.kill();
  setTimeout(() => process.exit(0), 400);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[Backend] exited with code ${code}`);
    shutdown();
  }
});

frontend.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[Frontend] exited with code ${code}`);
    shutdown();
  }
});
