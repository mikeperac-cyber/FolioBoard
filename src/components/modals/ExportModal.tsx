import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  FolderOpen,
  FolderSync,
  Globe,
  Image as ImageIcon,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { FormFieldError } from '../common/FormFieldError';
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
import {
  convertUrlMetadataToCanvas,
  extractSlidesFromPdfBytes,
  generateMultiPagePdfBytes,
  validatePublicImportUrl,
} from '../../services/documentDeckEngine';
import { csvToSwimlane } from '../../services/autoLayoutEngine';
import {
  AccessibleTab,
  AccessibleTabList,
  AccessibleTabPanel,
  AccessibleTabs,
} from '../a11y/AccessibleTabs';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  boardTitle: string;
  elements: CanvasElement[];
  darkMode: boolean;
  canvasBg?: string;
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
  canvasBg,
  reducedMotion,
  onImportAtelierBoard,
  onAppendElements,
  onNotify,
}) => {
  const [busyPng, setBusyPng] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [errorState, setErrorState] = useState<{
    source: 'project-file' | 'pdf-file' | 'csv-file' | 'url' | 'jsx-file' | 'general';
    message: string;
  } | null>(null);
  const [selectedCodeFile, setSelectedCodeFile] = useState<string>('src/App.tsx');
  const [importUrl, setImportUrl] = useState('');
  const [busyUrl, setBusyUrl] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsxInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const exportErrorId = 'export-modal-error';

  useEffect(() => {
    if (open) {
      setErrorState(null);
    }
  }, [open]);

  const safeSlug =
    boardTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'folioboard';

  const generatedRepoFiles = React.useMemo(
    () => (open ? compileBoardToReactTailwindProject(boardTitle, elements) : {}),
    [open, boardTitle, elements]
  );

  const generatedCodeFileNames = React.useMemo(
    () => Object.keys(generatedRepoFiles),
    [generatedRepoFiles]
  );

  const activeCodeFile =
    generatedCodeFileNames.includes(selectedCodeFile)
      ? selectedCodeFile
      : generatedCodeFileNames[0] || '';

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
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
      // Fall back to bundle download if unsupported
    }

    const blob = new Blob([JSON.stringify(generatedRepoFiles, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    triggerBrowserDownload(`${safeSlug}.folio-codebundle.json`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    onNotify(`Downloaded ${Object.keys(generatedRepoFiles).length}-file React + Tailwind code bundle`);
  };

  const handleImportJsxFiles = async (fileList: FileList) => {
    setErrorState(null);
    try {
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
      } else {
        setErrorState({
          source: 'jsx-file',
          message: 'No parseable JSX components found in selected file(s).',
        });
      }
    } catch {
      setErrorState({
        source: 'jsx-file',
        message: 'Could not read or parse selected JSX file(s).',
      });
    }
  };

  const bounds = getBoardBounds(elements, 64);

  const handleDownloadSvg = () => {
    const svg = exportCanvasToSvg(boardTitle, elements, darkMode, canvasBg);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerBrowserDownload(`${safeSlug}.svg`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    onNotify('Exported crisp vector SVG');
  };

  const handleCopySvg = () => {
    const svg = exportCanvasToSvg(boardTitle, elements, darkMode, canvasBg);
    if (!navigator.clipboard?.writeText) {
      setErrorState({
        source: 'general',
        message: 'Clipboard API unavailable in this browser context.',
      });
      return;
    }
    navigator.clipboard
      .writeText(svg)
      .then(() => {
        setCopiedSvg(true);
        setTimeout(() => setCopiedSvg(false), 1800);
        onNotify('Copied SVG markup to clipboard');
      })
      .catch(() => {
        setErrorState({
          source: 'general',
          message: 'Could not copy SVG to clipboard.',
        });
      });
  };

  const handleDownloadPng = async () => {
    setBusyPng(true);
    setErrorState(null);
    try {
      const dataUrl = await exportCanvasToPngDataUrl(boardTitle, elements, darkMode, 2, canvasBg);
      triggerBrowserDownload(`${safeSlug}@2x.png`, dataUrl);
      onNotify('Exported 2x Retina PNG');
    } catch {
      setErrorState({
        source: 'general',
        message: 'Could not rasterize PNG in this environment — try Vector SVG.',
      });
    } finally {
      setBusyPng(false);
    }
  };

  const handleSaveProjectFile = () => {
    const raw = serializeAtelierDocument(boardTitle, elements);
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerBrowserDownload(`${safeSlug}.folio`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    onNotify(`Saved ${safeSlug}.folio project file`);
  };

  const handleExportPdfDeck = () => {
    const pdfBytes = generateMultiPagePdfBytes(boardTitle, elements);
    const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    triggerBrowserDownload(`${safeSlug}-deck.pdf`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    const slideCount = Math.max(1, elements.filter((e) => e.type === 'frame').length);
    onNotify(`Exported ${slideCount}-page PDF-1.4 slide deck`);
  };

  const handleImportPdfDeck = async (file: File) => {
    setErrorState(null);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
      const imported = extractSlidesFromPdfBytes(buf, file.name, { x: 140, y: 140 }, maxZ);
      if (onAppendElements) onAppendElements(imported);
      else onImportAtelierBoard(boardTitle, [...elements, ...imported]);
      onNotify(
        `Imported ${imported.filter((e) => e.type === 'frame').length} slide frame(s) from ${file.name}`
      );
      onClose();
    } catch {
      setErrorState({
        source: 'pdf-file',
        message: `Could not import PDF "${file.name}".`,
      });
    }
  };

  const handleImportCsvSwimlane = async (file: File) => {
    setErrorState(null);
    try {
      const csvText = await file.text();
      const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
      const { lane, cards } = csvToSwimlane(csvText, { x: 160, y: 160 }, maxZ);
      const batch = [lane, ...cards];
      if (onAppendElements) onAppendElements(batch);
      else onImportAtelierBoard(boardTitle, [...elements, ...batch]);
      onNotify(`Imported CSV Swimlane (${lane.columns.length} cols, ${cards.length} cards)`);
      onClose();
    } catch {
      setErrorState({
        source: 'csv-file',
        message: `Could not import CSV "${file.name}".`,
      });
    }
  };

  const handleImportPublicUrl = async () => {
    setErrorState(null);
    const check = validatePublicImportUrl(importUrl);
    if (!check.valid) {
      setErrorState({
        source: 'url',
        message: check.reason || 'Blocked URL',
      });
      return;
    }
    setBusyUrl(true);
    try {
      let meta = {
        url: importUrl.trim(),
        title: new URL(importUrl.trim()).hostname,
        headings: [new URL(importUrl.trim()).pathname || 'Landing Experience'],
        ctas: ['Explore', 'Get Started'],
      };
      try {
        const resp = await fetch('/api/import/url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: importUrl.trim() }),
        });
        if (resp.ok) {
          const json = await resp.json();
          if (json && typeof json.url === 'string') meta = json;
        } else {
          const errJson = await resp.json().catch(() => ({}));
          if (resp.status === 400 && errJson?.error) {
            setErrorState({ source: 'url', message: errJson.error });
            return;
          }
        }
      } catch {
        // Offline / desktop standalone fallback uses parsed public URL structure
      }

      const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
      const spawned = convertUrlMetadataToCanvas(meta, { x: 150, y: 150 }, maxZ);
      if (onAppendElements) onAppendElements(spawned);
      else onImportAtelierBoard(boardTitle, [...elements, ...spawned]);
      setImportUrl('');
      onNotify(`Imported live URL card & headings from ${meta.title}`);
      onClose();
    } finally {
      setBusyUrl(false);
    }
  };

  const handleOpenProjectFile = async (file: File) => {
    setErrorState(null);
    try {
      const text = await file.text();
      const doc = parseAtelierDocument(text);
      onImportAtelierBoard(doc.title, doc.elements);
      onClose();
    } catch {
      setErrorState({
        source: 'project-file',
        message: 'Invalid .folio / .atelier project file. Please choose a valid FolioBoard JSON file.',
      });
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
                    <div className="text-xs font-bold">Portable .folio Project File</div>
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
                    <Download className="w-3.5 h-3.5" /> Save .folio
                  </button>
                  <button
                    type="button"
                    aria-invalid={errorState?.source === 'project-file' ? true : undefined}
                    aria-describedby={
                      errorState?.source === 'project-file' ? exportErrorId : undefined
                    }
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex-1 sm:flex-initial px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      errorState?.source === 'project-file'
                        ? 'border-rose-500 text-rose-500 hover:bg-rose-500/10'
                        : 'border-zinc-500/30 hover:bg-zinc-500/10'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Open…
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    aria-label="Open .folio project file"
                    aria-invalid={errorState?.source === 'project-file' ? true : undefined}
                    aria-describedby={
                      errorState?.source === 'project-file' ? exportErrorId : undefined
                    }
                    accept=".folio,.atelier,.json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleOpenProjectFile(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              <FormFieldError
                id={exportErrorId}
                variant="banner"
                message={errorState?.message}
              />

              {/* Multi-Page PDF Deck Export + PDF / CSV / Live Public URL Importer */}
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  darkMode ? 'bg-zinc-950/70 border-zinc-800' : 'bg-sky-50/40 border-sky-200/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">
                        Multi-Page PDF Slide Deck & Document / URL Importer
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Export Section Frames as landscape PDF-1.4 slides, or import PDFs, CSVs & live URLs
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleExportPdfDeck}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export PDF Deck
                    </button>
                    <button
                      type="button"
                      aria-invalid={errorState?.source === 'pdf-file' ? true : undefined}
                      aria-describedby={
                        errorState?.source === 'pdf-file' ? exportErrorId : undefined
                      }
                      onClick={() => pdfInputRef.current?.click()}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                        errorState?.source === 'pdf-file'
                          ? 'border-rose-500 text-rose-500 hover:bg-rose-500/10'
                          : 'border-zinc-500/30 hover:bg-zinc-500/10'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Import .pdf
                    </button>
                    <button
                      type="button"
                      aria-invalid={errorState?.source === 'csv-file' ? true : undefined}
                      aria-describedby={
                        errorState?.source === 'csv-file' ? exportErrorId : undefined
                      }
                      onClick={() => csvInputRef.current?.click()}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                        errorState?.source === 'csv-file'
                          ? 'border-rose-500 text-rose-500 hover:bg-rose-500/10'
                          : 'border-zinc-500/30 hover:bg-zinc-500/10'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      Import .csv
                    </button>
                    <input
                      ref={pdfInputRef}
                      type="file"
                      aria-label="Import PDF file"
                      aria-invalid={errorState?.source === 'pdf-file' ? true : undefined}
                      aria-describedby={
                        errorState?.source === 'pdf-file' ? exportErrorId : undefined
                      }
                      accept=".pdf,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImportPdfDeck(f);
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={csvInputRef}
                      type="file"
                      aria-label="Import CSV file"
                      aria-invalid={errorState?.source === 'csv-file' ? true : undefined}
                      aria-describedby={
                        errorState?.source === 'csv-file' ? exportErrorId : undefined
                      }
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImportCsvSwimlane(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Globe className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      aria-label="Import public URL"
                      aria-invalid={errorState?.source === 'url' ? true : undefined}
                      aria-describedby={
                        errorState?.source === 'url' ? exportErrorId : undefined
                      }
                      value={importUrl}
                      onChange={(e) => {
                        if (errorState?.source === 'url') {
                          setErrorState(null);
                        }
                        setImportUrl(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleImportPublicUrl();
                      }}
                      placeholder="https://stripe.com/docs — import live page headings & CTAs…"
                      className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                        errorState?.source === 'url'
                          ? 'border-rose-500 bg-rose-500/5 text-rose-500'
                          : darkMode
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                          : 'bg-white border-zinc-200 text-zinc-900'
                      }`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busyUrl || !importUrl.trim()}
                    onClick={handleImportPublicUrl}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold shrink-0"
                  >
                    {busyUrl ? 'Importing…' : 'Import URL'}
                  </button>
                </div>
              </div>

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

                {generatedCodeFileNames.length > 0 && (
                  <AccessibleTabs
                    tabs={generatedCodeFileNames}
                    activeTab={activeCodeFile}
                    onChange={setSelectedCodeFile}
                  >
                    <div className="space-y-1.5">
                      <AccessibleTabList
                        aria-label="Generated code files"
                        className="flex items-center gap-1.5 overflow-x-auto pb-1"
                      >
                        {generatedCodeFileNames.map((fname) => (
                          <AccessibleTab
                            key={fname}
                            value={fname}
                            className={`px-2 py-1 rounded-lg text-[10px] font-mono whitespace-nowrap transition ${
                              activeCodeFile === fname
                                ? 'bg-fuchsia-600 text-white'
                                : 'bg-zinc-500/15 hover:bg-zinc-500/25'
                            }`}
                          >
                            {fname}
                          </AccessibleTab>
                        ))}
                      </AccessibleTabList>
                      {generatedCodeFileNames.map((fname) => (
                        <AccessibleTabPanel key={fname} value={fname}>
                          <pre className="max-h-36 overflow-auto rounded-xl bg-zinc-950 text-indigo-200 p-3 text-[10px] font-mono leading-relaxed">
                            {generatedRepoFiles[fname]}
                          </pre>
                        </AccessibleTabPanel>
                      ))}
                    </div>
                  </AccessibleTabs>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
