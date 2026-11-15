const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

let backend = null;
let frontend = null;
let shuttingDown = false;

function startBackend() {
  if (shuttingDown) return;
  console.log('[DevAll] Launching Backend CSMS (Port 5000)...');
  backend = spawn(process.execPath, [path.join(root, 'server/server.cjs')], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, PORT: '5000' }
  });

  backend.on('exit', (code) => {
    console.warn(`[DevAll] Backend exited with code ${code}`);
    if (!shuttingDown) {
      console.log('[DevAll] Restarting Backend in 2s...');
      setTimeout(startBackend, 2000);
    }
  });

  backend.on('error', (err) => {
    console.error('[DevAll] Backend spawn error:', err);
  });
}

function startFrontend() {
  if (shuttingDown) return;
  console.log('[DevAll] Launching Frontend Vite (Port 8081)...');
  const viteBin = path.join(root, 'node_modules/vite/bin/vite.js');
  frontend = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', '8081'], {
    cwd: root,
    stdio: 'inherit',
    env: process.env
  });

  frontend.on('exit', (code) => {
    console.warn(`[DevAll] Frontend exited with code ${code}`);
    if (!shuttingDown) {
      console.log('[DevAll] Restarting Frontend in 2s...');
      setTimeout(startFrontend, 2000);
    }
  });

  frontend.on('error', (err) => {
    console.error('[DevAll] Frontend spawn error:', err);
  });
}

startBackend();
startFrontend();

function cleanup() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('[DevAll] Shutting down services cleanly...');
  if (backend) {
    try { backend.kill(); } catch {}
  }
  if (frontend) {
    try { frontend.kill(); } catch {}
  }
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);
