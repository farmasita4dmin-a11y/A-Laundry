'use client';

import React, { useMemo, useState } from 'react';
import { X, Printer, MessageCircle, Copy, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  buildWaUrl,
  composeReceiptWaMessage,
  formatDateIndo,
  formatRupiah,
  ORDER_STATUS_MAP,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type AppSetting,
  type Branch,
  type LaundryOrder,
} from '@/lib/types';
import { useToast } from './ToastProvider';

interface ReceiptModalProps {
  order: LaundryOrder | null;
  branch?: Branch;
  settings: AppSetting | null;
  onClose: () => void;
}

export function ReceiptModal({ order, branch, settings, onClose }: ReceiptModalProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const waMessage = useMemo(() => {
    if (!order) return '';
    return composeReceiptWaMessage(order, settings);
  }, [order, settings]);

  const waUrl = order ? buildWaUrl(order.customerPhone, waMessage) : '#';
  const businessName = settings?.businessName || 'A Laundry';
  const remaining = order ? Math.max(0, order.totalAmount - order.paidAmount) : 0;

  const handleCopy = async () => {
    if (!waMessage) return;
    try {
      await navigator.clipboard.writeText(waMessage);
      setCopied(true);
      showToast('Pesan nota disalin ke clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Gagal menyalin pesan.', 'error');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <AnimatePresence>
      {order && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[1px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 no-print">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Nota / Kwitansi</h2>
                <p className="text-xs text-slate-500 font-mono tabular-nums">{order.orderCode}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="Tutup nota"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Printable Receipt Body */}
            <div className="overflow-y-auto p-5 bg-[#F8FAFC] flex-1">
              <div
                id="printable-receipt"
                className="bg-white border border-slate-200 rounded-lg p-6 mx-auto max-w-sm text-slate-900 space-y-4"
              >
                {/* Brand & Branch */}
                <div className="text-center border-b border-dashed border-slate-300 pb-4 space-y-1">
                  <h3 className="text-lg font-bold tracking-tight text-slate-900">
                    {businessName}
                  </h3>
                  <p className="text-xs font-medium text-slate-700">{order.branchName}</p>
                  {branch?.address && (
                    <p className="text-[11px] text-slate-500 leading-snug">{branch.address}</p>
                  )}
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    WA: {branch?.phone || '-'} · Buka: {branch?.openHours || '08:00 - 21:00'}
                  </p>
                </div>

                {/* Order Meta */}
                <div className="text-xs space-y-1.5 border-b border-dashed border-slate-300 pb-4">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Kode Nota</span>
                    <span className="font-mono font-semibold tabular-nums">{order.orderCode}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Tanggal</span>
                    <span className="tabular-nums">{formatDateIndo(order.orderDate)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Pelanggan</span>
                    <span className="font-medium text-right">{order.customerName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">WhatsApp</span>
                    <span className="tabular-nums">{order.customerPhone}</span>
                  </div>
                  {order.customerAddress && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 shrink-0">Alamat</span>
                      <span className="text-right text-[11px] leading-snug">{order.customerAddress}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Estimasi Selesai</span>
                    <span className="tabular-nums font-medium">{order.estimatedFinish}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Status</span>
                    <span className="font-medium">{ORDER_STATUS_MAP[order.status].label}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Kasir</span>
                    <span>{order.createdByName}</span>
                  </div>
                </div>

                {/* Line Items */}
                <div className="border-b border-dashed border-slate-300 pb-4 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-500">Rincian Cucian</p>
                  {order.items.map((item, idx) => (
                    <div key={`${item.name}-${idx}`} className="text-xs space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-slate-900">{item.name}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {item.qty} {item.unit} × {formatRupiah(item.price)}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="text-xs space-y-1.5">
                  <div className="flex justify-between text-sm font-bold text-slate-900">
                    <span>Total ({order.totalQtyLabel})</span>
                    <span className="font-mono tabular-nums">{formatRupiah(order.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Dibayar ({PAYMENT_METHOD_LABELS[order.paymentMethod]})</span>
                    <span className="font-mono tabular-nums">{formatRupiah(order.paidAmount)}</span>
                  </div>
                  {remaining > 0 && (
                    <div className="flex justify-between text-red-700 font-medium">
                      <span>Sisa Tagihan</span>
                      <span className="font-mono tabular-nums">{formatRupiah(remaining)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">Status Bayar</span>
                    <span className="font-semibold">{PAYMENT_STATUS_LABELS[order.paymentStatus]}</span>
                  </div>
                </div>

                {order.notes && (
                  <div className="text-[11px] text-slate-600 bg-slate-50 rounded p-2 border border-slate-100">
                    Catatan: {order.notes}
                  </div>
                )}

                <div className="pt-3 border-t border-dashed border-slate-300 text-center space-y-1">
                  <p className="text-[11px] text-slate-600">
                    Terima kasih telah memilih {businessName}.
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Simpan kode nota ini untuk melacak status cucian Anda.
                  </p>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-5 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center gap-2 no-print">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                Kirim ke WhatsApp
              </a>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg transition-colors whitespace-nowrap"
              >
                <Printer className="w-4 h-4 shrink-0" />
                Cetak Nota
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Disalin' : 'Salin'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
