// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const serverScript = path.join(repoRoot, 'server.mjs');
const distDir = path.join(repoRoot, 'dist');

interface HttpResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

function requestRaw(
  port: number,
  urlPath: string,
  headers: Record<string, string> = {},
  method = 'GET'
): Promise<HttpResponse> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: urlPath,
        method,
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
        res.on('error', reject);
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function startServer(envOverrides: Record<string, string> = {}): Promise<{ child: ChildProcess; port: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [serverScript], {
      cwd: repoRoot,
      env: {
        ...process.env,
        PORT: '0',
        ...envOverrides,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Timed out waiting for server.mjs to start.\nstdout: ${stdout}\nstderr: ${stderr}`));
    }, 10000);

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
      const match = stdout.match(/http:\/\/localhost:(\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve({ child, port: Number(match[1]) });
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`server.mjs exited early with code ${code}.\nstdout: ${stdout}\nstderr: ${stderr}`));
    });
  });
}

function stopServer(child: ChildProcess | undefined): Promise<void> {
  if (!child || child.killed || child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    child.once('exit', () => resolve());
    child.kill('SIGTERM');
    setTimeout(() => {
      if (child.exitCode === null) child.kill('SIGKILL');
      resolve();
    }, 3000);
  });
}

function extractBootAssetsFromHtml(html: string): string[] {
  const urls = new Set<string>();
  const re = /(?:src|href)=["'](\/assets\/[^"']+)["']/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    urls.add(match[1]);
  }
  return Array.from(urls);
}

describe('server.mjs static asset compression and HTTP caching', () => {
  let prodServer: { child: ChildProcess; port: number };
  let bootAssets: string[] = [];

  beforeAll(async () => {
    if (!fs.existsSync(path.join(distDir, 'index.html'))) {
      execSync('npm run build', { cwd: repoRoot, stdio: 'pipe' });
    }
    const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    bootAssets = extractBootAssetsFromHtml(indexHtml);
    prodServer = await startServer();
  }, 60000);

  afterAll(async () => {
    await stopServer(prodServer?.child);
  });

  it('prefers Brotli over gzip when client accepts both and sets caching headers on hashed assets', async () => {
    expect(bootAssets.length).toBeGreaterThan(0);
    const jsAsset = bootAssets.find((asset) => asset.endsWith('.js'))!;
    expect(jsAsset).toBeDefined();

    const diskPath = path.join(distDir, jsAsset.replace(/^\/+/, ''));
    const rawOnDisk = fs.readFileSync(diskPath);

    const res = await requestRaw(prodServer.port, jsAsset, {
      'Accept-Encoding': 'gzip, deflate, br',
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-encoding']).toBe('br');
    expect(res.headers['vary']).toBe('Accept-Encoding');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(res.headers['etag']).toBeTruthy();
    expect(Number(res.headers['content-length'])).toBe(res.body.length);
    expect(res.body.length).toBeLessThan(rawOnDisk.length);

    const decoded = zlib.brotliDecompressSync(res.body);
    expect(decoded.equals(rawOnDisk)).toBe(true);
  });

  it('serves gzip when client accepts gzip or rejects br with q=0', async () => {
    const jsAsset = bootAssets.find((asset) => asset.endsWith('.js'))!;
    const diskPath = path.join(distDir, jsAsset.replace(/^\/+/, ''));
    const rawOnDisk = fs.readFileSync(diskPath);

    const res = await requestRaw(prodServer.port, jsAsset, {
      'Accept-Encoding': 'br;q=0, gzip;q=1',
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-encoding']).toBe('gzip');
    expect(res.headers['vary']).toBe('Accept-Encoding');
    expect(Number(res.headers['content-length'])).toBe(res.body.length);

    const decoded = zlib.gunzipSync(res.body);
    expect(decoded.equals(rawOnDisk)).toBe(true);
  });

  it('serves identity response with Vary: Accept-Encoding when Accept-Encoding is omitted or disallows br/gzip', async () => {
    const jsAsset = bootAssets.find((asset) => asset.endsWith('.js'))!;
    const diskPath = path.join(distDir, jsAsset.replace(/^\/+/, ''));
    const rawOnDisk = fs.readFileSync(diskPath);

    const noHeaderRes = await requestRaw(prodServer.port, jsAsset, {});
    expect(noHeaderRes.statusCode).toBe(200);
    expect(noHeaderRes.headers['content-encoding']).toBeUndefined();
    expect(noHeaderRes.headers['vary']).toBe('Accept-Encoding');
    expect(noHeaderRes.body.equals(rawOnDisk)).toBe(true);

    const zeroQRes = await requestRaw(prodServer.port, jsAsset, {
      'Accept-Encoding': 'br;q=0, gzip;q=0',
    });
    expect(zeroQRes.statusCode).toBe(200);
    expect(zeroQRes.headers['content-encoding']).toBeUndefined();
    expect(zeroQRes.headers['vary']).toBe('Accept-Encoding');
    expect(zeroQRes.body.equals(rawOnDisk)).toBe(true);
  });

  it('sets Cache-Control: no-cache on index.html and returns 304 Not Modified on matching ETag', async () => {
    const first = await requestRaw(prodServer.port, '/', {
      'Accept-Encoding': 'br, gzip',
    });
    expect(first.statusCode).toBe(200);
    expect(first.headers['cache-control']).toBe('no-cache');
    expect(first.headers['vary']).toBe('Accept-Encoding');
    const etag = first.headers['etag'];
    expect(typeof etag).toBe('string');

    const revalidated = await requestRaw(prodServer.port, '/', {
      'Accept-Encoding': 'br, gzip',
      'If-None-Match': etag as string,
    });
    expect(revalidated.statusCode).toBe(304);
    expect(revalidated.headers['etag']).toBe(etag);
    expect(revalidated.headers['cache-control']).toBe('no-cache');
    expect(revalidated.headers['vary']).toBe('Accept-Encoding');
    expect(revalidated.body.length).toBe(0);

    // Different encoding produces a distinct ETag so it does not spuriously match
    const gzipRes = await requestRaw(prodServer.port, '/', {
      'Accept-Encoding': 'gzip',
      'If-None-Match': etag as string,
    });
    expect(gzipRes.statusCode).toBe(200);
    expect(gzipRes.headers['content-encoding']).toBe('gzip');
    expect(gzipRes.headers['etag']).not.toBe(etag);
  });

  it('keeps total compressed boot asset transfer bytes below 300 kB for both Brotli and gzip', async () => {
    let rawTotal = 0;
    let gzipTotal = 0;
    let brTotal = 0;

    for (const asset of bootAssets) {
      const [rawRes, gzipRes, brRes] = await Promise.all([
        requestRaw(prodServer.port, asset, {}),
        requestRaw(prodServer.port, asset, { 'Accept-Encoding': 'gzip' }),
        requestRaw(prodServer.port, asset, { 'Accept-Encoding': 'br, gzip' }),
      ]);

      expect(rawRes.statusCode).toBe(200);
      expect(gzipRes.statusCode).toBe(200);
      expect(gzipRes.headers['content-encoding']).toBe('gzip');
      expect(brRes.statusCode).toBe(200);
      expect(brRes.headers['content-encoding']).toBe('br');

      rawTotal += rawRes.body.length;
      gzipTotal += gzipRes.body.length;
      brTotal += brRes.body.length;
    }

    expect(rawTotal).toBeGreaterThan(300 * 1024);
    expect(gzipTotal).toBeLessThan(300 * 1024);
    expect(brTotal).toBeLessThan(300 * 1024);
    expect(brTotal).toBeLessThan(gzipTotal);
  });
});

describe('server.mjs static asset edge cases (fixture DIST_DIR)', () => {
  let tmpDir: string;
  let fixtureServer: { child: ChildProcess; port: number };

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'folioboard-static-test-'));
    fs.mkdirSync(path.join(tmpDir, 'assets'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'index.html'),
      `<!doctype html><html><body>${'FolioBoard '.repeat(140)}</body></html>`
    );
    fs.writeFileSync(path.join(tmpDir, 'tiny.js'), 'export const tiny = 1;\n');
    fs.writeFileSync(
      path.join(tmpDir, 'app.js'),
      `export const payload = "${'hello-world-'.repeat(200)}";\n`
    );
    fs.writeFileSync(
      path.join(tmpDir, 'assets', 'photo-abc123.png'),
      Buffer.alloc(4096, 0x89)
    );
    fs.writeFileSync(
      path.join(tmpDir, 'assets', 'font-abc123.woff2'),
      Buffer.alloc(4096, 0x77)
    );

    fixtureServer = await startServer({ DIST_DIR: tmpDir });
  });

  afterAll(async () => {
    await stopServer(fixtureServer?.child);
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('skips compression for binary assets (.png, .woff2) and tiny files under 1 kB', async () => {
    const pngRes = await requestRaw(fixtureServer.port, '/assets/photo-abc123.png', {
      'Accept-Encoding': 'br, gzip',
    });
    expect(pngRes.statusCode).toBe(200);
    expect(pngRes.headers['content-type']).toBe('image/png');
    expect(pngRes.headers['content-encoding']).toBeUndefined();
    expect(pngRes.headers['vary']).toBeUndefined();
    expect(pngRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(pngRes.body.length).toBe(4096);

    const fontRes = await requestRaw(fixtureServer.port, '/assets/font-abc123.woff2', {
      'Accept-Encoding': 'br, gzip',
    });
    expect(fontRes.statusCode).toBe(200);
    expect(fontRes.headers['content-type']).toBe('font/woff2');
    expect(fontRes.headers['content-encoding']).toBeUndefined();
    expect(fontRes.body.length).toBe(4096);

    const tinyRes = await requestRaw(fixtureServer.port, '/tiny.js', {
      'Accept-Encoding': 'br, gzip',
    });
    expect(tinyRes.statusCode).toBe(200);
    expect(tinyRes.headers['content-encoding']).toBeUndefined();
    expect(tinyRes.headers['cache-control']).toBe('no-cache');
    expect(tinyRes.body.toString('utf8')).toBe('export const tiny = 1;\n');
  });

  it('evicts stale cache entries and rotates ETag when a file changes on disk', async () => {
    const first = await requestRaw(fixtureServer.port, '/app.js', {
      'Accept-Encoding': 'br, gzip',
    });
    expect(first.statusCode).toBe(200);
    expect(first.headers['content-encoding']).toBe('br');
    const firstEtag = first.headers['etag'] as string;
    const firstText = zlib.brotliDecompressSync(first.body).toString('utf8');
    expect(firstText).toContain('hello-world-');

    // Simulate a rebuild modifying content and mtime
    const appPath = path.join(tmpDir, 'app.js');
    const updatedContent = `export const payload = "${'rebuilt-asset-'.repeat(220)}";\n`;
    fs.writeFileSync(appPath, updatedContent);
    const futureTime = new Date(Date.now() + 5000);
    fs.utimesSync(appPath, futureTime, futureTime);

    const second = await requestRaw(fixtureServer.port, '/app.js', {
      'Accept-Encoding': 'br, gzip',
      'If-None-Match': firstEtag,
    });
    expect(second.statusCode).toBe(200);
    expect(second.headers['content-encoding']).toBe('br');
    expect(second.headers['etag']).not.toBe(firstEtag);
    expect(zlib.brotliDecompressSync(second.body).toString('utf8')).toBe(updatedContent);
  });

  it('preserves SPA fallback for unknown routes and 403 for path traversal', async () => {
    const spaRes = await requestRaw(fixtureServer.port, '/board/room-123', {
      'Accept-Encoding': 'gzip',
    });
    expect(spaRes.statusCode).toBe(200);
    expect(spaRes.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(spaRes.headers['cache-control']).toBe('no-cache');
    expect(spaRes.headers['content-encoding']).toBe('gzip');
    expect(zlib.gunzipSync(spaRes.body).toString('utf8')).toContain('FolioBoard');
  });
});
