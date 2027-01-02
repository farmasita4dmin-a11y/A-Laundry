'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { X, Printer, MessageCircle, Copy, Check, Bluetooth, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BRAND_LOGO_PATH,
  BRAND_TAGLINE,
  RECEIPT_POWERED_BY,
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
import { useThermalPrinter } from '@/hooks/useThermalPrinter';
import { PrinterSettingsModal } from './PrinterSettingsModal';

interface ReceiptModalProps {
  order: LaundryOrder | null;
  branch?: Branch;
  settings: AppSetting | null;
  onClose: () => void;
}

export function ReceiptModal({ order, branch, settings, onClose }: ReceiptModalProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [printerModalOpen, setPrinterModalOpen] = useState(false);
  const thermal = useThermalPrinter();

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

  const buildThermalPayload = () => {
    if (!order) return null;
    return {
      businessName,
      tagline: BRAND_TAGLINE,
      branchName: order.branchName,
      branchAddress: branch?.address || '',
      branchPhone: branch?.phone || '',
      openHours: branch?.openHours || '08:00 - 21:00',
      orderCode: order.orderCode,
      orderDate: formatDateIndo(order.orderDate),
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      estimatedFinish: order.estimatedFinish,
      statusLabel: ORDER_STATUS_MAP[order.status].label,
      cashierName: order.createdByName || 'Kasir',
      items: order.items,
      totalQtyLabel: order.totalQtyLabel,
      totalAmount: order.totalAmount,
      paidAmount: order.paidAmount,
      paymentMethodLabel: PAYMENT_METHOD_LABELS[order.paymentMethod],
      paymentStatusLabel: PAYMENT_STATUS_LABELS[order.paymentStatus],
      notes: order.notes || '',
    };
  };

  const handleThermalPrint = async () => {
    const payload = buildThermalPayload();
    if (!payload) return;
    if (!thermal.isConnected) {
      setPrinterModalOpen(true);
      return;
    }
    const ok = await thermal.printReceipt(payload, { logoUrl: BRAND_LOGO_PATH });
    if (ok) {
      showToast(`Nota ${order?.orderCode} terkirim ke ${thermal.printerName || 'printer thermal'}.`);
    } else {
      showToast(thermal.error || 'Gagal mencetak ke printer thermal.', 'error');
    }
  };

  return (
    <>
      <AnimatePresence>
      {order && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50 backdrop-blur-[1px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#E2E8EA] rounded-xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8EA] no-print">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E8EA] p-0.5 flex items-center justify-center shrink-0">
                  <Image
                    src={BRAND_LOGO_PATH}
                    alt="Logo A Laundry"
                    width={32}
                    height={29}
                    priority
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#0D1B1E]">Nota / Kwitansi</h2>
                  <p className="text-xs text-[#5D7277] font-mono tabular-nums">{order.orderCode}</p>
                </div>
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
            <div className="overflow-y-auto p-5 bg-[#F4F7F7] flex-1">
              <div
                id="printable-receipt"
                className="bg-white border border-[#E2E8EA] rounded-lg p-6 mx-auto max-w-sm text-[#0D1B1E] space-y-4"
              >
                {/* Brand & Branch */}
                <div className="text-center border-b border-dashed border-slate-300 pb-4 space-y-1">
                  <div className="flex justify-center mb-1.5">
                    <Image
                      src={BRAND_LOGO_PATH}
                      alt={businessName}
                      width={96}
                      height={88}
                      priority
                      referrerPolicy="no-referrer"
                      className="w-24 h-auto object-contain"
                    />
                  </div>
                  <h3 className="text-lg font-bold tracking-tight text-[#0D1B1E]">
                    {businessName}
                  </h3>
                  <p className="text-[11px] italic font-medium text-[#0F766E] tracking-wide">
                    {BRAND_TAGLINE}
                  </p>
                  <p className="text-xs font-medium text-slate-700">{order.branchName}</p>
                  {branch?.address && (
                    <p className="text-[11px] text-[#5D7277] leading-snug">{branch.address}</p>
                  )}
                  <p className="text-[11px] text-[#5D7277] tabular-nums">
                    WA: {branch?.phone || '-'} · Buka: {branch?.openHours || '08:00 - 21:00'}
                  </p>
                </div>

                {/* Order Meta */}
                <div className="text-xs space-y-1.5 border-b border-dashed border-slate-300 pb-4">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5D7277]">Kode Nota</span>
                    <span className="font-mono font-semibold tabular-nums">{order.orderCode}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5D7277]">Tanggal</span>
                    <span className="tabular-nums">{formatDateIndo(order.orderDate)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5D7277]">Pelanggan</span>
                    <span className="font-medium text-right">{order.customerName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5D7277]">WhatsApp</span>
                    <span className="tabular-nums">{order.customerPhone}</span>
                  </div>
                  {order.customerAddress && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#5D7277] shrink-0">Alamat</span>
                      <span className="text-right text-[11px] leading-snug">{order.customerAddress}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5D7277]">Estimasi Selesai</span>
                    <span className="tabular-nums font-medium">{order.estimatedFinish}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5D7277]">Status</span>
                    <span className="font-medium">{ORDER_STATUS_MAP[order.status].label}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5D7277]">Karyawan / Kasir</span>
                    <span className="font-medium text-right">{order.createdByName}</span>
                  </div>
                </div>

                {/* Line Items */}
                <div className="border-b border-dashed border-slate-300 pb-4 space-y-2">
                  <p className="text-[11px] font-semibold text-[#5D7277]">Rincian Cucian</p>
                  {order.items.map((item, idx) => (
                    <div key={`${item.name}-${idx}`} className="text-xs space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-[#0D1B1E]">{item.name}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5D7277] tabular-nums">
                        {item.qty} {item.unit} × {formatRupiah(item.price)}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="text-xs space-y-1.5">
                  <div className="flex justify-between text-sm font-bold text-[#0D1B1E]">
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
                    <span className="text-[#5D7277]">Status Bayar</span>
                    <span className="font-semibold">{PAYMENT_STATUS_LABELS[order.paymentStatus]}</span>
                  </div>
                </div>

                {order.notes && (
                  <div className="text-[11px] text-slate-600 bg-slate-50 rounded p-2 border border-[#EDF2F3]">
                    Catatan: {order.notes}
                  </div>
                )}

                <div className="pt-3 border-t border-dashed border-slate-300 text-center space-y-1">
                  <p className="text-[11px] text-slate-600">
                    Terima kasih telah memilih {businessName} —{' '}
                    <span className="italic text-[#0F766E] font-medium">{BRAND_TAGLINE}</span>.
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Simpan kode nota ini untuk melacak status cucian Anda.
                  </p>
                  <p className="pt-2 mt-2 border-t border-slate-200 text-[10px] font-semibold text-slate-600 tracking-tight select-none">
                    {RECEIPT_POWERED_BY}
                  </p>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-5 py-4 border-t border-[#E2E8EA] bg-white flex flex-wrap items-center gap-2 no-print">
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
                onClick={handleThermalPrint}
                disabled={thermal.isPrinting}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-[#0F766E] bg-teal-50 border border-[#0F766E]/30 hover:bg-teal-100 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                title={
                  thermal.isConnected
                    ? `Cetak ke ${thermal.printerName} (${thermal.paperSize})`
                    : 'Hubungkan printer thermal Bluetooth/USB'
                }
              >
                <Bluetooth className="w-4 h-4 shrink-0" />
                {thermal.isPrinting ? `${thermal.printProgress}%` : 'Thermal'}
              </button>
              <button
                type="button"
                onClick={() => setPrinterModalOpen(true)}
                className="inline-flex items-center justify-center p-2.5 text-slate-600 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg transition-colors"
                title="Pengaturan printer thermal"
                aria-label="Pengaturan printer thermal"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
              >
                <Printer className="w-4 h-4 shrink-0" />
                Cetak Nota
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Disalin' : 'Salin'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </AnimatePresence>

      <PrinterSettingsModal
        open={printerModalOpen}
        onClose={() => setPrinterModalOpen(false)}
        printer={thermal}
        sampleReceipt={buildThermalPayload() || undefined}
        logoUrl={BRAND_LOGO_PATH}
      />
    </>
  );
}
