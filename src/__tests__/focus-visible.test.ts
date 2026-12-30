import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC_DIR = path.resolve(__dirname, '..');

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx|css)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Keyboard focus-visible accessibility guard', () => {
  it('defines theme-aware focus-visible tokens and @layer base :focus-visible rule in src/index.css', () => {
    const cssPath = path.join(SRC_DIR, 'index.css');
    const css = fs.readFileSync(cssPath, 'utf-8');

    expect(css).toContain('--studio-focus-ring:');
    expect(css).toContain('--studio-focus-ring-offset:');
    expect(css).toMatch(/:root\s*\{[^}]*--studio-focus-ring:/s);
    expect(css).toMatch(/\.dark\s*\{[^}]*--studio-focus-ring:/s);
    expect(css).toMatch(/@layer\s+base\s*\{[\s\S]*:focus-visible\s*\{[\s\S]*outline:/);
  });

  it('has zero bare outline-none classes in src/ without a paired focus-visible: utility', () => {
    const files = collectSourceFiles(SRC_DIR);
    const violations: string[] = [];

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/\boutline-none\b/.test(line) && !/\bfocus-visible:/.test(line)) {
          const relPath = path.relative(SRC_DIR, filePath);
          violations.push(`src/${relPath}:${idx + 1}: ${line.trim()}`);
        }
      });
    }

    expect(
      violations,
      `Found bare outline-none without paired focus-visible: utility:\n${violations.join('\n')}`
    ).toEqual([]);
  });
});
