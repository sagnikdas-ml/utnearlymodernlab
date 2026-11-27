import { watch } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const buildScript = fileURLToPath(new URL('./build.mjs', import.meta.url));
const watchers = [];
const watchedDirectories = ['content', 'public', 'templates', 'scripts'];
const watchedRootFiles = new Set(['worker.js', 'package.json', 'wrangler.toml']);
let timer;
let buildProcess;
let changedDuringBuild = false;
let stopping = false;

function requestBuild() {
  clearTimeout(timer);
  timer = setTimeout(runBuild, 200);
}

function runBuild() {
  if (stopping) return;
  if (buildProcess) {
    changedDuringBuild = true;
    return;
  }

  buildProcess = spawn(process.execPath, [buildScript], { cwd: root, stdio: 'inherit' });
  buildProcess.on('error', error => console.error('Unable to start site build:', error));
  buildProcess.on('exit', (code, signal) => {
    buildProcess = undefined;
    if (code !== 0) console.error(`Site build failed (${signal ?? `exit code ${code}`}).`);
    if (changedDuringBuild && !stopping) {
      changedDuringBuild = false;
      requestBuild();
    }
  });
}

for (const directory of watchedDirectories) {
  const watcher = watch(join(root, directory), { recursive: true }, requestBuild);
  watcher.on('error', error => console.error(`Unable to watch ${directory}:`, error));
  watchers.push(watcher);
}

const rootWatcher = watch(root, (_event, filename) => {
  if (filename && watchedRootFiles.has(filename.toString())) requestBuild();
});
rootWatcher.on('error', error => console.error('Unable to watch project root:', error));
watchers.push(rootWatcher);

function stop(signal) {
  stopping = true;
  clearTimeout(timer);
  for (const watcher of watchers) watcher.close();
  if (buildProcess) buildProcess.kill(signal);
}

process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop('SIGTERM'));

console.log('Watching content, public, templates, scripts, and site configuration for changes.');
runBuild();
