import React from 'react';
import { Check, Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { Logo } from './Logo';

interface InstallModalProps {
  open: boolean;
  canPrompt: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInstalled: boolean;
  statusMessage: string | null;
  onPromptInstall: () => void;
  onClose: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({
  open,
  canPrompt,
  isIOS,
  isAndroid,
  isInstalled,
  statusMessage,
  onPromptInstall,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 pb-8 sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo size={40} />
            <div>
              <h2
                id="install-modal-title"
                className="text-lg font-semibold text-[#1E293B] dark:text-white"
              >
                Install Expensio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Progressive Web App · Offline Ready
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close install dialog"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {isInstalled ? (
            <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4">
              <Check className="text-[#10B981] shrink-0 mt-0.5" size={18} />
              <p className="text-sm text-emerald-900 dark:text-emerald-200">
                Expensio is already running in installed app mode on this device.
              </p>
            </div>
          ) : canPrompt ? (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Install Expensio on your home screen or desktop for faster launch, full-screen focus, and offline access to your encrypted expense records.
              </p>
              <button
                type="button"
                onClick={onPromptInstall}
                className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
              >
                <Download size={18} />
                Install App Now
              </button>
            </>
          ) : isIOS ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#1E293B] dark:text-white">
                <Smartphone size={18} className="text-[#10B981]" />
                Add to Home Screen on iPhone or iPad
              </div>
              <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
                <li>
                  Open this page in <strong>Safari</strong> if you are in another browser.
                </li>
                <li>
                  Tap the <strong className="inline-flex items-center gap-1"><Share size={14} /> Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Confirm the name <strong>Expensio</strong> and tap <strong>Add</strong>.
                </li>
              </ol>
            </div>
          ) : isAndroid ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#1E293B] dark:text-white">
                <Smartphone size={18} className="text-[#10B981]" />
                Install on Android
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Your browser has not offered an automatic prompt yet. To install manually in Chrome or Edge:
              </p>
              <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
                <li>Tap the browser menu button (three dots) in the top right.</li>
                <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm installation to launch Expensio as a standalone web app.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#1E293B] dark:text-white">
                <Monitor size={18} className="text-[#10B981]" />
                Install on Desktop
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Direct install prompting is currently unavailable in this browser context. On Chrome, Edge, or Brave, click the install icon in the address bar or open the browser menu and select <strong>Install Expensio</strong>.
              </p>
            </div>
          )}

          {statusMessage && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-3 py-2">
              {statusMessage}
            </p>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
            Expensio installs as a Progressive Web App over HTTPS — not a native Android APK. Your expense data stays stored locally in your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
};
