// A very small headless Chrome driver (DevTools protocol over a pipe), plus a local file server.
import { spawn, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const candidates = [];
  if (process.platform === 'darwin') {
    for (const id of ['com.google.Chrome', 'org.chromium.Chromium']) {
      const found = spawnSync('mdfind', [`kMDItemCFBundleIdentifier == '${id}'`], { encoding: 'utf8' }).stdout;
      const app = found?.split('\n')[0];
      if (app) candidates.push(path.join(app, 'Contents', 'MacOS', path.basename(app, '.app')));
    }
  } else if (process.platform === 'win32') {
    for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (base) candidates.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
      candidates.push(path.join(dir, name));
    }
  }
  const chrome = candidates.find((c) => existsSync(c));
  if (!chrome) throw new Error('Chrome was not found. Set the CHROME environment variable to the Chrome executable.');
  return chrome;
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

// serves one folder on a random local port
export function serve(root) {
  const server = createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://local').pathname));
    if (path.relative(root, file).startsWith('..') || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
  });
}

export async function openPage(url, profileDir) {
  const chrome = spawn(findChrome(), [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profileDir}`, '--no-first-run',
    '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--use-mock-keychain', '--password-store=basic', '--disable-background-networking', '--disable-component-update',
    '--disable-sync', '--disable-extensions', '--disable-features=Translate,OptimizationHints,MediaRouter',
    '--disable-breakpad', '--disable-crash-reporter',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  let log = '';
  chrome.stderr.on('data', (d) => { log = (log + d).slice(-4000); });

  const [, , , input, output] = chrome.stdio;
  const waiting = new Map();
  const listeners = [];
  let id = 0;
  let buffer = [];
  output.on('data', (chunk) => {
    let from = 0;
    for (let end = chunk.indexOf(0, from); end >= 0; end = chunk.indexOf(0, from)) {
      buffer.push(chunk.subarray(from, end));
      const message = JSON.parse(Buffer.concat(buffer).toString());
      buffer = [];
      from = end + 1;
      if (message.id) {
        const { resolve, reject } = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } else listeners.forEach((fn) => fn(message));
    }
    if (from < chunk.length) buffer.push(chunk.subarray(from));
  });
  chrome.on('exit', (code) => {
    // helper processes may keep the pipes open for minutes; let go of them so Node can finish
    for (const pipe of [input, output, chrome.stderr]) pipe.destroy();
    for (const { reject } of waiting.values()) reject(new Error(`Chrome stopped (code ${code})\n${log}`));
    waiting.clear();
  });

  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  const loaded = new Promise((resolve) => listeners.push((m) => m.method === 'Page.loadEventFired' && resolve()));
  await send('Page.navigate', { url }, sessionId);
  await loaded;

  async function evaluate(expression) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true,
    }, sessionId);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  }

  return {
    evaluate,
    close: () => new Promise((resolve) => {
      if (chrome.exitCode !== null) return resolve();
      chrome.once('exit', resolve);
      send('Browser.close').catch(() => chrome.kill());
    }),
  };
}
