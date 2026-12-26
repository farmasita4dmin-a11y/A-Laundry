'use client';

import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Activity,
  Users,
  BarChart3,
  Building2,
  Plus,
  LogOut,
  Shirt,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { LaundryOrder } from '@/lib/types';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { OverviewView } from './OverviewView';
import { OrdersView } from './OrdersView';
import { TrackingView } from './TrackingView';
import { CustomersView } from './CustomersView';
import { ReportsView } from './ReportsView';
import { BranchesTeamView } from './BranchesTeamView';
import { UsersView } from './UsersView';
import { OrderFormModal } from './OrderFormModal';
import { ReceiptModal } from './ReceiptModal';
import { WhatsAppPromptModal } from './WhatsAppPromptModal';
import { DeleteOrderModal } from './DeleteOrderModal';
import { PWAInstallButton } from './PWAInstallButton';
import { useToast } from './ToastProvider';

type NavTab =
  | 'ringkasan'
  | 'pesanan'
  | 'pelacakan'
  | 'pelanggan'
  | 'laporan'
  | 'cabang'
  | 'pengguna';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}[] = [
  { id: 'ringkasan', label: 'Ringkasan', title: 'Ringkasan Operasional', icon: LayoutDashboard },
  { id: 'pesanan', label: 'Pesanan', title: 'Manajemen Pesanan', icon: ClipboardList },
  { id: 'pelacakan', label: 'Pelacakan', title: 'Pelacakan Real-Time', icon: Activity },
  { id: 'pelanggan', label: 'Pelanggan', title: 'Data Pelanggan', icon: Users },
  {
    id: 'laporan',
    label: 'Laporan',
    title: 'Laporan Keuangan',
    icon: BarChart3,
    ownerOnly: true,
  },
  {
    id: 'cabang',
    label: 'Cabang',
    title: 'Cabang & Pengaturan',
    icon: Building2,
    ownerOnly: true,
  },
  {
    id: 'pengguna',
    label: 'Pengguna',
    title: 'Verifikasi & Kelola Pengguna',
    icon: ShieldCheck,
    ownerOnly: true,
  },
];

