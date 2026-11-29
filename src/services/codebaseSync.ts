import type { CanvasElement, UIPreviewElement } from '../types/whiteboard';
import { generateHarmonyPalette } from '../utils/geometry';
import {
  buildPrototypeFlowGraph,
  getPrototypeScreenLabel,
} from './prototypeGraph';

export interface ExtractedDesignTokens {
  colors: Record<string, string>;
  fontScale: number[];
  spacingBase: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toPascalIdentifier(raw: string, fallbackIndex: number): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  if (!cleaned || /^[0-9]/.test(cleaned)) {
    return `Screen${fallbackIndex + 1}${cleaned}`;
  }
  return cleaned;
}

export function extractDesignTokensFromBoard(
  elements: CanvasElement[]
): ExtractedDesignTokens {
  let seed = '#6366f1';
  let mode: 'analogous' | 'complementary' | 'triadic' | 'monochromatic' | 'pastel' =
    'analogous';
  let baseFont = 16;
  let ratio = 1.25;
  let spacingBase = 8;

  for (const el of elements) {
    if (el.type !== 'widget') continue;
    if (el.widgetKind === 'palette-generator') {
      if (typeof el.data?.seed === 'string' && el.data.seed.startsWith('#')) {
        seed = el.data.seed;
      }
      if (el.data?.mode) {
        mode = el.data.mode;
      }
    } else if (el.widgetKind === 'type-scale') {
      baseFont = Number(el.data?.baseSize) || 16;
      ratio = Number(el.data?.ratio) || 1.25;
    } else if (el.widgetKind === 'spacing-tokens') {
      spacingBase = Number(el.data?.baseUnit) || 8;
    }
  }

  const swatches = generateHarmonyPalette(seed, mode);
  const colors: Record<string, string> = {};
  swatches.forEach((hex, idx) => {
    colors[`brand-${idx + 1}`] = hex;
  });

  const fontScale = [-1, 0, 1, 2, 3].map((step) =>
    Math.round(baseFont * Math.pow(ratio, step))
  );

  return { colors, fontScale, spacingBase };
}

export function compileBoardToReactTailwindProject(
  boardTitle: string,
  elements: CanvasElement[]
): Record<string, string> {
  const tokens = extractDesignTokensFromBoard(elements);
  const graph = buildPrototypeFlowGraph(elements);
  const slug =
    boardTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'atelier-studio-app';

  const files: Record<string, string> = {};

  files['package.json'] = JSON.stringify(
    {
      name: slug,
      private: true,
      version: '0.1.0',
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'vite build',
      },
      dependencies: {
        react: '^19.0.0',
        'react-dom': '^19.0.0',
      },
      devDependencies: {
        '@tailwindcss/vite': '^4.0.0',
        '@types/react': '^19.0.0',
        '@types/react-dom': '^19.0.0',
        '@vitejs/plugin-react': '^4.3.4',
        tailwindcss: '^4.0.0',
        typescript: '^5.7.0',
        vite: '^6.1.0',
      },
    },
    null,
    2
  );

  files['vite.config.ts'] = [
    "import { defineConfig } from 'vite';",
    "import react from '@vitejs/plugin-react';",
    "import tailwindcss from '@tailwindcss/vite';",
    '',
    'export default defineConfig({',
    '  plugins: [react(), tailwindcss()],',
    '});',
  ].join('\n');

  files['index.html'] = [
    '<!doctype html>',
    '<html lang="en">',
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${escapeHtml(boardTitle)}</title>`,
    '  </head>',
    '  <body class="bg-zinc-950 text-zinc-100">',
    '    <div id="root"></div>',
    '    <script type="module" src="/src/main.tsx"></script>',
    '  </body>',
    '</html>',
  ].join('\n');

  files['src/main.tsx'] = [
    "import React from 'react';",
    "import { createRoot } from 'react-dom/client';",
    "import App from './App';",
    '',
    "createRoot(document.getElementById('root')!).render(",
    '  <React.StrictMode>',
    '    <App />',
    '  </React.StrictMode>',
    ');',
  ].join('\n');

  const cssVars = Object.entries(tokens.colors)
    .map(([k, hex]) => `  --color-${k}: ${hex};`)
    .concat(
      tokens.fontScale.map((px, i) => `  --font-step-${i + 1}: ${px}px;`),
      [`  --spacing-base: ${tokens.spacingBase}px;`]
    )
    .join('\n');

  files['src/tokens.css'] = `@import "tailwindcss";\n\n:root {\n${cssVars}\n}\n`;

  const usedNames = new Set<string>(['React', 'App']);
  const screenRecords = graph.screens.map((screen, idx) => {
    const label = getPrototypeScreenLabel(screen);
    const baseName = toPascalIdentifier(label, idx);
    let compName = baseName;
    let suffix = 2;
    while (usedNames.has(compName)) {
      compName = `${baseName}${suffix++}`;
    }
    usedNames.add(compName);

    const headline =
      screen.type === 'ui-preview' ? screen.headline : label;
    const subheadline =
      screen.type === 'ui-preview'
        ? screen.subheadline
        : 'Generated from Atelier Studio canvas';
    const primaryCta =
      screen.type === 'ui-preview' ? screen.primaryCta : 'Continue';
    const secondaryCta =
      screen.type === 'ui-preview' ? screen.secondaryCta : 'Back';

    files[`src/components/${compName}.tsx`] = [
      "import React from 'react';",
      '',
      `export interface ${compName}Props {`,
      '  onPrimary?: () => void;',
      '  onSecondary?: () => void;',
      '}',
      '',
      `export const ${compName}: React.FC<${compName}Props> = ({ onPrimary, onSecondary }) => (`,
      '  <section className="max-w-xl mx-auto rounded-3xl border border-zinc-800 bg-zinc-900/90 p-8 space-y-4 shadow-xl">',
      `    <h1 className="text-2xl font-bold tracking-tight">{${JSON.stringify(headline)}}</h1>`,
      `    <p className="text-sm text-zinc-400">{${JSON.stringify(subheadline)}}</p>`,
      '    <div className="flex items-center gap-3 pt-2">',
      '      <button onClick={onPrimary} className="px-4 py-2 rounded-xl bg-[var(--color-brand-1)] text-white font-semibold">',
      `        {${JSON.stringify(primaryCta)}}`,
      '      </button>',
      '      <button onClick={onSecondary} className="px-4 py-2 rounded-xl border border-zinc-700 text-zinc-300">',
      `        {${JSON.stringify(secondaryCta)}}`,
      '      </button>',
      '    </div>',
      '  </section>',
      ');',
    ].join('\n');

    return {
      id: screen.id,
      compName,
      headline,
      transitions: graph.transitionsBySource[screen.id] || [],
    };
  });

  const importsBlock = screenRecords
    .map((r) => `import { ${r.compName} } from './components/${r.compName}';`)
    .join('\n');

  const initialScreenId = graph.startScreenId || screenRecords[0]?.id || 'home';
  const casesBlock =
    screenRecords.length > 0
      ? screenRecords
          .map((r) => {
            const pri = r.transitions.find((t) => t.trigger === 'primary-cta') || r.transitions[0];
            const sec = r.transitions.find((t) => t.trigger === 'secondary-cta');
            return [
              `    case ${JSON.stringify(r.id)}:`,
              `      // ${r.headline.replace(/[\r\n]+/g, ' ')}`,
              `      return <${r.compName} onPrimary={${
                pri ? `() => setActiveScreen(${JSON.stringify(pri.targetId)})` : 'undefined'
              }} onSecondary={${
                sec ? `() => setActiveScreen(${JSON.stringify(sec.targetId)})` : 'undefined'
              }} />;`,
            ].join('\n');
          })
          .join('\n')
      : `    default:\n      return <div className="p-8">{${JSON.stringify(boardTitle)}}</div>;`;

  files['src/App.tsx'] = [
    "import React, { useState } from 'react';",
    "import './tokens.css';",
    importsBlock,
    '',
    'export function App() {',
    `  const [activeScreen, setActiveScreen] = useState(${JSON.stringify(initialScreenId)});`,
    '  switch (activeScreen) {',
    casesBlock,
    ...(screenRecords.length > 0
      ? [
          '    default:',
          `      return <div className="p-8">{${JSON.stringify(boardTitle)}}</div>;`,
        ]
      : []),
    '  }',
    '}',
    '',
    'export default App;',
  ]
    .filter(Boolean)
    .join('\n');

  return files;
}

