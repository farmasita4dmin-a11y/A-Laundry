'use client';

import React, { useState } from 'react';
import {
  Printer,
  Bluetooth,
  Cable,
  Usb,
  X,
  CheckCircle2,
  AlertCircle,
  Unplug,
  SlidersHorizontal,
  FileText,
  Wallet,
  Info,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

const SAMPLE_RECEIPT = {
  businessName: 'A Laundry',
  tagline: 'more than just clean',
  branchName: 'Cabang Contoh Pusat',
  branchAddress: 'Jl. Melati No. 12, Jakarta',
  branchPhone: '0812-3456-7890',
  openHours: '08:00 - 21:00',
  orderCode: 'AL-DEMO-0001',
  orderDate: new Date().toLocaleDateString('id-ID'),
  customerName: 'Budi Santoso',
  customerPhone: '0812-0000-1111',
  estimatedFinish: 'Besok 17:00',
  statusLabel: 'Diterima',
  cashierName: 'Kasir Demo',
  items: [
    { name: 'Cuci Komplit Reguler', qty: 3, unit: 'kg', price: 8000, subtotal: 24000 },
    { name: 'Bedcover / Selimut', qty: 1, unit: 'pcs', price: 25000, subtotal: 25000 },
  ],
  totalQtyLabel: '3 kg, 1 item',
  totalAmount: 49000,
  paidAmount: 50000,
  paymentMethodLabel: 'Tunai',
  paymentStatusLabel: 'Lunas',
  notes: 'Pisahkan baju putih',
};

/**
 * Komponen modal siap pakai untuk mengatur koneksi printer thermal universal
 * (Bluetooth BLE seperti Xantri BT-58D, USB Serial, dan WebUSB).
 */
export function PrinterSettingsModal({
  open,
  onClose,
  printer,
  sampleReceipt = SAMPLE_RECEIPT,
  logoUrl = '/assets/aistudio/Winking_Laundry_Hanger_Mascot_94726584.png',
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!printer) return null;

  const {
    isConnected,
    isConnecting,
    printerName,
    connectionType,
    paperSize,
    isPrinting,
    printProgress,
    error,
    chunkSize,
    chunkDelayMs,
    baudRate,
    autoCut,
    openDrawer,
    printLogo,
    support,
    setPaperSize,
    setChunkSize,
    setChunkDelayMs,
    setBaudRate,
    setAutoCut,
    setOpenDrawer,
    setPrintLogo,
    clearError,
    connectBluetooth,
    connectSerial,
    connectUSB,
    disconnect,
    testPrint,
    printReceipt,
    openCashDrawer,
  } = printer;

  const applyBt58Preset = () => {
    setPaperSize('58mm');
    setChunkSize(64);
    setChunkDelayMs(45);
    setAutoCut(false);
  };

  const apply80mmFastPreset = () => {
    setPaperSize('80mm');
    setChunkSize(256);
    setChunkDelayMs(15);
    setAutoCut(true);
  };

  const connectionLabel =
    connectionType === 'bluetooth'
      ? 'Bluetooth (BLE)'
      : connectionType === 'serial'
        ? 'USB Serial'
        : connectionType === 'usb'
          ? 'WebUSB'
          : 'Belum Terhubung';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/55 backdrop-blur-[1px] no-print"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white border border-[#E2E8EA] rounded-xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
                  <Printer className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-[#0D1B1E] truncate">
                    Pengaturan Printer Thermal
                  </h2>
                  <p className="text-xs text-[#5D7277] truncate">
                    Kompatibel 58mm (Xantri BT-58D, dll.) &amp; 80mm (Epson, Blueprint, Panda, VSC)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                aria-label="Tutup pengaturan printer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {/* Status Koneksi */}
              <div
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isConnected
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-[#F4F7F7] border-[#E2E8EA]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {isConnected ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-[#5D7277] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0D1B1E] truncate">
                      {isConnected ? printerName || 'Printer Terhubung' : 'Printer Belum Terhubung'}
                    </p>
                    <p className="text-xs text-[#5D7277]">
                      {isConnected
                        ? `${connectionLabel} · Kertas ${paperSize} (${paperSize === '80mm' ? 48 : 32} char)`
                        : 'Pilih metode koneksi Bluetooth atau USB di bawah ini.'}
                    </p>
                  </div>
                </div>
                {isConnected && (
                  <button
                    type="button"
                    onClick={disconnect}
                    disabled={isPrinting}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    Putuskan
                  </button>
                )}
              </div>

              {/* Peringatan HTTPS / Dukungan Browser */}
              {support.isClient && !support.isSecureContext && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Web Bluetooth dan Web Serial wajib dijalankan melalui <strong>HTTPS</strong> atau{' '}
                    <strong>localhost</strong>.
                  </span>
                </div>
              )}

              {/* Pesan Error */}
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearError}
                    className="text-red-500 hover:text-red-800 shrink-0"
                    aria-label="Tutup pesan error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Progress Cetak */}
              {isPrinting && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-[#0F766E]">
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Mengirim data struk ke printer...
                    </span>
                    <span className="font-mono tabular-nums">{printProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F766E] transition-all duration-150"
                      style={{ width: `${printProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Pilih Metode Koneksi */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#0D1B1E]">Hubungkan Printer</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={connectBluetooth}
                    disabled={isConnecting || isPrinting || !support.bluetooth}
                    className={`p-3 rounded-xl border text-left transition-colors disabled:opacity-50 ${
                      connectionType === 'bluetooth'
                        ? 'border-[#0F766E] bg-teal-50/70'
                        : 'border-[#E2E8EA] bg-white hover:border-[#0F766E]/60 hover:bg-[#F8FAFB]'
                    }`}
                  >
                    <Bluetooth className="w-4 h-4 text-[#0F766E] mb-1.5" />
                    <p className="text-xs font-semibold text-[#0D1B1E]">Bluetooth</p>
                    <p className="text-[11px] text-[#5D7277]">
                      {support.bluetooth ? 'Android & Desktop' : 'Tidak didukung'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={connectSerial}
                    disabled={isConnecting || isPrinting || !support.serial}
                    className={`p-3 rounded-xl border text-left transition-colors disabled:opacity-50 ${
                      connectionType === 'serial'
                        ? 'border-[#0F766E] bg-teal-50/70'
                        : 'border-[#E2E8EA] bg-white hover:border-[#0F766E]/60 hover:bg-[#F8FAFB]'
                    }`}
                  >
                    <Cable className="w-4 h-4 text-[#0F766E] mb-1.5" />
                    <p className="text-xs font-semibold text-[#0D1B1E]">USB Serial</p>
                    <p className="text-[11px] text-[#5D7277]">
                      {support.serial ? 'Desktop COM/USB' : 'Tidak didukung'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={connectUSB}
                    disabled={isConnecting || isPrinting || !support.usb}
                    className={`p-3 rounded-xl border text-left transition-colors disabled:opacity-50 ${
                      connectionType === 'usb'
                        ? 'border-[#0F766E] bg-teal-50/70'
                        : 'border-[#E2E8EA] bg-white hover:border-[#0F766E]/60 hover:bg-[#F8FAFB]'
                    }`}
                  >
                    <Usb className="w-4 h-4 text-[#0F766E] mb-1.5" />
                    <p className="text-xs font-semibold text-[#0D1B1E]">WebUSB</p>
                    <p className="text-[11px] text-[#5D7277]">
                      {support.usb ? 'Desktop Direct USB' : 'Tidak didukung'}
                    </p>
                  </button>
                </div>
              </div>

              {/* Lebar Kertas */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#0D1B1E]">Ukuran Kertas Struk</p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={applyBt58Preset}
                      className="text-[11px] font-medium text-[#0F766E] hover:underline"
                    >
                      Preset BT-58D
                    </button>
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={apply80mmFastPreset}
                      className="text-[11px] font-medium text-[#0F766E] hover:underline"
                    >
                      Preset 80mm
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaperSize('58mm')}
                    className={`px-4 py-2.5 rounded-lg border text-left transition-colors ${
                      paperSize === '58mm'
                        ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                        : 'border-[#E2E8EA] bg-white text-[#0D1B1E] hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold">58mm</p>
                    <p className="text-[11px] opacity-80">32 karakter · Xantri BT-58D</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaperSize('80mm')}
                    className={`px-4 py-2.5 rounded-lg border text-left transition-colors ${
                      paperSize === '80mm'
                        ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                        : 'border-[#E2E8EA] bg-white text-[#0D1B1E] hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold">80mm</p>
                    <p className="text-[11px] opacity-80">48 karakter · Epson / Blueprint</p>
                  </button>
                </div>
              </div>

              {/* Opsi Cetak */}
              <div className="space-y-2 border-t border-[#EDF2F3] pt-4">
                <label className="flex items-center gap-2.5 text-sm text-[#0D1B1E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={printLogo}
                    onChange={(e) => setPrintLogo(e.target.checked)}
                    className="w-4 h-4 accent-[#0F766E] rounded"
                  />
                  <span>Cetak logo toko (raster bitmap ESC/POS)</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-[#0D1B1E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCut}
                    onChange={(e) => setAutoCut(e.target.checked)}
                    className="w-4 h-4 accent-[#0F766E] rounded"
                  />
                  <span>Potong kertas otomatis setelah cetak (GS V)</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-[#0D1B1E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={openDrawer}
                    onChange={(e) => setOpenDrawer(e.target.checked)}
                    className="w-4 h-4 accent-[#0F766E] rounded"
                  />
                  <span>Buka laci kasir otomatis saat cetak struk (ESC p)</span>
                </label>
              </div>

              {/* Pengaturan Lanjutan (Chunking & Baud Rate) */}
              <div className="border-t border-[#EDF2F3] pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#5D7277] hover:text-[#0D1B1E]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {showAdvanced ? 'Sembunyikan' : 'Tampilkan'} Pengaturan Lanjutan (Chunking &amp; Serial)
                </button>

                {showAdvanced && (
                  <div className="mt-3 p-4 rounded-xl bg-[#F4F7F7] border border-[#E2E8EA] grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#5D7277]">
                        Ukuran Chunk (20–512 B)
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={512}
                        step={4}
                        value={chunkSize}
                        onChange={(e) => setChunkSize(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#5D7277]">
                        Jeda Chunk (0–250 ms)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={250}
                        step={5}
                        value={chunkDelayMs}
                        onChange={(e) => setChunkDelayMs(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#5D7277]">
                        Baud Rate (Serial)
                      </label>
                      <select
                        value={baudRate}
                        onChange={(e) => setBaudRate(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E2E8EA] rounded-lg"
                      >
                        <option value={9600}>9600</option>
                        <option value={19200}>19200</option>
                        <option value={38400}>38400</option>
                        <option value={115200}>115200</option>
                      </select>
                    </div>
                    <p className="sm:col-span-3 text-[11px] text-[#5D7277] leading-relaxed">
                      Tip: Untuk <strong>Xantri BT-58D</strong> atau printer Bluetooth murah yang
                      sering terpotong saat mencetak struk panjang/logo, gunakan chunk{' '}
                      <strong>20–64 byte</strong> dengan jeda <strong>40–60 ms</strong>.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Aksi */}
            <div className="px-6 py-4 border-t border-[#E2E8EA] bg-[#F8FAFB] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!isConnected || isPrinting}
                  onClick={testPrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-white border border-[#0F766E]/30 hover:bg-teal-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Test Print
                </button>
                <button
                  type="button"
                  disabled={!isConnected || isPrinting}
                  onClick={() => printReceipt(sampleReceipt, { logoUrl })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Cetak Struk Contoh
                </button>
                <button
                  type="button"
                  disabled={!isConnected || isPrinting}
                  onClick={openCashDrawer}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                  title="Buka laci kasir (ESC p)"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Laci Kasir
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-[#0D1B1E] rounded-lg"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