export function WorkspaceShell() {
  const { profile, user, isOwner, logOut } = useAuth();
  const {
    branches,
    teamMembers,
    settings,
    selectedBranchId,
    isBranchLocked,
    assignedBranch,
    needsBranchAssignment,
    setSelectedBranchId,
    markOrderWaNotified,
    deleteOrder,
  } = useDashboardData();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<NavTab>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<LaundryOrder | null>(null);
  const [waOrder, setWaOrder] = useState<LaundryOrder | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<LaundryOrder | null>(null);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner),
    [isOwner]
  );

  const pendingUserCount = useMemo(
    () => (isOwner ? teamMembers.filter((m) => m.status === 'pending').length : 0),
    [isOwner, teamMembers]
  );

  const effectiveTab: NavTab =
    !isOwner &&
    (activeTab === 'laporan' || activeTab === 'cabang' || activeTab === 'pengguna')
      ? 'ringkasan'
      : activeTab;

  const currentNav = visibleNavItems.find((n) => n.id === effectiveTab) || visibleNavItems[0];

  const branchById = useMemo(
    () => Object.fromEntries(branches.map((b) => [b.id, b])),
    [branches]
  );

  const lockedBranch = assignedBranch || (isBranchLocked ? branchById[selectedBranchId] : undefined);
  const headerTitle =
    effectiveTab === 'ringkasan' && !isOwner ? 'Ringkasan Cabang' : currentNav.title;

  const handleTriggerWaPrompt = (order: LaundryOrder) => {
    const autoEnabled = settings?.autoPromptWa ?? true;
    if (autoEnabled || order.status === 'selesai') {
      setWaOrder(order);
    }
  };

  const handleMarkWaSent = async (orderId: string) => {
    try {
      await markOrderWaNotified(orderId);
      showToast('Notifikasi WhatsApp ditandai sudah dikirim.');
    } catch {
      showToast('Gagal menandai status notifikasi.', 'error');
    }
  };

  const handleConfirmDeleteOrder = async (order: LaundryOrder) => {
    if (!isOwner) return;
    try {
      await deleteOrder(order);
      showToast(`Pesanan ${order.orderCode} berhasil dihapus.`);
    } catch {
      showToast('Gagal menghapus pesanan.', 'error');
    }
  };

  const SidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-slate-200">
      {/* Brand */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0369A1] flex items-center justify-center shrink-0">
            <Shirt className="w-4 h-4 text-white" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            {settings?.businessName || 'A Laundry'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:bg-slate-100 rounded-md"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Global Branch Switcher (Locked for employees) */}
      <div className="px-4 py-3 border-b border-slate-100">
        <label className="block text-[11px] font-medium text-slate-500 mb-1">
          {!isOwner ? 'Cabang Tugas' : 'Filter Cabang Aktif'}
        </label>
        {!isOwner ? (
          lockedBranch ? (
            <div className="px-2.5 py-2 bg-sky-50/70 border border-sky-200 rounded-lg">
              <p className="text-xs font-semibold text-slate-900 truncate">{lockedBranch.name}</p>
              <p className="text-[11px] text-slate-500 font-mono">{lockedBranch.code}</p>
            </div>
          ) : (
            <div className="px-2.5 py-2 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-xs font-semibold text-amber-900">Belum Ditentukan</p>
              <p className="text-[11px] text-amber-700">Hubungi pemilik</p>
            </div>
          )
        ) : (
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="w-full px-2.5 py-2 text-xs font-medium bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#0369A1]"
          >
            <option value="all">Semua Cabang ({branches.length})</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Nav Links (Role-scoped: owner gets full access, staff gets ringkasan, pesanan, pelacakan, pelanggan) */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = effectiveTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-sky-50 text-[#0369A1]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.id === 'pengguna' && pendingUserCount > 0 && (
                <span className="text-xs font-mono font-semibold tabular-nums text-amber-700 shrink-0">
                  {pendingUserCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-slate-200 space-y-3 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">
            {profile?.displayName || user?.displayName || 'Pengguna'}
          </p>
          <p className="text-xs text-slate-500 truncate">
            {isOwner ? 'Pemilik' : 'Karyawan'} · {profile?.email || user?.email}
          </p>
        </div>
        <button
          type="button"
          onClick={logOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex no-print-wrapper">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30 no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-slate-950/40"
            />
            <motion.aside
              initial={{ x: -264 }}
              animate={{ x: 0 }}
              exit={{ x: -264 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-y-0 left-0 w-64 z-10"
            >
              {SidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg shrink-0"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate leading-tight">
                {headerTitle}
              </h1>
              {!isOwner && (
                <p className="text-xs text-[#0369A1] font-medium truncate flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3 h-3 shrink-0" />
                  <span>
                    {lockedBranch
                      ? `${lockedBranch.name} (${lockedBranch.code})`
                      : 'Cabang tugas belum ditentukan'}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {!needsBranchAssignment && (
              <button
                type="button"
                onClick={() => setOrderModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-sm font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Pesanan Baru</span>
                <span className="sm:hidden">Baru</span>
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto no-print">
          <motion.div
            key={effectiveTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
          >
            {!isOwner && needsBranchAssignment ? (
              <div className="bg-white border border-amber-200 rounded-xl p-8 text-center space-y-2.5 max-w-lg mx-auto my-6">
                <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
                  <Building2 className="w-5 h-5" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  Cabang Tugas Belum Ditentukan
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Akun karyawan Anda sudah aktif, namun pemilik belum menetapkan cabang penempatan.
                  Anda hanya dapat melihat dan mencatat transaksi pada cabang yang sudah ditentukan.
                </p>
              </div>
            ) : (
              <>
                {effectiveTab === 'ringkasan' && (
                  <OverviewView
                    onNewOrder={() => setOrderModalOpen(true)}
                    onNavigate={(tab) => setActiveTab(tab)}
                    onOpenReceipt={(order) => setReceiptOrder(order)}
                    onTriggerWaPrompt={handleTriggerWaPrompt}
                    onRequestDeleteOrder={isOwner ? (order) => setOrderToDelete(order) : undefined}
                  />
                )}
                {effectiveTab === 'pesanan' && (
                  <OrdersView
                    onNewOrder={() => setOrderModalOpen(true)}
                    onOpenReceipt={(order) => setReceiptOrder(order)}
                    onTriggerWaPrompt={handleTriggerWaPrompt}
                    onRequestDeleteOrder={isOwner ? (order) => setOrderToDelete(order) : undefined}
                  />
                )}
                {effectiveTab === 'pelacakan' && (
                  <TrackingView
                    onOpenReceipt={(order) => setReceiptOrder(order)}
                    onTriggerWaPrompt={handleTriggerWaPrompt}
                    onRequestDeleteOrder={isOwner ? (order) => setOrderToDelete(order) : undefined}
                  />
                )}
                {effectiveTab === 'pelanggan' && <CustomersView />}
                {effectiveTab === 'laporan' && isOwner && <ReportsView />}
                {effectiveTab === 'cabang' && isOwner && <BranchesTeamView />}
                {effectiveTab === 'pengguna' && isOwner && <UsersView />}
              </>
            )}
          </motion.div>
        </main>
      </div>

      {/* Global Modals */}
      <OrderFormModal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        onCreated={(order) => setReceiptOrder(order)}
      />

      <ReceiptModal
        order={receiptOrder}
        branch={receiptOrder ? branchById[receiptOrder.branchId] : undefined}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />

      <WhatsAppPromptModal
        order={waOrder}
        branch={waOrder ? branchById[waOrder.branchId] : undefined}
        settings={settings}
        onMarkSent={handleMarkWaSent}
        onClose={() => setWaOrder(null)}
      />

      {isOwner && (
        <DeleteOrderModal
          order={orderToDelete}
          onConfirm={handleConfirmDeleteOrder}
          onClose={() => setOrderToDelete(null)}
        />
      )}
    </div>
  );
}
