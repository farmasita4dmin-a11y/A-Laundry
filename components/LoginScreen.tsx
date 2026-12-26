'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowRight, Search, Shirt, CheckCircle2, Clock, LogIn } from 'lucide-react';
import { motion } from 'motion/react';
import { db, FIREBASE_PROJECT_ID } from '@/lib/firebase';
import { ORDER_STATUS_LIST, ORDER_STATUS_MAP, type OrderTracking } from '@/lib/types';
import { useAuth } from './AuthContext';
import { StatusLabel } from './StatusBadge';
import { PWAInstallButton } from './PWAInstallButton';

export function LoginScreen() {
  const { signInWithGoogle, authLoading, authError } = useAuth();
  const [trackingCode, setTrackingCode] = useState('');
  const [trackingResult, setTrackingResult] = useState<OrderTracking | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingNotFound, setTrackingNotFound] = useState('');
  const [imgError, setImgError] = useState(false);

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackingCode.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
    if (cleaned.length < 5) {
      setTrackingNotFound('Masukkan kode nota yang valid (contoh: PST-261225-1234).');
      setTrackingResult(null);
      return;
    }
    setTrackingLoading(true);
    setTrackingNotFound('');
    setTrackingResult(null);
    try {
      const snap = await getDoc(doc(db, 'orderTracking', cleaned));
      if (snap.exists()) {
        setTrackingResult(snap.data() as OrderTracking);
      } else {
        setTrackingNotFound(`Kode nota "${cleaned}" tidak ditemukan.`);
      }
    } catch {
      setTrackingNotFound('Tidak dapat memuat status saat ini. Periksa kembali kode nota Anda.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const activeStatusIdx = trackingResult
    ? ORDER_STATUS_LIST.findIndex((s) => s.key === trackingResult.status)
    : -1;

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Visual Column */}
      <div className="relative hidden lg:block lg:col-span-5 xl:col-span-6 overflow-hidden bg-slate-900">
        {!imgError ? (
          <Image
            src="/images/login-hero.jpg"
            alt="Interior bersih studio A Laundry"
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0C4A6E] via-[#0369A1] to-slate-900 flex items-center justify-center">
            <Shirt className="w-24 h-24 text-white/25" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/35 to-slate-950/20" />
        <div className="relative z-10 h-full flex flex-col justify-between p-10 xl:p-14 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
              <Shirt className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight whitespace-nowrap">A Laundry</span>
          </div>

          <div className="max-w-lg space-y-4">
            <h1 className="text-3xl xl:text-4xl font-semibold leading-tight tracking-tight [text-wrap:balance]">
              Kelola pesanan dan seluruh cabang laundry dalam satu layar real-time.
            </h1>
            <p className="text-sm xl:text-base text-slate-200 leading-relaxed">
              Pantau status cucian dari penerimaan hingga siap diambil, kirim nota serta notifikasi
              WhatsApp otomatis, dan rekap keuangan harian hingga bulanan secara instan.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-200">
              <span>Multi-Cabang Real-Time</span>
              <span aria-hidden="true">·</span>
              <span>Nota Siap Cetak &amp; WA</span>
              <span aria-hidden="true">·</span>
              <span>Laporan Harian &amp; Bulanan</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login & Tracking Column */}
      <div className="relative lg:col-span-7 xl:col-span-6 flex flex-col justify-center px-6 pt-20 pb-12 sm:px-12 xl:px-20 bg-[#F8FAFC]">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
          <PWAInstallButton />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-md mx-auto space-y-8"
        >
          {/* Mobile Brand */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-9 h-9 rounded-lg bg-[#0369A1] flex items-center justify-center">
              <Shirt className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-slate-900">A Laundry</span>
          </div>

          {/* Login Block */}
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
              Masuk ke Dashboard A Laundry
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Gunakan akun Google Anda untuk masuk sebagai pemilik atau karyawan. Pemilik mengelola
              laporan, cabang, dan pengguna, sedangkan karyawan fokus pada ringkasan per cabang,
              pesanan, pelacakan, dan pelanggan.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={authLoading}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              {authLoading ? 'Menghubungkan...' : 'Masuk dengan Akun Google'}
            </button>

            {authError && (
              <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 space-y-2 leading-relaxed">
                <p>{authError}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {authError.includes('Authorized domains') && (
                    <a
                      href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-red-900 underline hover:text-red-700"
                    >
                      Buka Firebase Console
                    </a>
                  )}
                  {typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-red-900 underline hover:text-red-700"
                    >
                      Buka di Tab Baru
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
              <span>Pemilik &amp; Karyawan Terverifikasi</span>
              <span aria-hidden="true">·</span>
              <span>Firebase Real-Time</span>
            </div>
          </div>

          {/* Public Receipt Code Tracker (PII-free) */}
          <div className="pt-6 border-t border-slate-200 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Lacak Status Cucian</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pelanggan dapat memasukkan kode nota tanpa login untuk melihat progres cucian.
              </p>
            </div>

            <form onSubmit={handleTrackLookup} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  placeholder="Contoh: PST-261225-1234"
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-mono uppercase bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/20 focus:border-[#0369A1]"
                />
              </div>
              <button
                type="submit"
                disabled={trackingLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {trackingLoading ? 'Mencari...' : 'Lacak'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            {trackingNotFound && (
              <p className="text-xs text-slate-600 bg-slate-100 rounded-lg px-3 py-2">
                {trackingNotFound}
              </p>
            )}

            {trackingResult && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {trackingResult.orderCode}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {trackingResult.branchName} · {trackingResult.totalQtyLabel}
                    </p>
                  </div>
                  <StatusLabel status={trackingResult.status} />
                </div>

                <div className="grid grid-cols-6 gap-1 pt-1">
                  {ORDER_STATUS_LIST.map((step, idx) => (
                    <div key={step.key} className="space-y-1">
                      <div
                        className={`h-1.5 rounded-full ${
                          idx <= activeStatusIdx ? 'bg-[#0369A1]' : 'bg-slate-200'
                        }`}
                      />
                      <p className="text-[10px] text-slate-500 truncate hidden sm:block">
                        {step.shortLabel}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1">
                    {trackingResult.status === 'selesai' || trackingResult.status === 'diambil' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    {ORDER_STATUS_MAP[trackingResult.status].description}
                  </span>
                  <span className="tabular-nums shrink-0 ml-2">
                    Est: {trackingResult.estimatedFinish}
                  </span>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
