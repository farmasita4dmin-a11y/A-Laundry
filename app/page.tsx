'use client';

import React from 'react';
import Image from 'next/image';
import { BRAND_LOGO_PATH } from '@/lib/types';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ToastProvider } from '@/components/ToastProvider';
import { AuthProvider, useAuth } from '@/components/AuthContext';
import { DashboardDataProvider } from '@/components/DashboardDataContext';
import { LoginScreen } from '@/components/LoginScreen';
import { PendingApprovalScreen } from '@/components/PendingApprovalScreen';
import { WorkspaceShell } from '@/components/WorkspaceShell';

function AppGate() {
  const { authReady, user, isAuthorized, profile } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F7F7] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-[#5D7277]">
          <div className="w-20 h-20 rounded-2xl bg-white border border-[#E2E8EA] p-2 flex items-center justify-center shadow-sm">
            <Image
              src={BRAND_LOGO_PATH}
              alt="Logo A Laundry"
              width={72}
              height={66}
              priority
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-[#0D1B1E]">Memuat A Laundry...</p>
            <p className="text-[11px] font-medium tracking-wide text-[#0F766E] mt-0.5">
              more than just clean
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (!isAuthorized && profile?.status === 'pending') {
    return <PendingApprovalScreen />;
  }

  if (!isAuthorized) {
    return <LoginScreen />;
  }

  return (
    <DashboardDataProvider>
      <WorkspaceShell />
    </DashboardDataProvider>
  );
}

export default function HomePage() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppGate />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
