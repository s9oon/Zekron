#!/usr/bin/env node
// Local dev orchestrator: Redis (Docker), backend, frontend.
// Usage: node scripts/dev.mjs
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendDir = path.join(root, 'backend');
const frontendDir = path.join(root, 'frontend');
const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';

const REDIS_CONTAINER = 'zekron-dev-redis';
const REDIS_PORT = 6379;
const BACKEND_PORT = 3000;

let redisStarted = false;
let shuttingDown = false;
const children = [];

function log(prefix, message) {
  console.log(`[${prefix}] ${message}`);
}

function portOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.setTimeout(500, () => done(false));
  });
}

async function waitForPort(port, timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await portOpen(port)) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

async function findFreePort(start, end) {
  for (let port = start; port <= end; port += 1) {
    if (!(await portOpen(port))) return port;
  }
  return start;
}

function ensureDependencies(dir, label) {
  if (existsSync(path.join(dir, 'node_modules'))) return;

  log(label, 'node_modules missing - running npm install');
  const result = spawnSync(npm, ['install'], {
    cwd: dir,
    stdio: 'inherit',
    shell: isWindows,
  });
  if (result.status !== 0) {
    console.error(`[${label}] npm install failed`);
    process.exit(1);
  }
}

function hasFfmpeg(tool) {
  const result = spawnSync(tool, ['-version'], { stdio: 'ignore' });
  return result.status === 0;
}

async function ensureRedis() {
  if (await portOpen(REDIS_PORT)) {
    log('redis', `already listening on localhost:${REDIS_PORT} - reusing it`);
    return;
  }

  const dockerInfo = spawnSync('docker', ['info'], { stdio: 'ignore' });
  if (dockerInfo.error || dockerInfo.status !== 0) {
    console.error(
      `[redis] Nothing is listening on ${REDIS_PORT} and Docker is not reachable.\n` +
        '        Start Docker Desktop (or a local Redis), then run this script again.',
    );
    process.exit(1);
  }

  // Remove a leftover container from an interrupted run.
  spawnSync('docker', ['rm', '-f', REDIS_CONTAINER], { stdio: 'ignore' });

  log('redis', 'starting redis:7-alpine container...');
  const result = spawnSync(
    'docker',
    [
      'run',
      '-d',
      '--rm',
      '--name',
      REDIS_CONTAINER,
      '-p',
      `${REDIS_PORT}:6379`,
      'redis:7-alpine',
    ],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) {
    console.error('[redis] docker run failed');
    process.exit(1);
  }
  redisStarted = true;

  if (!(await waitForPort(REDIS_PORT, 30000))) {
    console.error(`[redis] container started but port ${REDIS_PORT} never opened`);
    shutdown(1);
    return;
  }
  log('redis', `ready on localhost:${REDIS_PORT}`);
}

function refreshLibrary() {
  const episodesDir = process.env.EPISODES_DIR ?? path.join(backendDir, 'media');
  if (!existsSync(episodesDir)) {
    log('library', `no media at ${episodesDir} - /api/clip will 503 until you add episodes`);
    return;
  }

  log('library', `regenerating show/season/episode map from ${episodesDir}`);
  const result = spawnSync(npm, ['run', 'generate:library'], {
    cwd: backendDir,
    stdio: 'inherit',
    shell: isWindows,
  });
  if (result.status !== 0) {
    log('library', 'generator failed - keeping the existing library.generated.ts');
  }
}

function startProcess(name, args, cwd) {
  const child = spawn(npm, args, {
    cwd,
    env: process.env,
    stdio: 'inherit',
    shell: isWindows,
    detached: !isWindows,
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    const reason = signal ? `signal ${signal}` : `code ${code}`;
    log(name, `exited (${reason})`);
    shutdown(code === 0 ? 0 : 1);
  });

  children.push(child);
  return child;
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;

  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) killTree(child);

  if (redisStarted) {
    spawnSync('docker', ['rm', '-f', REDIS_CONTAINER], { stdio: 'ignore' });
  }

  process.exit(code);
}

async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log('Usage: node scripts/dev.mjs');
    console.log('Starts: Redis (Docker, port 6379), backend (3000), frontend (3001+).');
    return;
  }

  ensureDependencies(backendDir, 'backend');
  ensureDependencies(frontendDir, 'frontend');

  for (const tool of ['ffmpeg', 'ffprobe']) {
    if (!hasFfmpeg(tool)) {
      log('warn', `${tool} is not on PATH - /api/clip will fail with 503`);
    }
  }

  if (await portOpen(BACKEND_PORT)) {
    console.error(
      `[backend] Port ${BACKEND_PORT} is already in use. Stop whatever is on it ` +
        '(maybe an old backend process) and rerun.',
    );
    process.exit(1);
  }

  await ensureRedis();
  refreshLibrary();

  log('backend', `starting on http://localhost:${BACKEND_PORT}`);
  startProcess('backend', ['run', 'dev'], backendDir);

  if (!(await waitForPort(BACKEND_PORT, 30000))) {
    console.error('[backend] did not open port 3000 within 30s');
    shutdown(1);
    return;
  }

  const frontendPort = await findFreePort(3001, 3010);
  log('frontend', `starting on http://localhost:${frontendPort}`);
  startProcess('frontend', ['run', 'dev', '--', '-p', String(frontendPort)], frontendDir);

  if (!(await waitForPort(frontendPort, 60000))) {
    console.error(`[frontend] did not open port ${frontendPort} within 60s`);
    shutdown(1);
    return;
  }

  log('frontend', `ready at http://localhost:${frontendPort}`);
  log('dev', 'press Ctrl+C to stop Redis, backend, and frontend');
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

main().catch((error) => {
  console.error(error);
  shutdown(1);
});
