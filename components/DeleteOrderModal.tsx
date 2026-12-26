'use client';

import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatDateIndo, formatRupiah, type LaundryOrder } from '@/lib/types';

interface DeleteOrderModalProps {
  order: LaundryOrder | null;
  onConfirm: (order: LaundryOrder) => Promise<void>;
  onClose: () => void;
}

export function DeleteOrderModal({ order, onConfirm, onClose }: DeleteOrderModalProps) {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    if (!order || deleting) return;
    setDeleting(true);
    try {
      await onConfirm(order);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AnimatePresence>
      {order && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-order-title"
          onClick={() => {
            if (!deleting) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h2 id="delete-order-title" className="text-base font-semibold text-slate-900">
                  Hapus Pesanan
                </h2>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={onClose}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg disabled:opacity-50"
                aria-label="Tutup konfirmasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                Tindakan ini hanya tersedia untuk pemilik dan akan menghapus pesanan beserta kode
                pelacakannya secara permanen.
              </p>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Kode Nota</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {order.orderCode}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Pelanggan</span>
                  <span className="font-medium text-slate-900 truncate max-w-[220px]">
                    {order.customerName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Cabang</span>
                  <span className="text-slate-700 truncate max-w-[220px]">
                    {order.branchName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Tanggal</span>
                  <span className="text-slate-700 tabular-nums">
                    {formatDateIndo(order.orderDate)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200">
                  <span className="text-slate-500">Total Tagihan</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(order.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                {deleting ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
