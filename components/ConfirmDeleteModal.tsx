'use client';

import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface ConfirmDeleteDetail {
  label: string;
  value: string;
  mono?: boolean;
}

export interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  details?: ConfirmDeleteDetail[];
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  details,
  confirmLabel = 'Ya, Hapus',
  onConfirm,
  onClose,
}: ConfirmDeleteModalProps) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0B1618]/50 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          onClick={() => {
            if (!busy) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h2 id="confirm-delete-title" className="text-base font-semibold text-[#0D1B1E]">
                  {title}
                </h2>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="p-1.5 text-[#5D7277] hover:bg-slate-100 rounded-lg disabled:opacity-50"
                aria-label="Tutup konfirmasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

              {details && details.length > 0 && (
                <div className="bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg p-3.5 space-y-1.5 text-xs">
                  {details.map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-3">
                      <span className="text-[#5D7277] shrink-0">{row.label}</span>
                      <span
                        className={`text-right truncate max-w-[240px] ${
                          row.mono
                            ? 'font-mono font-semibold text-[#0D1B1E] tabular-nums'
                            : 'font-medium text-[#0D1B1E]'
                        }`}
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-[#E2E8EA] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                {busy ? 'Menghapus...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