function stripTags(html: string): string {
  const unwrapped = html.replace(/\{\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*\}/g, (_m, lit: string) => {
    try {
      return JSON.parse(lit.startsWith("'") ? `"${lit.slice(1, -1).replace(/"/g, '\\"')}"` : lit);
    } catch {
      return lit.slice(1, -1);
    }
  });
  return unwrapped.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export function parseReactJsxToCanvasElements(
  files: Record<string, string>,
  anchor: { x: number; y: number },
  startZ: number
): CanvasElement[] {
  const results: CanvasElement[] = [];
  const now = Date.now();
  let zCursor = startZ;
  let colIdx = 0;

  for (const [filePath, source] of Object.entries(files)) {
    if (!source || !source.trim()) continue;
    if (/\.(json|css|scss|md|txt|html|svg|yml|yaml|lock)$/i.test(filePath)) continue;
    const baseName =
      filePath
        .split(/[\\/]/)
        .pop()
        ?.replace(/\.(tsx|jsx|ts|js)$/i, '') || `Component ${colIdx + 1}`;

    const headingMatch = source.match(/<h[1-4]\b(?:"[^"]*"|'[^']*'|\{[^}]*\}|[^>])*>([\s\S]*?)<\/h[1-4]>/i);
    const paraMatch = source.match(/<p\b(?:"[^"]*"|'[^']*'|\{[^}]*\}|[^>])*>([\s\S]*?)<\/p>/i);
    const buttonMatches = Array.from(
      source.matchAll(/<button\b(?:"[^"]*"|'[^']*'|\{[^}]*\}|[^>])*>([\s\S]*?)<\/button>/gi)
    ).map((m) => stripTags(m[1]));

    const headline = headingMatch ? stripTags(headingMatch[1]) : baseName;
    const subheadline = paraMatch
      ? stripTags(paraMatch[1])
      : `Imported from ${filePath}`;
    const primaryCta = buttonMatches[0] || 'Continue →';
    const secondaryCta = buttonMatches[1] || 'Inspect JSX';

    const lower = `${filePath} ${headline} ${subheadline}`.toLowerCase();
    const variant: UIPreviewElement['variant'] =
      lower.includes('price') || lower.includes('plan') || lower.includes('$')
        ? 'pricing'
        : lower.includes('pay') || lower.includes('checkout')
        ? 'checkout'
        : lower.includes('dash') || lower.includes('metric')
        ? 'dashboard'
        : 'onboarding';

    const uiEl: UIPreviewElement = {
      id: `jsx-import-${now}-${colIdx}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'ui-preview',
      title: baseName,
      variant,
      headline,
      subheadline,
      primaryCta,
      secondaryCta,
      codeSnippet: source.trim().slice(0, 2400),
      x: Math.round(anchor.x + colIdx * 380),
      y: Math.round(anchor.y),
      width: 350,
      height: 270,
      color: '#6366f1',
      zIndex: zCursor++,
      updatedAt: now + colIdx,
    };
    results.push(uiEl);
    colIdx++;
  }

  return results;
}
