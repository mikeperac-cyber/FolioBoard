import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  auditTokens,
  auditComponentRegressions,
} from '../../scripts/verify-non-text-contrast.mjs';

const ROOT = path.resolve(__dirname, '../..');

describe('WCAG 2.2 SC 1.4.11 Non-text Contrast', () => {
  it('syncs settings.darkMode to document.documentElement.dataset.theme in App.tsx', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    expect(appSource).toMatch(/document\.documentElement\.dataset\.theme\s*=\s*settings\.darkMode\s*\?\s*'dark'\s*:\s*'light'/);
  });

  it('achieves >= 3.0:1 contrast for all semantic light and dark control tokens in src/index.css', () => {
    const cssSource = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
    const results = auditTokens(cssSource);
    expect(results.length).toBeGreaterThanOrEqual(40);
    const failures = results.filter((r) => !r.pass);
    expect(failures).toEqual([]);
  });

  it('has zero interactive form controls, switches, or outlined buttons using failing zinc border classes', () => {
    const violations = auditComponentRegressions(path.join(ROOT, 'src/components'));
    expect(violations).toEqual([]);
  });
});
