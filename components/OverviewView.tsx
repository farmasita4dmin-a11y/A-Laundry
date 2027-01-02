'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Plus,
  ArrowRight,
  MessageCircle,
  Printer,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Trash2,
  Clock,
  LogIn,
  LogOut,
  Pencil,
  Scale,
  CalendarDays,
} from 'lucide-react';
import {
  BRAND_LOGO_PATH,
  formatDurationLabel,
  formatRupiah,
  getCurrentMonthStr,
  getNextStatus,
  getTodayDateStr,
  ORDER_STATUS_MAP,
  type LaundryOrder,
} from '@/lib/types';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { PaymentStatusLabel, StatusLabel } from './StatusBadge';
import { useToast } from './ToastProvider';

function getOrderWeightKg(order: LaundryOrder): number {
  if (
    typeof order.totalWeightKg === 'number' &&
    !Number.isNaN(order.totalWeightKg) &&
    order.totalWeightKg > 0
  ) {
    return order.totalWeightKg;
  }
  return order.items
    .filter((i) => i.unit === 'kg')
    .reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
}

function formatWeightKg(kg: number): string {
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(Number((kg || 0).toFixed(2)))} kg`;
}

interface OverviewViewProps {
  onNewOrder: () => void;
  onNavigate: (
    tab: 'pesanan' | 'pelacakan' | 'pelanggan' | 'presensi' | 'laporan' | 'cabang' | 'pengguna'
  ) => void;
  onOpenReceipt: (order: LaundryOrder) => void;
  onTriggerWaPrompt: (order: LaundryOrder) => void;
  onRequestEditOrder?: (order: LaundryOrder) => void;
  onRequestDeleteOrder?: (order: LaundryOrder) => void;
}

export function OverviewView({
  onNewOrder,
  onNavigate,
  onOpenReceipt,
  onTriggerWaPrompt,
  onRequestEditOrder,
  onRequestDeleteOrder,
}: OverviewViewProps) {
  const { isOwner } = useAuth();
  const {
    branches,
    orders,
    customers,
    teamMembers,
    attendanceRecords,
    selectedBranchId,
    isBranchLocked,
    assignedBranch,
    selectedEmployee,
    setSelectedBranchId,
    updateOrderStatus,
    checkInAttendance,
    checkOutAttendance,
    seedInitialData,
    loadingData,
  } = useDashboardData();
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);
  const [coverErr, setCoverErr] = useState(false);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [weightDate, setWeightDate] = useState(() => getTodayDateStr());

  const pendingUsersCount = useMemo(
    () => (isOwner ? teamMembers.filter((m) => m.status === 'pending').length : 0),
    [isOwner, teamMembers]
  );

  const todayStr = getTodayDateStr();
  const monthStr = getCurrentMonthStr();

  const myTodayAttendance = useMemo(
    () =>
      !isOwner && selectedEmployee
        ? attendanceRecords.find(
            (r) =>
              r.date === todayStr &&
              (r.employeeKey
                ? r.employeeKey === selectedEmployee.key
                : r.employeeName === selectedEmployee.name)
          ) || null
        : null,
    [isOwner, attendanceRecords, todayStr, selectedEmployee]
  );

  const todayPresentCount = useMemo(
    () =>
      isOwner
        ? attendanceRecords.filter(
            (r) =>
              r.date === todayStr &&
              (selectedBranchId === 'all' || r.branchId === selectedBranchId)
          ).length
        : 0,
    [isOwner, attendanceRecords, todayStr, selectedBranchId]
  );

  const handleQuickCheckIn = async () => {
    setAttendanceBusy(true);
    try {
      await checkInAttendance('', selectedEmployee || undefined);
      showToast(
        `Presensi masuk ${selectedEmployee?.name || 'karyawan'} berhasil dicatat.`
      );
    } catch {
      showToast('Gagal mencatat presensi masuk.', 'error');
    } finally {
      setAttendanceBusy(false);
    }
  };

  const handleQuickCheckOut = async () => {
    if (!myTodayAttendance) return;
    setAttendanceBusy(true);
    try {
      await checkOutAttendance(myTodayAttendance);
      showToast(
        `Presensi pulang ${myTodayAttendance.employeeName} berhasil dicatat.`
      );
    } catch {
      showToast('Gagal mencatat presensi pulang.', 'error');
    } finally {
      setAttendanceBusy(false);
    }
  };

  const scopedOrders = useMemo(
    () =>
      selectedBranchId === 'all'
        ? orders
        : orders.filter((o) => o.branchId === selectedBranchId),
    [orders, selectedBranchId]
  );

  const scopedCustomersCount = useMemo(
    () =>
      selectedBranchId === 'all'
        ? customers.length
        : customers.filter((c) => c.branchId === selectedBranchId).length,
    [customers, selectedBranchId]
  );

  const selectedBranchObj = useMemo(
    () => branches.find((b) => b.id === selectedBranchId),
    [branches, selectedBranchId]
  );

  const kpis = useMemo(() => {
    const todayOrders = scopedOrders.filter((o) => o.orderDate === todayStr);
    const monthOrders = scopedOrders.filter((o) => o.orderMonth === monthStr);
    const todayRevenue = todayOrders.reduce((s, o) => s + o.paidAmount, 0);
    const todayWeightKg = todayOrders.reduce((s, o) => s + getOrderWeightKg(o), 0);
    const monthRevenue = monthOrders.reduce((s, o) => s + o.paidAmount, 0);
    const activeCount = scopedOrders.filter(
      (o) => o.status !== 'selesai' && o.status !== 'diambil'
    ).length;
    const readyUnnotified = scopedOrders.filter((o) => o.status === 'selesai' && !o.waNotified);
    const readyCount = scopedOrders.filter((o) => o.status === 'selesai').length;
    return {
      todayOrdersCount: todayOrders.length,
      todayRevenue,
      todayWeightKg,
      monthRevenue,
      activeCount,
      readyCount,
      readyUnnotified,
    };
  }, [scopedOrders, todayStr, monthStr]);

  const dailyWeightByBranch = useMemo(() => {
    if (!isOwner) return { rows: [], totalKg: 0, totalOrders: 0, maxKg: 0 };
    const rows = branches.map((b) => {
      const dayOrders = orders.filter((o) => o.branchId === b.id && o.orderDate === weightDate);
      const kg = Number(
        dayOrders.reduce((sum, o) => sum + getOrderWeightKg(o), 0).toFixed(2)
      );
      return { branch: b, kg, ordersCount: dayOrders.length };
    });
    const totalKg = Number(rows.reduce((s, r) => s + r.kg, 0).toFixed(2));
    const totalOrders = rows.reduce((s, r) => s + r.ordersCount, 0);
    const maxKg = rows.reduce((m, r) => Math.max(m, r.kg), 0);
    return { rows, totalKg, totalOrders, maxKg };
  }, [isOwner, branches, orders, weightDate]);

  const branchSummary = useMemo(() => {
    const visibleBranches = isBranchLocked
      ? branches.filter((b) => b.id === selectedBranchId)
      : branches;
    return visibleBranches.map((b) => {
      const bOrders = orders.filter((o) => o.branchId === b.id);
      const monthRev = bOrders
        .filter((o) => o.orderMonth === monthStr)
        .reduce((s, o) => s + o.paidAmount, 0);
      const todayKg = Number(
        bOrders
          .filter((o) => o.orderDate === todayStr)
          .reduce((s, o) => s + getOrderWeightKg(o), 0)
          .toFixed(2)
      );
      const active = bOrders.filter((o) => o.status !== 'diambil').length;
      return { branch: b, monthRev, todayKg, active, total: bOrders.length };
    });
  }, [branches, isBranchLocked, orders, monthStr, todayStr, selectedBranchId]);

  const handleAdvance = async (order: LaundryOrder) => {
    const next = getNextStatus(order.status);
    if (!next) return;
    try {
      const updated = await updateOrderStatus(order, next);
      showToast(`Status ${order.orderCode} diperbarui ke ${ORDER_STATUS_MAP[next].label}.`);
      if (next === 'selesai') {
        onTriggerWaPrompt(updated);
      }
    } catch {
      showToast('Gagal memperbarui status pesanan.', 'error');
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialData();
      showToast('Data awal A Laundry — more than just clean (2 cabang & contoh pesanan) berhasil dibuat.');
    } catch {
      showToast('Gagal membuat data contoh.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (loadingData) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-[#E2E8EA] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-[#E2E8EA] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (branches.length === 0) {
    return (
      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        <div className="relative h-52 sm:h-64 bg-slate-900">
          {!coverErr ? (
            <Image
              src="/images/branch-cover.jpg"
              alt="Cabang modern A Laundry"
              fill
              sizes="100vw"
              referrerPolicy="no-referrer"
              onError={() => setCoverErr(true)}
              className="object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0F766E] to-slate-900 flex items-center justify-center">
              <Image
                src={BRAND_LOGO_PATH}
                alt="A Laundry"
                width={180}
                height={164}
                referrerPolicy="no-referrer"
                className="w-44 h-auto object-contain opacity-30"
              />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/30 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white flex items-end gap-4">
            <div className="hidden sm:flex w-16 h-16 rounded-2xl bg-white p-1.5 items-center justify-center shadow-lg shrink-0">
              <Image
                src={BRAND_LOGO_PATH}
                alt="Logo A Laundry"
                width={56}
                height={51}
                priority
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Selamat Datang di A Laundry</h2>
              <p className="text-xs font-medium tracking-wide text-[#99F6E4] mt-0.5">
                more than just clean
              </p>
              <p className="text-sm text-slate-200 mt-1 max-w-xl">
                Mulai kelola pesanan, pelacakan cucian real-time, nota WhatsApp, dan banyak cabang
                dari satu dashboard yang rapi.
              </p>
            </div>
          </div>
        </div>
        <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#0D1B1E]">
              {isOwner ? 'Siapkan Cabang Pertama Anda' : 'Belum Ada Cabang Aktif'}
            </h3>
            <p className="text-sm text-slate-600">
              {isOwner
                ? 'Tambahkan cabang secara manual, atau isi contoh awal (2 cabang, layanan, dan 2 pesanan) agar langsung bisa mencoba seluruh fitur.'
                : 'Hubungi pemilik A Laundry (more than just clean) untuk menambahkan cabang sebelum mulai mencatat pesanan.'}
            </p>
          </div>
          {isOwner && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                {seeding ? 'Menyiapkan...' : 'Isi Data Awal (Demo)'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cabang')}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg whitespace-nowrap"
              >
                Tambah Cabang Manual
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Assigned Branch Banner for Employees */}
      {!isOwner && assignedBranch && (
        <div className="bg-white border border-teal-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#0F766E] uppercase tracking-wide">
                Cabang Tugas Anda
              </p>
              <h2 className="text-base font-semibold text-[#0D1B1E] truncate">
                {assignedBranch.name}{' '}
                <span className="font-mono text-xs font-medium text-[#5D7277]">
                  ({assignedBranch.code})
                </span>
              </h2>
              <p className="text-xs text-[#5D7277] truncate mt-0.5">
                {assignedBranch.address} · Buka {assignedBranch.openHours}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!myTodayAttendance ? (
              <button
                type="button"
                disabled={attendanceBusy}
                onClick={handleQuickCheckIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                {attendanceBusy ? 'Menyimpan...' : 'Absen Masuk'}
              </button>
            ) : myTodayAttendance.status === 'hadir' ? (
              <>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  Masuk {myTodayAttendance.checkInTime}
                </span>
                <button
                  type="button"
                  disabled={attendanceBusy}
                  onClick={handleQuickCheckOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {attendanceBusy ? 'Menyimpan...' : 'Absen Pulang'}
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Hadir ({myTodayAttendance.checkInTime}–{myTodayAttendance.checkOutTime} ·{' '}
                {formatDurationLabel(myTodayAttendance.durationMinutes)})
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigate('presensi')}
              className="px-3 py-2 text-xs font-medium text-[#0D1B1E] bg-[#F4F7F7] hover:bg-slate-200/70 border border-[#E2E8EA] rounded-lg transition-colors whitespace-nowrap"
            >
              Riwayat Presensi
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#5D7277]">Pendapatan Hari Ini</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {formatRupiah(kpis.todayRevenue)}
          </p>
          <p className="text-xs text-[#5D7277] tabular-nums">
            {kpis.todayOrdersCount} pesanan · {formatWeightKg(kpis.todayWeightKg)} masuk hari ini
          </p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#5D7277]">Pendapatan Bulan Ini</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {formatRupiah(kpis.monthRevenue)}
          </p>
          <p className="text-xs text-[#5D7277] tabular-nums truncate">
            {selectedBranchObj ? selectedBranchObj.name : `${branches.length} cabang`} ·{' '}
            {scopedCustomersCount} pelanggan
          </p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#5D7277]">Sedang Diproses</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {kpis.activeCount}
          </p>
          <p className="text-xs text-[#5D7277]">Diterima · Dicuci · Pengeringan · Setrika</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#5D7277]">Siap Diambil</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
            {kpis.readyCount}
          </p>
          <p className="text-xs text-[#5D7277] tabular-nums">
            {kpis.readyUnnotified.length} belum dikirim notif WA
          </p>
        </div>
      </div>

      {/* Owner Daily Kilogram Intake per Branch / Outlet */}
      {isOwner && (
        <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8EA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
                <Scale className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#0D1B1E]">
                  Total Kilogram Cucian Masuk per Hari
                </h2>
                <p className="text-xs text-[#5D7277] tabular-nums">
                  Total semua outlet:{' '}
                  <span className="font-mono font-semibold text-[#0F766E]">
                    {formatWeightKg(dailyWeightByBranch.totalKg)}
                  </span>{' '}
                  · {dailyWeightByBranch.totalOrders} pesanan masuk
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex items-center">
                <CalendarDays className="w-3.5 h-3.5 text-[#5D7277] absolute left-2.5 pointer-events-none" />
                <input
                  type="date"
                  value={weightDate}
                  onChange={(e) => setWeightDate(e.target.value || todayStr)}
                  aria-label="Pilih tanggal rekap kilogram"
                  className="pl-8 pr-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:bg-white focus:border-[#0F766E]"
                />
              </div>
              {weightDate !== todayStr && (
                <button
                  type="button"
                  onClick={() => setWeightDate(todayStr)}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  Hari Ini
                </button>
              )}
            </div>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {dailyWeightByBranch.rows.map(({ branch, kg, ordersCount }) => {
              const isSelected = selectedBranchId === branch.id;
              const pct =
                dailyWeightByBranch.maxKg > 0
                  ? Math.round((kg / dailyWeightByBranch.maxKg) * 100)
                  : 0;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => setSelectedBranchId(isSelected ? 'all' : branch.id)}
                  className={`text-left p-4 rounded-xl border transition-colors space-y-2.5 ${
                    isSelected
                      ? 'border-[#0F766E] bg-teal-50/70'
                      : 'border-[#E2E8EA] bg-[#F8FAFB] hover:bg-teal-50/30 hover:border-[#0F766E]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0D1B1E] truncate">
                        {branch.name}
                      </p>
                      <p className="text-[11px] font-mono text-[#5D7277]">
                        {branch.code} · {ordersCount} pesanan
                      </p>
                    </div>
                    <p className="text-lg font-bold font-mono tabular-nums text-[#0F766E] shrink-0">
                      {formatWeightKg(kg)}
                    </p>
                  </div>
                  <div className="h-1.5 w-full bg-[#E2E8EA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F766E] rounded-full transition-all duration-300"
                      style={{ width: `${kg > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Owner Today Attendance Shortcut Strip */}
      {isOwner && (
        <div className="bg-white border border-[#E2E8EA] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0D1B1E]">
                Presensi Karyawan Hari Ini:{' '}
                <span className="font-mono tabular-nums text-[#0F766E]">{todayPresentCount}</span>{' '}
                hadir
              </p>
              <p className="text-xs text-[#5D7277] truncate">
                {selectedBranchObj ? selectedBranchObj.name : 'Seluruh cabang aktif'} ·{' '}
                {todayStr}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('presensi')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Lihat Rekap Presensi
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Owner Pending Employee Verification Notice */}
      {isOwner && pendingUsersCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {pendingUsersCount} karyawan baru menunggu verifikasi akses
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Buka menu Pengguna untuk menyetujui atau menolak permintaan login karyawan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pengguna')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Verifikasi Pengguna
          </button>
        </div>
      )}

      {/* WA Notification Queue Banner (only if real unfinished WA notices exist) */}
      {kpis.readyUnnotified.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                {kpis.readyUnnotified.length} pesanan selesai menunggu notifikasi WhatsApp
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Kirim pesan otomatis agar pelanggan segera mengetahui cucian siap diambil.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onTriggerWaPrompt(kpis.readyUnnotified[0])}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Kirim Notif Pertama
          </button>
        </div>
      )}

      {/* Main Split: Recent Orders + Multi-Branch Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0D1B1E]">Pesanan Terbaru</h2>
              <p className="text-xs text-[#5D7277]">
                Klik status lanjutan untuk memperbarui progres cucian secara real-time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pesanan')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0"
            >
              Semua Pesanan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {scopedOrders.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">Belum ada pesanan pada cabang ini.</p>
              <button
                type="button"
                onClick={onNewOrder}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
              >
                <Plus className="w-4 h-4" />
                Buat Pesanan Pertama
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8EA] text-xs font-medium text-[#5D7277] bg-[#F4F7F7]">
                    <th className="py-3 px-5">Nota &amp; Pelanggan</th>
                    <th className="py-3 px-4">Cabang</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F3] text-sm">
                  {scopedOrders.slice(0, 7).map((order) => {
                    const next = getNextStatus(order.status);
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-5">
                          <p className="font-medium text-[#0D1B1E]">{order.customerName}</p>
                          <p className="text-xs text-[#5D7277] font-mono tabular-nums">
                            {order.orderCode} · {order.totalQtyLabel}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="text-slate-700">{order.branchName}</p>
                          <p className="text-[#5D7277] mt-0.5">Kasir: {order.createdByName}</p>
                        </td>
                        <td className="py-3 px-4">
                          <StatusLabel status={order.status} />
                          <div className="mt-0.5">
                            <PaymentStatusLabel status={order.paymentStatus} />
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0D1B1E] font-medium">
                          {formatRupiah(order.totalAmount)}
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {next && (
                              <button
                                type="button"
                                onClick={() => handleAdvance(order)}
                                className="px-2.5 py-1.5 text-xs font-medium text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap transition-colors"
                              >
                                → {ORDER_STATUS_MAP[next].shortLabel}
                              </button>
                            )}
                            {order.status === 'selesai' && (
                              <button
                                type="button"
                                onClick={() => onTriggerWaPrompt(order)}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                                title="Kirim notifikasi WhatsApp selesai"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(order)}
                              className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                              title="Lihat & cetak nota"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {isOwner && onRequestEditOrder && (
                              <button
                                type="button"
                                onClick={() => onRequestEditOrder(order)}
                                className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                                title="Edit pesanan (khusus pemilik)"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                            {isOwner && onRequestDeleteOrder && (
                              <button
                                type="button"
                                onClick={() => onRequestDeleteOrder(order)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                                title="Hapus pesanan (khusus pemilik)"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Branch Performance */}
        <div className="xl:col-span-4 bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0D1B1E]">Ringkasan Cabang</h2>
              <p className="text-xs text-[#5D7277]">
                {isBranchLocked
                  ? 'Performa cabang tugas Anda'
                  : 'Pilih cabang untuk memfilter tampilan'}
              </p>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => onNavigate('cabang')}
                className="text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap"
              >
                Kelola
              </button>
            )}
          </div>
          <div className="divide-y divide-[#EDF2F3]">
            {branchSummary.map(({ branch, monthRev, todayKg, active }) => {
              const isSelected = selectedBranchId === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  disabled={isBranchLocked}
                  onClick={() => setSelectedBranchId(isSelected ? 'all' : branch.id)}
                  className={`w-full text-left px-5 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                    isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  } ${isBranchLocked ? 'cursor-default' : ''}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <p className="text-sm font-medium text-[#0D1B1E] truncate">{branch.name}</p>
                    </div>
                    <p className="text-xs text-[#5D7277] mt-0.5 tabular-nums">
                      {branch.code} · {active} aktif ·{' '}
                      <span className="font-mono font-medium text-[#0F766E]">
                        {formatWeightKg(todayKg)} hari ini
                      </span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#0D1B1E]">
                      {formatRupiah(monthRev)}
                    </p>
                    <p className="text-[11px] text-[#5D7277]">bulan ini</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
