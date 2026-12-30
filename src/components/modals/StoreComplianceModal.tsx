import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  HardDrive,
  Info,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  computeLocalStorageFootprintBytes,
  exportFullWorkspaceBackup,
  restoreFullWorkspaceBackup,
} from '../../services/premiumStudioEngine';
import { triggerBrowserDownload } from '../../utils/exportBoard';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';
import { FormFieldError } from '../common/FormFieldError';
import { useTwoStepConfirm } from '../../hooks/useTwoStepConfirm';

interface StoreComplianceModalProps {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onAfterRestore: () => void;
}

export const StoreComplianceModal: React.FC<StoreComplianceModalProps> = ({
  open,
  darkMode,
  onClose,
  onNotify,
  onAfterRestore,
}) => {
  const [storageInfo, setStorageInfo] = useState({ totalBytes: 0, keyCount: 0 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const clearConfirm = useTwoStepConfirm();
  const errorId = 'store-compliance-error';

  useEffect(() => {
    if (open) {
      setStorageInfo(computeLocalStorageFootprintBytes());
      clearConfirm.reset();
      setErrorMsg(null);
    }
  }, [open, clearConfirm.reset]);

  const handleDownloadBackup = () => {
    const archive = exportFullWorkspaceBackup();
    const blob = new Blob([JSON.stringify(archive, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerBrowserDownload(`folioboard-backup-${stamp}.folio-backup.json`, url);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    onNotify(`Backed up ${Object.keys(archive.entries).length} FolioBoard records`);
  };

  const handleImportBackup = async (file: File) => {
    setErrorMsg(null);
    try {
      const raw = await file.text();
      const { restoredKeys } = restoreFullWorkspaceBackup(raw);
      setStorageInfo(computeLocalStorageFootprintBytes());
      onNotify(`Restored ${restoredKeys} FolioBoard record(s) from backup`);
      onAfterRestore();
    } catch {
      setErrorMsg('Selected file is not a valid FolioBoard v5 backup archive.');
    }
  };

  const executeClearLocalData = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('atelier_')) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      setStorageInfo(computeLocalStorageFootprintBytes());
      onNotify(`Cleared ${keysToRemove.length} local FolioBoard data entries`);
      onAfterRestore();
    } catch {
      setErrorMsg('Could not clear local storage in this environment.');
    }
  };

  const confirmClear = clearConfirm.isArmed('clear-local-data');
  const clearBtnProps = clearConfirm.getButtonProps('clear-local-data', {
    idleLabel: 'Reset & Wipe All Local Studio Data',
    armedLabel: 'Click Again to Permanently Wipe Local Data',
    onConfirm: executeClearLocalData,
  });

  const surfaceCls = darkMode
    ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
    : 'bg-white border-zinc-200 text-zinc-900';
  const cardCls = darkMode
    ? 'bg-zinc-800/65 border-zinc-700/80'
    : 'bg-zinc-50 border-zinc-200';
  const kb = (storageInfo.totalBytes / 1024).toFixed(1);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className={`relative z-10 w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden ${surfaceCls}`}
          >
            <div className="px-5 py-4 border-b border-zinc-500/15 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                <div>
                  <h2 className="text-sm font-bold">
                    FolioBoard v5.0 — Privacy, Backup & About
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    Local-first desktop & web studio · Zero hidden telemetry
                  </p>
                </div>
              </div>
              <IconButton
                label="Close Privacy & Backup"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
              >
                <X className="w-4 h-4" />
              </IconButton>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <FormFieldError id={errorId} variant="banner" message={errorMsg} />

              {/* Full Workspace Backup & Restore */}
              <div className={`p-3.5 rounded-2xl border space-y-2.5 ${cardCls}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold">
                    <HardDrive className="w-4 h-4 text-indigo-500" />
                    <span>Full Workspace Backup & Portability</span>
                  </div>
                  <span className="text-[10px] font-mono opacity-65">
                    {kb} KB · {storageInfo.keyCount} records
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Export all boards, folders, named snapshots, customization themes, personal notes, and saved reusable components into a single offline archive.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Full Backup
                  </button>
                  <button
                    type="button"
                    aria-invalid={errorMsg ? true : undefined}
                    aria-describedby={errorMsg ? errorId : undefined}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex-1 py-2 px-3 rounded-xl border font-semibold flex items-center justify-center gap-1.5 transition ${
                      errorMsg
                        ? 'border-rose-500 text-rose-500 hover:bg-rose-500/10'
                        : 'border-zinc-500/25 hover:bg-zinc-500/10'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Restore Backup
                  </button>
                  <AccessibleInput
                    srOnlyLabel="Restore backup archive"
                    ref={fileInputRef}
                    type="file"
                    aria-invalid={errorMsg ? true : undefined}
                    aria-describedby={errorMsg ? errorId : undefined}
                    accept=".json,.folio-backup.json,.atelier-backup.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImportBackup(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              {/* Privacy & Permissions Statement */}
              <div className={`p-3.5 rounded-2xl border space-y-2 ${cardCls}`}>
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Privacy & Data Controls</span>
                </div>
                <ul className="text-[11px] text-zinc-500 space-y-1 list-disc pl-4">
                  <li>
                    <strong>Local-First Storage:</strong> Boards, notes, API keys, and components are stored locally on your device. No analytics or ad tracking.
                  </li>
                  <li>
                    <strong>Optional Network Features:</strong> AI providers, URL embeds, and live collaboration only transmit data when explicitly invoked by you.
                  </li>
                  <li>
                    <strong>Optional Microphone:</strong> Used solely for Push-to-Talk voice commands or WebRTC room huddles when you click Start.
                  </li>
                </ul>
                <div className="pt-1">
                  <button
                    type="button"
                    {...clearBtnProps}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition ${
                      confirmClear
                        ? 'bg-rose-600 text-white hover:bg-rose-500'
                        : 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {confirmClear
                      ? 'Click Again to Permanently Wipe Local Data'
                      : 'Reset & Wipe All Local Studio Data'}
                  </button>
                </div>
              </div>

              {/* About & Diagnostics */}
              <div className={`p-3.5 rounded-2xl border space-y-1.5 ${cardCls}`}>
                <div className="flex items-center gap-2 font-semibold">
                  <Info className="w-4 h-4 text-sky-500" />
                  <span>About FolioBoard</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-zinc-500 font-mono">
                  <div>Version: 5.0.0</div>
                  <div>Package: Windows MSIX Ready</div>
                  <div>Widgets: 18 Interactive</div>
                  <div>Templates: 55 Slide-Ready</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
