'use client';

import React, { useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import {
  Download,
  ExternalLink,
  Monitor,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BRAND_LOGO_PATH } from '@/lib/types';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useToast } from './ToastProvider';

function subscribeNoop() {
  return () => {};
}

function getCurrentUrlSnapshot(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.href;
}

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const { showToast } = useToast();
  const [guideOpen, setGuideOpen] = useState(false);

  const currentUrl = useSyncExternalStore(
    subscribeNoop,
    getCurrentUrlSnapshot,
    () => '/'
  );

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        showToast('A Laundry — more than just clean berhasil diinstal ke perangkat Anda.');
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-800 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        title="Instal aplikasi A Laundry — more than just clean"
      >
        <Download className="w-4 h-4 text-[#0F766E] shrink-0" />
        <span className="hidden sm:inline">Instal Aplikasi</span>
        <span className="sm:hidden">Instal</span>
      </button>

      <AnimatePresence>
        {guideOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setGuideOpen(false)}
              className="absolute inset-0 bg-[#0B1618]/50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              className="relative z-10 w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl shadow-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-white border border-[#E2E8EA] p-1 flex items-center justify-center shrink-0">
                    <Image
                      src={BRAND_LOGO_PATH}
                      alt="Logo A Laundry"
                      width={38}
                      height={35}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="leading-tight">
                    <h2
                      id="pwa-install-title"
                      className="text-base font-semibold text-[#0D1B1E]"
                    >
                      Instal A Laundry
                    </h2>
                    <p className="text-[11px] font-medium tracking-wide text-[#0F766E]">
                      more than just clean
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="p-1.5 text-[#5D7277] hover:bg-slate-100 rounded-lg"
                  aria-label="Tutup panduan instalasi"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-sm text-slate-600">
                <p className="leading-relaxed">
                  Pasang A Laundry (more than just clean) di layar utama atau desktop agar dapat
                  dibuka lebih cepat layaknya aplikasi bawaan.
                </p>

                {isInIframe && (
                  <div className="bg-teal-50 border border-teal-200 rounded-lg p-3.5 space-y-2.5">
                    <p className="text-xs text-teal-900 leading-relaxed">
                      Aplikasi sedang dibuka di dalam pratinjau. Buka di tab baru agar browser
                      dapat menampilkan tombol instalasi otomatis.
                    </p>
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Buka di Tab Baru
                    </a>
                  </div>
                )}

                <div className="space-y-3">
                  <div
                    className={`border rounded-lg p-3.5 space-y-1.5 ${
                      isIOS ? 'border-[#0F766E] bg-teal-50/40' : 'border-[#E2E8EA]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[#0D1B1E] font-semibold text-xs">
                      <Share className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>iPhone / iPad (Safari)</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Ketuk tombol <strong className="text-slate-800">Bagikan</strong> di bilah
                      Safari, lalu pilih{' '}
                      <strong className="text-slate-800">Tambahkan ke Layar Utama</strong>.
                    </p>
                  </div>

                  <div className="border border-[#E2E8EA] rounded-lg p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[#0D1B1E] font-semibold text-xs">
                      <Smartphone className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Android (Chrome)</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Ketuk ikon menu{' '}
                      <MoreVertical className="w-3 h-3 inline text-slate-700" /> di kanan atas
                      Chrome, lalu pilih{' '}
                      <strong className="text-slate-800">Instal aplikasi</strong> atau{' '}
                      <strong className="text-slate-800">Tambahkan ke layar utama</strong>.
                    </p>
                  </div>

                  <div className="border border-[#E2E8EA] rounded-lg p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[#0D1B1E] font-semibold text-xs">
                      <Monitor className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Komputer (Chrome / Edge)</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Klik ikon instalasi di sisi kanan bilah alamat browser, lalu konfirmasi{' '}
                      <strong className="text-slate-800">Instal</strong>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-[#E2E8EA] flex justify-end">
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-[#E2E8EA] hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Mengerti
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
