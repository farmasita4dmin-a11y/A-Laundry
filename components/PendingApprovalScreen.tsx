'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Clock, LogOut, RefreshCw } from 'lucide-react';
import { OWNER_EMAIL } from '@/lib/firebase';
import { BRAND_LOGO_PATH } from '@/lib/types';
import { useAuth } from './AuthContext';
import { useToast } from './ToastProvider';

export function PendingApprovalScreen() {
  const { user, profile, refreshProfile, logOut } = useAuth();
  const { showToast } = useToast();
  const [checking, setChecking] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    try {
      await refreshProfile();
      showToast('Status verifikasi akun sudah diperiksa.', 'info');
    } catch {
      showToast('Gagal memeriksa status akun.', 'error');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#E2E8EA] rounded-xl p-8 space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="w-12 h-12 rounded-xl bg-white border border-[#E2E8EA] p-1 flex items-center justify-center shadow-sm shrink-0">
            <Image
              src={BRAND_LOGO_PATH}
              alt="Logo A Laundry"
              width={44}
              height={40}
              priority
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="leading-tight">
            <span className="block text-lg font-semibold tracking-tight text-[#0D1B1E]">
              A Laundry
            </span>
            <span className="block text-[11px] font-medium tracking-wide text-[#0F766E]">
              more than just clean
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
            <Clock className="w-4 h-4 shrink-0" />
            <span>Menunggu Verifikasi Pemilik</span>
          </div>
          <h1 className="text-xl font-semibold text-[#0D1B1E]">
            Permintaan login karyawan sudah terkirim
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Akun Google Anda (
            <span className="font-medium text-[#0D1B1E]">{profile?.email || user?.email}</span>)
            harus diverifikasi terlebih dahulu oleh pemilik A Laundry (more than just clean) (
            <span className="font-medium text-[#0D1B1E]">{OWNER_EMAIL}</span>) melalui menu{' '}
            <span className="font-medium text-[#0D1B1E]">Pengguna</span>.
          </p>
          <p className="text-xs text-[#5D7277]">
            Halaman ini akan otomatis membuka dashboard begitu akun Anda disetujui.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Memeriksa...' : 'Cek Status'}
          </button>
          <button
            type="button"
            onClick={logOut}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}
