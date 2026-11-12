import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FolderOpen,
  FolderSync,
  Image as ImageIcon,
  Upload,
  X,
} from 'lucide-react';
import type { CanvasElement } from '../../types/whiteboard';
import {
  exportCanvasToPngDataUrl,
  exportCanvasToSvg,
  getBoardBounds,
  parseAtelierDocument,
  serializeAtelierDocument,
  triggerBrowserDownload,
} from '../../utils/exportBoard';
import {
  compileBoardToReactTailwindProject,
  parseReactJsxToCanvasElements,
} from '../../services/codebaseSync';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  boardTitle: string;
  elements: CanvasElement[];
  darkMode: boolean;
  reducedMotion: boolean;
  onImportAtelierBoard: (title: string, elements: CanvasElement[]) => void;
  onAppendElements?: (elements: CanvasElement[]) => void;
  onNotify: (msg: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  boardTitle,
  elements,
  darkMode,
  reducedMotion,
  onImportAtelierBoard,
  onAppendElements,
  onNotify,
}) => {
  const [busyPng, setBusyPng] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCodeFile, setSelectedCodeFile] = useState<string>('src/App.tsx');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsxInputRef = useRef<HTMLInputElement | null>(null);

  const safeSlug =
    boardTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'atelier-board';

  const generatedRepoFiles = React.useMemo(
    () => (open ? compileBoardToReactTailwindProject(boardTitle, elements) : {}),
    [open, boardTitle, elements]
  );

  const handleSyncReactTailwindBundle = async () => {
    try {
      const picker = (window as any).showDirectoryPicker;
      if (typeof picker === 'function') {
        const rootDir = await picker({ mode: 'readwrite' });
        for (const [relPath, content] of Object.entries(generatedRepoFiles)) {
          const segments = relPath.split('/');
          const fileName = segments.pop()!;
          let dir = rootDir;
          for (const seg of segments) {
            dir = await dir.getDirectoryHandle(seg, { create: true });
          }
          const fh = await dir.getFileHandle(fileName, { create: true });
          const writable = await fh.createWritable();
          await writable.write(content);
          await writable.close();
        }
        onNotify(`Synced ${Object.keys(generatedRepoFiles).length} React/Tailwind files to local folder`);
        return;
      }
    } catch {
      // Fall back to bundle download if cancelled or unsupported
    }

    const blob = new Blob([JSON.stringify(generatedRepoFiles, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    triggerBrowserDownload(`${safeSlug}.atelier-codebundle.json`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    onNotify(`Downloaded ${Object.keys(generatedRepoFiles).length}-file React + Tailwind code bundle`);
  };

  const handleImportJsxFiles = async (fileList: FileList) => {
    const fileMap: Record<string, string> = {};
    for (const file of Array.from(fileList)) {
      fileMap[file.name] = await file.text();
    }
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
    const imported = parseReactJsxToCanvasElements(fileMap, { x: 180, y: 180 }, maxZ);
    if (imported.length > 0) {
      if (onAppendElements) {
        onAppendElements(imported);
      } else {
        onImportAtelierBoard(boardTitle, [...elements, ...imported]);
      }
      onNotify(`Imported ${imported.length} React JSX component(s) onto canvas`);
      onClose();
    }
  };

  const bounds = getBoardBounds(elements, 64);

  const handleDownloadSvg = () => {
    const svg = exportCanvasToSvg(boardTitle, elements, darkMode);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerBrowserDownload(`${safeSlug}.svg`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    onNotify('Exported crisp vector SVG');
  };

  const handleCopySvg = () => {
    const svg = exportCanvasToSvg(boardTitle, elements, darkMode);
    navigator.clipboard?.writeText(svg).catch(() => {});
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 1800);
    onNotify('Copied SVG markup to clipboard');
  };

  const handleDownloadPng = async () => {
    setBusyPng(true);
    setErrorMsg(null);
    try {
      const dataUrl = await exportCanvasToPngDataUrl(boardTitle, elements, darkMode, 2);
      triggerBrowserDownload(`${safeSlug}@2x.png`, dataUrl);
      onNotify('Exported 2x Retina PNG');
    } catch {
      setErrorMsg('Could not rasterize PNG in this environment — try Vector SVG.');
    } finally {
      setBusyPng(false);
    }
  };

  const handleSaveProjectFile = () => {
    const raw = serializeAtelierDocument(boardTitle, elements);
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerBrowserDownload(`${safeSlug}.atelier`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    onNotify(`Saved ${safeSlug}.atelier project file`);
  };

  const handleOpenProjectFile = async (file: File) => {
    setErrorMsg(null);
    try {
      const text = await file.text();
      const doc = parseAtelierDocument(text);
      onImportAtelierBoard(doc.title, doc.elements);
      onClose();
    } catch {
      setErrorMsg('Invalid .atelier project file. Please choose a valid Atelier JSON file.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
          />

          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className={`relative z-10 w-[min(94vw,620px)] rounded-3xl border flex flex-col overflow-hidden ${
              darkMode
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-2xl'
                : 'bg-white border-zinc-200 text-zinc-900 shadow-2xl'
            }`}
          >
            <div className="px-6 py-4 border-b border-zinc-500/15 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Export & Project File Studio</h2>
                  <p className="text-xs text-zinc-500">
                    {elements.length} items · {bounds.width} × {bounds.height}pt canvas bounds
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* 2x Retina PNG */}
                <button
                  type="button"
                  disabled={busyPng}
                  onClick={handleDownloadPng}
                  className={`p-4 rounded-2xl border text-left flex flex-col justify-between gap-3 transition ${
                    darkMode
                      ? 'bg-zinc-800/60 border-zinc-700 hover:border-indigo-500'
                      : 'bg-zinc-50/80 border-zinc-200 hover:bg-white hover:border-indigo-500'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500">
                      @2x RETINA
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-bold">
                      {busyPng ? 'Rendering 2x PNG…' : 'Export High-DPI PNG'}
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Crisp {bounds.width * 2} × {bounds.height * 2}px raster snapshot for decks & Slack
                    </p>
                  </div>
                </button>

                {/* Pure Vector SVG */}
                <div
                  className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                    darkMode
                      ? 'bg-zinc-800/60 border-zinc-700'
                      : 'bg-zinc-50/80 border-zinc-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-500 flex items-center justify-center">
                      <FileCode2 className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-500">
                      VECTOR SVG
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-bold">Scalable Vector SVG</div>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Editable Bezier curves, frames & shapes for Figma or Illustrator
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleDownloadSvg}
                      className="flex-1 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold transition"
                    >
                      Download .svg
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySvg}
                      className="px-2.5 py-1.5 rounded-xl border border-zinc-500/25 hover:bg-zinc-500/10 text-[11px] font-medium flex items-center gap-1"
                    >
                      {copiedSvg ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      {copiedSvg ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Portable .atelier Project Save / Open */}
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                  darkMode ? 'bg-zinc-950/60 border-zinc-800' : 'bg-indigo-50/50 border-indigo-200/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                    <FileJson className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold">Portable .atelier Project File</div>
                    <p className="text-[11px] text-zinc-500">
                      Save full interactive widgets, frames & connections offline or open an existing board
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleSaveProjectFile}
                    className="flex-1 sm:flex-initial px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Save .atelier
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 sm:flex-initial px-3 py-2 rounded-xl border border-zinc-500/30 hover:bg-zinc-500/10 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Open…
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".atelier,.json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleOpenProjectFile(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="text-xs text-rose-500 font-medium px-1">{errorMsg}</div>
              )}

              {/* 2-Way React + Tailwind Codebase & Design-System Sync */}
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  darkMode ? 'bg-zinc-950/70 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-fuchsia-500/15 text-fuchsia-500 flex items-center justify-center">
                      <Code2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">2-Way React + Tailwind Code Sync</div>
                      <p className="text-[11px] text-zinc-500">
                        Export tokens + wired screens to repo or import .tsx/.jsx back to canvas
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSyncReactTailwindBundle}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-semibold"
                    >
                      <FolderSync className="w-3.5 h-3.5" />
                      Sync Codebase
                    </button>
                    <button
                      type="button"
                      onClick={() => jsxInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-500/30 hover:bg-zinc-500/10 text-xs font-semibold"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Import .tsx/.jsx
                    </button>
                    <input
                      ref={jsxInputRef}
                      type="file"
                      multiple
                      accept=".tsx,.jsx,.ts,.js"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          handleImportJsxFiles(e.target.files);
                        }
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>

                {Object.keys(generatedRepoFiles).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {Object.keys(generatedRepoFiles).map((fname) => (
                        <button
                          key={fname}
                          type="button"
                          onClick={() => setSelectedCodeFile(fname)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-mono whitespace-nowrap transition ${
                            selectedCodeFile === fname
                              ? 'bg-fuchsia-600 text-white'
                              : 'bg-zinc-500/15 hover:bg-zinc-500/25'
                          }`}
                        >
                          {fname}
                        </button>
                      ))}
                    </div>
                    <pre className="max-h-36 overflow-auto rounded-xl bg-zinc-950 text-indigo-200 p-3 text-[10px] font-mono leading-relaxed">
                      {generatedRepoFiles[selectedCodeFile] || generatedRepoFiles['src/App.tsx']}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
