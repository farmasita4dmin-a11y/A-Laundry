'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Printer,
  Bluetooth,
  Cable,
  Sparkles,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Info,
  ArrowLeft,
  ShieldCheck,
  MonitorSmartphone,
  Settings,
} from 'lucide-react';
import { useThermalPrinter } from '@/hooks/useThermalPrinter';
import { PrinterSettingsModal } from '@/components/PrinterSettingsModal';
import {
  formatRupiahPlain,
  PAPER_CHARS,
  RECEIPT_POWERED_BY_TEXT,
} from '@/utils/escposBuilder';

const DEMO_ORDER = {
  businessName: 'A Laundry',
  tagline: 'more than just clean',
  branchName: 'Cabang Pusat Kemang',
  branchAddress: 'Jl. Kemang Raya No. 45, Jakarta Selatan',
  branchPhone: '0812-3456-7890',
  openHours: '08:00 - 21:00',
  orderCode: 'KMG-270101-4821',
  orderDate: '1 Jan 2027',
  customerName: 'Siti Rahma',
  customerPhone: '0812-8899-7766',
  estimatedFinish: 'Besok 17:00',
  statusLabel: 'Diterima',
  cashierName: 'Andi (Kasir)',
  items: [
    { name: 'Cuci Komplit Reguler', qty: 4.5, unit: 'kg', price: 8000, subtotal: 36000 },
    { name: 'Bedcover / Selimut', qty: 1, unit: 'pcs', price: 25000, subtotal: 25000 },
    { name: 'Cuci Sepatu Canvas', qty: 1, unit: 'pasang', price: 30000, subtotal: 30000 },
  ],
  totalQtyLabel: '4.5 kg, 2 item',
  totalAmount: 91000,
  paidAmount: 100000,
  paymentMethodLabel: 'Tunai',
  paymentStatusLabel: 'Lunas',
  notes: 'Pewangi aroma segar, pisahkan baju putih',
};

const LOGO_URL = '/assets/aistudio/Winking_Laundry_Hanger_Mascot_94726584.png';

/**
 * Helper teks pratinjau agar kolom monospaced mencerminkan lebar kertas 58mm/80mm.
 */
function formatPreviewRow(left, right, width) {
  const l = String(left || '');
  const r = String(right || '');
  if (l.length + 1 + r.length <= width) {
    return `${l}${' '.repeat(width - l.length - r.length)}${r}`;
  }
  const clipped = l.slice(0, Math.max(4, width - r.length - 1));
  return `${clipped} ${r}`;
}

