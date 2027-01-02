'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  LayoutDashboard,
  ClipboardList,
  Activity,
  Users,
  BarChart3,
  Building2,
  Plus,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  CalendarCheck,
  Tags,
  Settings,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BRAND_LOGO_PATH, type LaundryOrder } from '@/lib/types';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { OverviewView } from './OverviewView';
import { OrdersView } from './OrdersView';
import { TrackingView } from './TrackingView';
import { CustomersView } from './CustomersView';
import { ReportsView } from './ReportsView';
import { BranchesTeamView } from './BranchesTeamView';
import { UsersView } from './UsersView';
import { EmployeeAttendanceView } from './EmployeeAttendanceView';
import { AttendanceRecapView } from './AttendanceRecapView';
import { ServicesView } from './ServicesView';
import { OrderFormModal } from './OrderFormModal';
import { ReceiptModal } from './ReceiptModal';
import { WhatsAppPromptModal } from './WhatsAppPromptModal';
import { DeleteOrderModal } from './DeleteOrderModal';
import { EditOrderModal } from './EditOrderModal';
import { PWAInstallButton } from './PWAInstallButton';
import { useToast } from './ToastProvider';

type NavTab =
  | 'ringkasan'
  | 'pesanan'
  | 'pelacakan'
  | 'pelanggan'
  | 'presensi'
  | 'laporan'
  | 'layanan'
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
  { id: 'presensi', label: 'Presensi', title: 'Presensi Karyawan', icon: CalendarCheck },
  {
    id: 'laporan',
    label: 'Laporan',
    title: 'Laporan Keuangan',
    icon: BarChart3,
    ownerOnly: true,
  },
  {
    id: 'layanan',
    label: 'Jenis Layanan',
    title: 'Jenis Layanan & Tarif',
    icon: Tags,
    ownerOnly: true,
  },
  {
    id: 'cabang',
    label: 'Pengaturan',
    title: 'Pengaturan',
    icon: Settings,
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
    branchEmployeeOptions,
    selectedEmployee,
    setSelectedEmployeeKey,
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
  const [orderToEdit, setOrderToEdit] = useState<LaundryOrder | null>(null);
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
    (activeTab === 'laporan' ||
      activeTab === 'layanan' ||
      activeTab === 'cabang' ||
      activeTab === 'pengguna')
      ? 'ringkasan'
      : activeTab;

  const currentNav = visibleNavItems.find((n) => n.id === effectiveTab) || visibleNavItems[0];

  const branchById = useMemo(
    () => Object.fromEntries(branches.map((b) => [b.id, b])),
    [branches]
  );

  const lockedBranch = assignedBranch || (isBranchLocked ? branchById[selectedBranchId] : undefined);
  const headerTitle =
    effectiveTab === 'ringkasan' && !isOwner
      ? 'Ringkasan Cabang'
      : effectiveTab === 'presensi'
        ? isOwner
          ? 'Rekap Presensi Karyawan'
          : 'Presensi Cabang'
        : currentNav.title;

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
    <div className="h-full flex flex-col bg-[#0F1F22] border-r border-white/10 text-[#E6EEF0]">
      {/* Brand */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0 shadow-sm">
            <Image
              src={BRAND_LOGO_PATH}
              alt="Logo A Laundry"
              width={36}
              height={33}
              priority
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-base font-bold tracking-tight text-white truncate whitespace-nowrap">
              {settings?.businessName || 'A Laundry'}
            </p>
            <p className="text-[10px] font-medium tracking-wide text-[#5EEAD4] truncate">
              more than just clean
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[#8DA4A9] hover:bg-white/10 hover:text-white rounded-md transition-colors"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Global Branch Switcher (Locked for employees) */}
      <div className="px-4 py-3.5 border-b border-white/10">
        <label className="block text-[11px] font-medium text-[#8DA4A9] mb-1.5 tracking-wide">
          {!isOwner ? 'Cabang Tugas' : 'Filter Cabang Aktif'}
        </label>
        {!isOwner ? (
          lockedBranch ? (
            <div className="space-y-3">
              <div className="px-3 py-2 bg-white/8 border border-white/10 rounded-lg">
                <p className="text-xs font-semibold text-white truncate">{lockedBranch.name}</p>
                <p className="text-[11px] text-[#5EEAD4] font-mono mt-0.5">{lockedBranch.code}</p>
              </div>
              <div>
                <label
                  htmlFor="sidebar-employee-select"
                  className="block text-[11px] font-medium text-[#8DA4A9] mb-1.5 tracking-wide"
                >
                  Nama Karyawan
                </label>
                <select
                  id="sidebar-employee-select"
                  value={selectedEmployee?.key || ''}
                  onChange={(e) => setSelectedEmployeeKey(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-medium bg-white/8 border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#2DD4BF] transition-colors"
                >
                  {branchEmployeeOptions.map((emp) => (
                    <option key={emp.key} value={emp.key} className="text-[#0D1B1E] bg-white">
                      {emp.name}
                      {emp.roleLabel ? ` · ${emp.roleLabel}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="px-3 py-2 bg-amber-500/15 border border-amber-400/30 rounded-lg">
              <p className="text-xs font-semibold text-amber-200">Belum Ditentukan</p>
              <p className="text-[11px] text-amber-300/80">Hubungi pemilik</p>
            </div>
          )
        ) : (
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="w-full px-2.5 py-2 text-xs font-medium bg-white/8 border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#2DD4BF] transition-colors"
          >
            <option value="all" className="text-[#0D1B1E] bg-white">
              Semua Cabang ({branches.length})
            </option>
            {branches.map((b) => (
              <option key={b.id} value={b.id} className="text-[#0D1B1E] bg-white">
                {b.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Nav Links (Role-scoped: owner gets full access, staff gets ringkasan, pesanan, pelacakan, pelanggan) */}
      <nav className="flex-1 overflow-y-auto px-3 py-3.5 space-y-1">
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
                  ? 'bg-white/10 text-white'
                  : 'text-[#A3B7BC] hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#2DD4BF]' : ''}`} />
                <span>{item.label}</span>
              </span>
              {item.id === 'pengguna' && pendingUserCount > 0 && (
                <span className="text-xs font-mono font-semibold tabular-nums text-amber-300 shrink-0">
                  {pendingUserCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">
            {profile?.displayName || user?.displayName || 'Pengguna'}
          </p>
          <p className="text-xs text-[#8DA4A9] truncate">
            {isOwner ? 'Pemilik' : 'Karyawan'} · {profile?.email || user?.email}
          </p>
        </div>
        <button
          type="button"
          onClick={logOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E6EEF0] bg-white/5 border border-white/15 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7F7] flex no-print-wrapper">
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
              className="absolute inset-0 bg-[#0B1618]/55"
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
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-[#E2E8EA] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-[#52666B] hover:bg-slate-100 rounded-lg shrink-0 transition-colors"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-[#0D1B1E] truncate leading-tight">
                {headerTitle}
              </h1>
              {!isOwner && (
                <p className="text-xs text-[#0F766E] font-medium truncate flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3 h-3 shrink-0" />
                  <span>
                    {lockedBranch
                      ? `${lockedBranch.name} (${lockedBranch.code})${
                          selectedEmployee ? ` · ${selectedEmployee.name}` : ''
                        }`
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
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs"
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
                <h2 className="text-base font-semibold text-[#0D1B1E]">
                  Cabang Tugas Belum Ditentukan
                </h2>
                <p className="text-sm text-[#5D7277] leading-relaxed">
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
                    onRequestEditOrder={isOwner ? (order) => setOrderToEdit(order) : undefined}
                    onRequestDeleteOrder={isOwner ? (order) => setOrderToDelete(order) : undefined}
                  />
                )}
                {effectiveTab === 'pesanan' && (
                  <OrdersView
                    onNewOrder={() => setOrderModalOpen(true)}
                    onOpenReceipt={(order) => setReceiptOrder(order)}
                    onTriggerWaPrompt={handleTriggerWaPrompt}
                    onRequestEditOrder={isOwner ? (order) => setOrderToEdit(order) : undefined}
                    onRequestDeleteOrder={isOwner ? (order) => setOrderToDelete(order) : undefined}
                  />
                )}
                {effectiveTab === 'pelacakan' && (
                  <TrackingView
                    onOpenReceipt={(order) => setReceiptOrder(order)}
                    onTriggerWaPrompt={handleTriggerWaPrompt}
                    onRequestEditOrder={isOwner ? (order) => setOrderToEdit(order) : undefined}
                    onRequestDeleteOrder={isOwner ? (order) => setOrderToDelete(order) : undefined}
                  />
                )}
                {effectiveTab === 'pelanggan' && <CustomersView />}
                {effectiveTab === 'presensi' &&
                  (isOwner ? <AttendanceRecapView /> : <EmployeeAttendanceView />)}
                {effectiveTab === 'laporan' && isOwner && <ReportsView />}
                {effectiveTab === 'layanan' && isOwner && <ServicesView />}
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
        <>
          <EditOrderModal order={orderToEdit} onClose={() => setOrderToEdit(null)} />
          <DeleteOrderModal
            order={orderToDelete}
            onConfirm={handleConfirmDeleteOrder}
            onClose={() => setOrderToDelete(null)}
          />
        </>
      )}
    </div>
  );
}
