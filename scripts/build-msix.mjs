import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tauriConf = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src-tauri', 'tauri.conf.json'), 'utf8')
);
const version = tauriConf.version || '5.0.0';

// 1. Ensure all Store PNG assets are generated
execFileSync(process.execPath, [path.join(__dirname, 'generate-store-assets.mjs')], {
  stdio: 'inherit',
});

// 2. Verify release binary exists
const exePath = path.join(rootDir, 'src-tauri', 'target', 'release', 'folioboard-desktop.exe');
if (!fs.existsSync(exePath)) {
  console.error(`Missing release binary: ${exePath}\nRun "npm run desktop:build" first.`);
  process.exit(1);
}

// 3. Stage MSIX package folder
const stageDir = path.join(rootDir, 'src-tauri', 'target', 'msix-stage');
const stageAssetsDir = path.join(stageDir, 'Assets');
fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageAssetsDir, { recursive: true });

fs.copyFileSync(exePath, path.join(stageDir, 'folioboard-desktop.exe'));
const manifestSrc = path.join(rootDir, 'src-tauri', 'msix', 'AppxManifest.xml');
const manifestXml = fs
  .readFileSync(manifestSrc, 'utf8')
  .replace(/Version="[^"]+"/, `Version="${version}.0"`);
fs.writeFileSync(path.join(stageDir, 'AppxManifest.xml'), manifestXml);

const assetsSrcDir = path.join(rootDir, 'src-tauri', 'msix', 'Assets');
for (const file of fs.readdirSync(assetsSrcDir)) {
  fs.copyFileSync(path.join(assetsSrcDir, file), path.join(stageAssetsDir, file));
}

// 4. Locate Windows SDK tools (makeappx.exe & makepri.exe)
function findWindowsSdkTool(toolName) {
  const kitsBin = 'C:\\Program Files (x86)\\Windows Kits\\10\\bin';
  if (!fs.existsSync(kitsBin)) return null;
  const versions = fs
    .readdirSync(kitsBin)
    .filter((d) => /^\d+\.\d+\.\d+\.\d+$/.test(d))
    .sort()
    .reverse();
  for (const ver of versions) {
    const candidate = path.join(kitsBin, ver, 'x64', toolName);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

const makeappx = findWindowsSdkTool('makeappx.exe');
if (!makeappx) {
  console.error('Could not locate Windows 10/11 SDK makeappx.exe. Install Windows SDK to pack MSIX.');
  process.exit(1);
}

// 5. Generate a single merged resources.pri so scale-200 and unplated taskbar assets are indexed for Store certification
const makepri = findWindowsSdkTool('makepri.exe');
if (makepri) {
  const priConfigPath = path.join(rootDir, 'src-tauri', 'target', 'priconfig.xml');
  const priOutPath = path.join(stageDir, 'resources.pri');
  execFileSync(makepri, ['createconfig', '/cf', priConfigPath, '/dq', 'en-US', '/pv', '10.0.0', '/o'], {
    stdio: 'inherit',
  });
  // Remove split-packaging rules so a single flat .msix gets one unified resources.pri (no resources.scale-200.pri)
  const priConfigXml = fs
    .readFileSync(priConfigPath, 'utf8')
    .replace(/<packaging>[\s\S]*?<\/packaging>/i, '');
  fs.writeFileSync(priConfigPath, priConfigXml, 'utf8');
  execFileSync(
    makepri,
    [
      'new',
      '/pr',
      stageDir,
      '/cf',
      priConfigPath,
      '/mn',
      path.join(stageDir, 'AppxManifest.xml'),
      '/of',
      priOutPath,
      '/o',
    ],
    { stdio: 'inherit' }
  );
  fs.rmSync(priConfigPath, { force: true });
}

const outMsix = path.join(rootDir, `FolioBoard-${version}-x64.msix`);
execFileSync(makeappx, ['pack', '/o', '/d', stageDir, '/p', outMsix], {
  stdio: 'inherit',
});

const stats = fs.statSync(outMsix);
console.log(
  `\nBuilt Microsoft Store MSIX package: ${outMsix} (${(stats.size / (1024 * 1024)).toFixed(2)} MiB)`
);