export default function KasirPrinterPage() {
  const printer = useThermalPrinter();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const chars = PAPER_CHARS[printer.paperSize] || 32;

  const previewLines = useMemo(() => {
    const sep = '-'.repeat(chars);
    const dsep = '='.repeat(chars);
    const lines = [
      DEMO_ORDER.businessName,
      DEMO_ORDER.tagline,
      DEMO_ORDER.branchName,
      dsep,
      formatPreviewRow('No. Nota', DEMO_ORDER.orderCode, chars),
      formatPreviewRow('Tanggal', DEMO_ORDER.orderDate, chars),
      formatPreviewRow('Pelanggan', DEMO_ORDER.customerName, chars),
      formatPreviewRow('Kasir', DEMO_ORDER.cashierName, chars),
      sep,
    ];
    for (const item of DEMO_ORDER.items) {
      lines.push(item.name);
      lines.push(
        formatPreviewRow(
          `${item.qty} ${item.unit} x ${formatRupiahPlain(item.price)}`,
          formatRupiahPlain(item.subtotal),
          chars
        )
      );
    }
    lines.push(dsep);
    lines.push(
      formatPreviewRow(
        `TOTAL (${DEMO_ORDER.totalQtyLabel})`,
        formatRupiahPlain(DEMO_ORDER.totalAmount),
        chars
      )
    );
    lines.push(
      formatPreviewRow(
        `Dibayar (${DEMO_ORDER.paymentMethodLabel})`,
        formatRupiahPlain(DEMO_ORDER.paidAmount),
        chars
      )
    );
    lines.push(
      formatPreviewRow(
        'Kembali',
        formatRupiahPlain(DEMO_ORDER.paidAmount - DEMO_ORDER.totalAmount),
        chars
      )
    );
    lines.push(sep);
    lines.push(RECEIPT_POWERED_BY_TEXT);
    return lines;
  }, [chars]);

  const handlePrintSample = async () => {
    setStatusMessage('');
    if (!printer.isConnected) {
      setSettingsOpen(true);
      return;
    }
    const ok = await printer.printReceipt(DEMO_ORDER, {
      logoUrl: LOGO_URL,
      qrText: `https://wa.me/6281234567890?text=Lacak%20${DEMO_ORDER.orderCode}`,
    });
    if (ok) {
      setStatusMessage('Struk contoh berhasil dikirim ke printer thermal.');
    }
  };

  const handleTestPrint = async () => {
    setStatusMessage('');
    if (!printer.isConnected) {
      setSettingsOpen(true);
      return;
    }
    const ok = await printer.testPrint();
    if (ok) {
      setStatusMessage('Test print berhasil dikirim.');
    }
  };

  const handleDrawer = async () => {
    setStatusMessage('');
    if (!printer.isConnected) {
      setSettingsOpen(true);
      return;
    }
    const ok = await printer.openCashDrawer();
    if (ok) {
      setStatusMessage('Perintah buka laci kasir (ESC p) terkirim.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F7] text-[#0D1B1E]">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#E2E8EA]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="p-2 -ml-2 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-lg transition-colors shrink-0"
              aria-label="Kembali ke dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E8EA] p-0.5 flex items-center justify-center shrink-0">
              <Image
                src={LOGO_URL}
                alt="Logo A Laundry"
                width={32}
                height={29}
                priority
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold leading-tight truncate">
                Kasir Thermal Printer
              </h1>
              <p className="text-[11px] font-medium text-[#0F766E] truncate">
                A Laundry · more than just clean
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4" />
            {printer.isConnected ? printer.printerName || 'Printer Aktif' : 'Atur Printer'}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Panel Kiri: Kontrol & Catatan Kompatibilitas */}
        <div className="lg:col-span-7 space-y-5">
          {/* Status Card */}
          <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {printer.isConnected ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-[#5D7277] shrink-0 mt-0.5" />
                )}
                <div>
                  <h2 className="text-sm font-semibold text-[#0D1B1E]">
                    {printer.isConnected
                      ? `Terhubung: ${printer.printerName}`
                      : 'Belum Ada Printer Terhubung'}
                  </h2>
                  <p className="text-xs text-[#5D7277] mt-0.5">
                    Mode kertas aktif:{' '}
                    <span className="font-mono font-semibold text-[#0D1B1E]">
                      {printer.paperSize} ({chars} karakter/baris)
                    </span>{' '}
                    · Chunk {printer.chunkSize}B / {printer.chunkDelayMs}ms
                  </p>
                </div>
              </div>
            </div>

            {statusMessage && (
              <div className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {statusMessage}
              </div>
            )}

            {printer.error && (
              <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {printer.error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handlePrintSample}
                disabled={printer.isPrinting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors"
              >
                <Printer className="w-4 h-4" />
                {printer.isPrinting
                  ? `Mencetak (${printer.printProgress}%)...`
                  : 'Cetak Struk Contoh'}
              </button>
              <button
                type="button"
                onClick={handleTestPrint}
                disabled={printer.isPrinting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F766E] bg-white border border-[#0F766E]/30 hover:bg-teal-50 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                Test Print
              </button>
              <button
                type="button"
                onClick={printer.connectBluetooth}
                disabled={printer.isConnecting || printer.isPrinting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0D1B1E] bg-[#F4F7F7] border border-[#E2E8EA] hover:bg-slate-200/70 rounded-lg transition-colors"
              >
                <Bluetooth className="w-4 h-4 text-[#0F766E]" />
                Hubungkan Bluetooth
              </button>
              <button
                type="button"
                onClick={printer.connectSerial}
                disabled={printer.isConnecting || printer.isPrinting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0D1B1E] bg-[#F4F7F7] border border-[#E2E8EA] hover:bg-slate-200/70 rounded-lg transition-colors"
              >
                <Cable className="w-4 h-4 text-[#0F766E]" />
                Hubungkan USB Serial
              </button>
            </div>

            <div className="pt-2 border-t border-[#EDF2F3] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDrawer}
                disabled={printer.isPrinting}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5D7277] hover:text-[#0D1B1E]"
              >
                <Wallet className="w-3.5 h-3.5" />
                Tes Buka Laci Kasir (ESC p)
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="text-xs font-medium text-[#0F766E] hover:underline"
              >
                Buka Pengaturan Lengkap
              </button>
            </div>
          </div>

          {/* Catatan HTTPS / Localhost & Dukungan Browser */}
          <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#0F766E]" />
              <h3 className="text-sm font-semibold text-[#0D1B1E]">
                Catatan Penting: HTTPS, Localhost &amp; Dukungan Browser
              </h3>
            </div>

            <div className="space-y-3 text-xs text-[#5D7277] leading-relaxed">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p>
                  <strong className="text-[#0D1B1E]">Wajib HTTPS atau localhost:</strong> Web
                  Bluetooth, Web Serial, dan WebUSB hanya aktif pada origin aman (
                  <code className="font-mono">https://</code> atau{' '}
                  <code className="font-mono">http://localhost</code>). Mengakses via IP lokal HTTP
                  biasa (mis. <code className="font-mono">http://192.168.1.x</code>) akan diblokir
                  browser.
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <MonitorSmartphone className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p>
                    <strong className="text-[#0D1B1E]">Dukungan Browser:</strong>
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>
                      <strong>Chrome / Edge Android:</strong> Mendukung Web Bluetooth (terbaik untuk
                      printer portabel 58mm seperti Xantri BT-58D).
                    </li>
                    <li>
                      <strong>Chrome / Edge Desktop (Windows, macOS, Linux, ChromeOS):</strong>{' '}
                      Mendukung Web Bluetooth, Web Serial (USB/COM), dan WebUSB untuk printer 58mm
                      &amp; 80mm (Epson, Blueprint, Panda, Zjiang, VSC).
                    </li>
                    <li>
                      <strong>Safari / iOS &amp; Firefox:</strong> Belum mendukung Web Bluetooth /
                      Web Serial secara native — gunakan tombol <em>Cetak Nota</em> browser standar.
                    </li>
                  </ul>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Bluetooth className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                <p>
                  <strong className="text-[#0D1B1E]">Tips Printer Xantri BT-58D:</strong> Aktifkan
                  izin <em>Lokasi &amp; Perangkat Terdekat</em> pada Chrome Android. Jika struk
                  panjang atau logo terpotong, gunakan preset <strong>BT-58D</strong> di pengaturan
                  printer (chunk <strong>64 byte</strong>, jeda <strong>45 ms</strong>; atau turunkan
                  ke <strong>20–40 byte</strong> bila masih padat).
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Panel Kanan: Pratinjau Lebar Kertas Dinamis */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0D1B1E]">
                Pratinjau Struk ({printer.paperSize})
              </h3>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                {['58mm', '80mm'].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => printer.setPaperSize(sz)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                      printer.paperSize === sz
                        ? 'bg-white text-[#0D1B1E] shadow-xs'
                        : 'text-slate-600 hover:text-[#0D1B1E]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#F4F7F7] border border-dashed border-slate-300 rounded-lg p-4 overflow-x-auto">
              <div className="flex justify-center mb-2">
                <Image
                  src={LOGO_URL}
                  alt="Logo A Laundry"
                  width={56}
                  height={51}
                  referrerPolicy="no-referrer"
                  className="w-14 h-auto object-contain grayscale contrast-125"
                />
              </div>
              <pre
                className="font-mono text-[11px] leading-relaxed text-[#0D1B1E] whitespace-pre mx-auto w-fit"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {previewLines.join('\n')}
              </pre>
            </div>
          </div>
        </div>
      </main>

      <PrinterSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        printer={printer}
        sampleReceipt={DEMO_ORDER}
        logoUrl={LOGO_URL}
      />
    </div>
  );
}
