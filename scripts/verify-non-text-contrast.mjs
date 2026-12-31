#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function hexToRgb(hex) {
  const clean = hex.trim().replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function blend(fg, bg, alpha) {
  return fg.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha)));
}

function relLuminance([r, g, b]) {
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(c1, c2) {
  const l1 = relLuminance(Array.isArray(c1) ? c1 : hexToRgb(c1));
  const l2 = relLuminance(Array.isArray(c2) ? c2 : hexToRgb(c2));
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function parseCssTokens(cssContent) {
  const extractVars = (block) => {
    const vars = {};
    const re = /(--control-[a-z-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g;
    let m;
    while ((m = re.exec(block)) !== null) {
      vars[m[1]] = m[2].toLowerCase();
    }
    return vars;
  };

  const lightMatch = cssContent.match(/:root[^{]*\{([^}]*)\}/);
  const darkMatch = cssContent.match(/\[data-theme="dark"\][^{]*\{([^}]*)\}/);

  return {
    light: lightMatch ? extractVars(lightMatch[1]) : {},
    dark: darkMatch ? extractVars(darkMatch[1]) : {},
  };
}

export function auditTokens(cssContent) {
  const { light, dark } = parseCssTokens(cssContent);

  const lightSurfaces = {
    'white (#ffffff)': hexToRgb('#ffffff'),
    'zinc-50 (#fafafa)': hexToRgb('#fafafa'),
    'zinc-50/70 over white': blend(hexToRgb('#fafafa'), hexToRgb('#ffffff'), 0.7),
    'zinc-100 (#f4f4f5)': hexToRgb('#f4f4f5'),
  };

  const darkSurfaces = {
    'zinc-950 (#09090b)': hexToRgb('#09090b'),
    'zinc-900 (#18181b)': hexToRgb('#18181b'),
    'zinc-800/45 over zinc-900': blend(hexToRgb('#27272a'), hexToRgb('#18181b'), 0.45),
    'zinc-800 (#27272a)': hexToRgb('#27272a'),
  };

  const checks = [];
  const check = (name, fg, bg, min = 3.0) => {
    if (!fg || !bg) {
      checks.push({ name, ratio: 0, min, pass: false, reason: 'Missing token' });
      return;
    }
    const ratio = contrastRatio(fg, bg);
    checks.push({ name, ratio, min, pass: ratio >= min });
  };

  // Light theme checks
  for (const [surfName, surfRgb] of Object.entries(lightSurfaces)) {
    check(`light --control-border vs ${surfName}`, light['--control-border'], surfRgb);
    check(`light --control-border-hover vs ${surfName}`, light['--control-border-hover'], surfRgb);
    check(`light --control-btn-border vs ${surfName}`, light['--control-btn-border'], surfRgb);
    check(`light --control-focus-ring vs ${surfName}`, light['--control-focus-ring'], surfRgb);
  }
  check(
    'light --control-switch-track-off vs zinc-50/70 row',
    light['--control-switch-track-off'],
    lightSurfaces['zinc-50/70 over white']
  );
  check(
    'light --control-switch-thumb-off vs --control-switch-track-off',
    light['--control-switch-thumb-off'],
    light['--control-switch-track-off']
  );
  check(
    'light --control-switch-track-on vs zinc-50/70 row',
    light['--control-switch-track-on'],
    lightSurfaces['zinc-50/70 over white']
  );
  check(
    'light --control-switch-thumb-on vs --control-switch-track-on',
    light['--control-switch-thumb-on'],
    light['--control-switch-track-on']
  );

  // Dark theme checks
  for (const [surfName, surfRgb] of Object.entries(darkSurfaces)) {
    check(`dark --control-border vs ${surfName}`, dark['--control-border'], surfRgb);
    check(`dark --control-border-hover vs ${surfName}`, dark['--control-border-hover'], surfRgb);
    check(`dark --control-btn-border vs ${surfName}`, dark['--control-btn-border'], surfRgb);
    check(`dark --control-focus-ring vs ${surfName}`, dark['--control-focus-ring'], surfRgb);
  }
  check(
    'dark --control-switch-border-off vs zinc-800/45 row',
    dark['--control-switch-border-off'],
    darkSurfaces['zinc-800/45 over zinc-900']
  );
  check(
    'dark --control-switch-border-off vs --control-switch-track-off',
    dark['--control-switch-border-off'],
    dark['--control-switch-track-off']
  );
  check(
    'dark --control-switch-thumb-off vs --control-switch-track-off',
    dark['--control-switch-thumb-off'],
    dark['--control-switch-track-off']
  );
  check(
    'dark --control-switch-track-on vs zinc-800/45 row',
    dark['--control-switch-track-on'],
    darkSurfaces['zinc-800/45 over zinc-900']
  );
  check(
    'dark --control-switch-thumb-on vs --control-switch-track-on',
    dark['--control-switch-thumb-on'],
    dark['--control-switch-track-on']
  );

  return checks;
}

function walkTsx(dir) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walkTsx(full));
    else if (full.endsWith('.tsx')) out.push(full);
  }
  return out.sort();
}

export function auditComponentRegressions(componentsDir) {
  const failingBorderRe =
    /\b(?:border-zinc-(?:200|700|800)(?:\/\d+)?|border-zinc-500\/(?:20|25|30))\b/;
  const interactiveTagRe = /<(input|select|textarea|button|a)\b(?:=>|[^>])*>/gs;
  const violations = [];

  for (const filePath of walkTsx(componentsDir)) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(ROOT, filePath);

    let match;
    while ((match = interactiveTagRe.exec(content)) !== null) {
      const snippet = match[0];
      const tag = match[1];
      if (failingBorderRe.test(snippet)) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          file: rel,
          line: lineNum,
          tag,
          match: snippet.match(failingBorderRe)[0],
        });
      }
      if (/role="switch"/.test(snippet) && /\bbg-zinc-(?:300|700)\b/.test(snippet)) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          file: rel,
          line: lineNum,
          tag: 'switch',
          match: snippet.match(/\bbg-zinc-(?:300|700)\b/)[0],
        });
      }
    }
  }

  return violations;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cssPath = path.join(ROOT, 'src', 'index.css');
  const appPath = path.join(ROOT, 'src', 'App.tsx');
  const componentsDir = path.join(ROOT, 'src', 'components');

  const cssContent = fs.readFileSync(cssPath, 'utf8');
  const appContent = fs.readFileSync(appPath, 'utf8');

  const tokenChecks = auditTokens(cssContent);
  const failedTokens = tokenChecks.filter((c) => !c.pass);
  const violations = auditComponentRegressions(componentsDir);
  const hasThemeSync = /document\.documentElement\.dataset\.theme\s*=/.test(appContent);

  console.log(`Checked ${tokenChecks.length} semantic non-text contrast pairs:`);
  for (const c of tokenChecks) {
    console.log(`  [${c.pass ? 'PASS' : 'FAIL'}] ${c.ratio.toFixed(2)}:1 — ${c.name}`);
  }
  console.log(`\nRoot data-theme sync in src/App.tsx: ${hasThemeSync ? 'PASS' : 'FAIL'}`);
  console.log(`Interactive control border regressions: ${violations.length}`);
  for (const v of violations) {
    console.log(`  [FAIL] ${v.file}:${v.line} <${v.tag}> uses failing class "${v.match}"`);
  }

  if (failedTokens.length > 0 || violations.length > 0 || !hasThemeSync) {
    process.exit(1);
  }
  console.log('\nAll WCAG 2.2 SC 1.4.11 non-text contrast checks passed.');
}
