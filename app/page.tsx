'use client';

import React from 'react';
import { Shirt } from 'lucide-react';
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
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="w-10 h-10 rounded-xl bg-[#0369A1] flex items-center justify-center">
            <Shirt className="w-5 h-5 text-white" />
          </div>
          <p className="text-sm font-medium">Memuat A Laundry...</p>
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
