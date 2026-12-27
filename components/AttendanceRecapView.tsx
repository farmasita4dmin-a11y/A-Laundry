'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  formatDateIndo,
  formatDurationLabel,
  formatMonthIndo,
  getCurrentMonthStr,
  getTodayDateStr,
  type AttendanceRecord,
  type BranchEmployee,
} from '@/lib/types';
import { useDashboardData } from './DashboardDataContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useToast } from './ToastProvider';

type RecapMode = 'harian' | 'bulanan';

function avgTimeLabel(times: string[]): string {
  const valid = times
    .map((t) => {
      const [h, m] = t.split(':').map(Number);
      return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m;
    })
    .filter((v): v is number => v !== null);
  if (valid.length === 0) return '-';
  const avg = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
  const hh = String(Math.floor(avg / 60)).padStart(2, '0');
  const mm = String(avg % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function AttendanceRecapView() {
  const {
    branches,
    teamMembers,
    branchEmployees,
    attendanceRecords,
    selectedBranchId,
    setSelectedBranchId,
    ownerCloseAttendance,
    ownerUpdateAttendance,
    deleteAttendanceRecord,
    createBranchEmployee,
    updateBranchEmployee,
    deleteBranchEmployee,
  } = useDashboardData();
  const { showToast } = useToast();

  const [mode, setMode] = useState<RecapMode>('harian');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthStr());
  const [closingRecord, setClosingRecord] = useState<AttendanceRecord | null>(null);
  const [closeTimeInput, setCloseTimeInput] = useState<string>('17:00');
  const [closeNoteInput, setCloseNoteInput] = useState<string>('');
  const [savingClose, setSavingClose] = useState(false);

  // Full edit attendance modal
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editInTime, setEditInTime] = useState('08:00');
  const [editOutTime, setEditOutTime] = useState('');
  const [editStatus, setEditStatus] = useState<'hadir' | 'selesai'>('hadir');
  const [editNotes, setEditNotes] = useState('');
  const [savingEditRec, setSavingEditRec] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<AttendanceRecord | null>(null);

  // Branch Employees Roster Modal
  const [rosterOpen, setRosterOpen] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empBranchId, setEmpBranchId] = useState('');
  const [empRole, setEmpRole] = useState('Kasir / Operasional');
  const [savingEmp, setSavingEmp] = useState(false);
  const [editingEmp, setEditingEmp] = useState<BranchEmployee | null>(null);
  const [editEmpName, setEditEmpName] = useState('');
  const [editEmpBranchId, setEditEmpBranchId] = useState('');
  const [editEmpRole, setEditEmpRole] = useState('');
  const [editEmpActive, setEditEmpActive] = useState(true);
  const [savingEditEmp, setSavingEditEmp] = useState(false);
  const [empToDelete, setEmpToDelete] = useState<BranchEmployee | null>(null);

  const periodRecords = useMemo(
    () =>
      attendanceRecords.filter((r) =>
        mode === 'harian' ? r.date === selectedDate : r.month === selectedMonth
      ),
    [attendanceRecords, mode, selectedDate, selectedMonth]
  );

  const scopedRecords = useMemo(
    () =>
      selectedBranchId === 'all'
        ? periodRecords
        : periodRecords.filter((r) => r.branchId === selectedBranchId),
    [periodRecords, selectedBranchId]
  );

  const kpis = useMemo(() => {
    const total = scopedRecords.length;
    const activeNow = scopedRecords.filter((r) => r.status === 'hadir').length;
    const completed = scopedRecords.filter((r) => r.status === 'selesai').length;
    const totalMinutes = scopedRecords.reduce((sum, r) => sum + (r.durationMinutes || 0), 0);
    return { total, activeNow, completed, totalMinutes };
  }, [scopedRecords]);

  const branchRecap = useMemo(() => {
    return branches.map((branch) => {
      const rosterCount = branchEmployees.filter(
        (e) => e.branchId === branch.id && e.isActive
      ).length;
      const teamCount = teamMembers.filter(
        (m) => m.role === 'staff' && m.status === 'active' && m.branchId === branch.id
      ).length;
      const bStaffCount = rosterCount > 0 ? rosterCount : teamCount;
      const bRecords = periodRecords.filter((r) => r.branchId === branch.id);
      const uniqueEmployees = new Set(
        bRecords.map((r) => r.employeeKey || r.employeeUid)
      ).size;
      const activeNow = bRecords.filter((r) => r.status === 'hadir').length;
      const totalMinutes = bRecords.reduce((sum, r) => sum + (r.durationMinutes || 0), 0);
      return {
        branch,
        bStaffCount,
        totalEntries: bRecords.length,
        uniqueEmployees,
        activeNow,
        totalMinutes,
      };
    });
  }, [branches, branchEmployees, teamMembers, periodRecords]);

  const employeeRecap = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        employeeName: string;
        employeeEmail: string;
        branchName: string;
        daysPresent: number;
        completedDays: number;
        openDays: number;
        totalMinutes: number;
        checkInTimes: string[];
      }
    >();
    for (const rec of scopedRecords) {
      const empId = rec.employeeKey || rec.employeeUid;
      const key = `${empId}_${rec.branchId}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          employeeName: rec.employeeName,
          employeeEmail: rec.employeeEmail,
          branchName: rec.branchName,
          daysPresent: 1,
          completedDays: rec.status === 'selesai' ? 1 : 0,
          openDays: rec.status === 'hadir' ? 1 : 0,
          totalMinutes: rec.durationMinutes || 0,
          checkInTimes: [rec.checkInTime],
        });
      } else {
        existing.daysPresent += 1;
        existing.completedDays += rec.status === 'selesai' ? 1 : 0;
        existing.openDays += rec.status === 'hadir' ? 1 : 0;
        existing.totalMinutes += rec.durationMinutes || 0;
        existing.checkInTimes.push(rec.checkInTime);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => a.branchName.localeCompare(b.branchName) || a.employeeName.localeCompare(b.employeeName)
    );
  }, [scopedRecords]);

  const activeRosterList = useMemo(
    () =>
      selectedBranchId === 'all'
        ? branchEmployees
        : branchEmployees.filter((e) => e.branchId === selectedBranchId),
    [branchEmployees, selectedBranchId]
  );

  const handleOpenRoster = () => {
    setEmpBranchId(selectedBranchId !== 'all' ? selectedBranchId : branches[0]?.id || '');
    setEmpName('');
    setEmpRole('Kasir / Operasional');
    setRosterOpen(true);
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (empName.trim().length < 2) {
      showToast('Masukkan nama karyawan minimal 2 huruf.', 'error');
      return;
    }
    if (!empBranchId) {
      showToast('Pilih cabang penempatan terlebih dahulu.', 'error');
      return;
    }
    setSavingEmp(true);
    try {
      await createBranchEmployee({
        name: empName,
        branchId: empBranchId,
        roleLabel: empRole,
      });
      setEmpName('');
      showToast('Nama karyawan berhasil ditambahkan ke cabang.');
    } catch {
      showToast('Gagal menambahkan nama karyawan.', 'error');
    } finally {
      setSavingEmp(false);
    }
  };

  const handleToggleEmployee = async (id: string) => {
    const emp = branchEmployees.find((e) => e.id === id);
    if (!emp) return;
    try {
      await updateBranchEmployee(emp.id, {
        name: emp.name,
        branchId: emp.branchId,
        roleLabel: emp.roleLabel,
        isActive: !emp.isActive,
      });
      showToast(
        `${emp.name} ${emp.isActive ? 'dinonaktifkan' : 'diaktifkan kembali'}.`
      );
    } catch {
      showToast('Gagal memperbarui status karyawan.', 'error');
    }
  };

  const handleConfirmDeleteEmployee = async () => {
    if (!empToDelete) return;
    try {
      await deleteBranchEmployee(empToDelete.id);
      showToast(`Nama karyawan ${empToDelete.name} dihapus dari daftar cabang.`);
    } catch {
      showToast('Gagal menghapus nama karyawan.', 'error');
    }
  };

  const handleOpenEditEmployee = (emp: BranchEmployee) => {
    setEditingEmp(emp);
    setEditEmpName(emp.name);
    setEditEmpBranchId(emp.branchId);
    setEditEmpRole(emp.roleLabel || '');
    setEditEmpActive(emp.isActive);
  };

  const handleSaveEditEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp || editEmpName.trim().length < 2) {
      showToast('Nama karyawan minimal 2 huruf.', 'error');
      return;
    }
    setSavingEditEmp(true);
    try {
      await updateBranchEmployee(editingEmp.id, {
        name: editEmpName.trim(),
        branchId: editEmpBranchId,
        roleLabel: editEmpRole.trim(),
        isActive: editEmpActive,
      });
      showToast(`Data karyawan ${editEmpName.trim()} diperbarui.`);
      setEditingEmp(null);
    } catch {
      showToast('Gagal menyimpan perubahan karyawan.', 'error');
    } finally {
      setSavingEditEmp(false);
    }
  };

  const handleOpenCloseModal = (rec: AttendanceRecord) => {
    setClosingRecord(rec);
    setCloseTimeInput('17:00');
    setCloseNoteInput(rec.notes || '');
  };

  const handleOpenEditRecord = (rec: AttendanceRecord) => {
    setEditingRecord(rec);
    setEditInTime(rec.checkInTime);
    setEditOutTime(rec.checkOutTime || '17:00');
    setEditStatus(rec.status);
    setEditNotes(rec.notes || '');
  };

  const handleSaveEditRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setSavingEditRec(true);
    try {
      await ownerUpdateAttendance(editingRecord, {
        checkInTime: editInTime,
        checkOutTime: editOutTime,
        status: editStatus,
        notes: editNotes,
      });
      showToast(`Presensi ${editingRecord.employeeName} diperbarui.`);
      setEditingRecord(null);
    } catch {
      showToast('Gagal memperbarui presensi. Pastikan format jam JJ:MM.', 'error');
    } finally {
      setSavingEditRec(false);
    }
  };

  const handleConfirmClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closingRecord) return;
    setSavingClose(true);
    try {
      await ownerCloseAttendance(closingRecord, closeTimeInput, closeNoteInput);
      showToast(`Presensi ${closingRecord.employeeName} berhasil ditandai selesai.`);
      setClosingRecord(null);
    } catch {
      showToast('Gagal menyimpan jam pulang. Gunakan format JJ:MM.', 'error');
    } finally {
      setSavingClose(false);
    }
  };

  const handleConfirmDeleteRecord = async () => {
    if (!recordToDelete) return;
    try {
      await deleteAttendanceRecord(recordToDelete.id);
      showToast(`Data presensi ${recordToDelete.employeeName} berhasil dihapus.`);
    } catch {
      showToast('Gagal menghapus data presensi.', 'error');
    }
  };

  const handleExportCsv = () => {
    if (scopedRecords.length === 0) {
      showToast('Tidak ada data presensi untuk diekspor.', 'error');
      return;
    }
    const headers = [
      'Tanggal',
      'Cabang',
      'Nama Karyawan',
      'Akun Pencatat',
      'Jam Masuk',
      'Jam Pulang',
      'Durasi (Menit)',
      'Status',
      'Catatan',
    ];
    const escapeCell = (val: string | number) => `"${String(val).replaceAll('"', '""')}"`;
    const rows = scopedRecords.map((r) => [
      r.date,
      r.branchName,
      r.employeeName,
      r.employeeEmail,
      r.checkInTime,
      r.checkOutTime || '',
      r.durationMinutes || 0,
      r.status === 'selesai' ? 'Selesai' : 'Sedang Tugas',
      r.notes || '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const periodLabel = mode === 'harian' ? selectedDate : selectedMonth;
    link.download = `rekap-presensi-${periodLabel}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Rekap presensi CSV berhasil diunduh.');
  };

  const periodTitle =
    mode === 'harian' ? formatDateIndo(selectedDate) : formatMonthIndo(selectedMonth);

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E2E8EA] bg-[#F4F7F7] p-0.5">
            <button
              type="button"
              onClick={() => setMode('harian')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'harian'
                  ? 'bg-white text-[#0D1B1E] shadow-xs'
                  : 'text-[#5D7277] hover:text-[#0D1B1E]'
              }`}
            >
              Harian
            </button>
            <button
              type="button"
              onClick={() => setMode('bulanan')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'bulanan'
                  ? 'bg-white text-[#0D1B1E] shadow-xs'
                  : 'text-[#5D7277] hover:text-[#0D1B1E]'
              }`}
            >
              Bulanan
            </button>
          </div>

          <div className="inline-flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#5D7277]" />
            {mode === 'harian' ? (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
              />
            ) : (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
              />
            )}
          </div>

          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
          >
            <option value="all">Semua Cabang ({branches.length})</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenRoster}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Kelola Nama Karyawan
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0D1B1E] bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Total Kehadiran</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {kpis.total}
          </p>
          <p className="text-xs text-[#5D7277]">{periodTitle}</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Sedang Bertugas</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F766E]">
            {kpis.activeNow}
          </p>
          <p className="text-xs text-[#5D7277]">Belum absen pulang</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Selesai Lengkap</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
            {kpis.completed}
          </p>
          <p className="text-xs text-[#5D7277]">Masuk &amp; pulang tercatat</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Total Jam Kerja</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {formatDurationLabel(kpis.totalMinutes)}
          </p>
          <p className="text-xs text-[#5D7277]">Akumulasi durasi selesai</p>
        </div>
      </div>

      {/* Per-Branch Recap Grid */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#0D1B1E]">Rekap Presensi per Cabang</h3>
            <p className="text-xs text-[#5D7277] mt-0.5">
              Klik cabang untuk memfilter tabel detail ({periodTitle})
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-[#5D7277] whitespace-nowrap">
            <Users className="w-3.5 h-3.5 text-[#0F766E]" />
            {branchEmployees.filter((e) => e.isActive).length} nama terdaftar
          </span>
        </div>

        {branches.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5D7277]">Belum ada cabang terdaftar.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-[#EDF2F3]">
            {branchRecap.map(
              ({ branch, bStaffCount, totalEntries, uniqueEmployees, activeNow, totalMinutes }) => {
                const isActive = selectedBranchId === branch.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => setSelectedBranchId(isActive ? 'all' : branch.id)}
                    className={`text-left p-5 transition-colors space-y-3 ${
                      isActive ? 'bg-teal-50/80' : 'bg-white hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                          <p className="text-sm font-semibold text-[#0D1B1E] truncate">
                            {branch.name}
                          </p>
                        </div>
                        <p className="text-xs text-[#5D7277] font-mono mt-0.5">
                          {branch.code} · {bStaffCount} karyawan aktif
                        </p>
                      </div>
                      {isActive && (
                        <span className="text-[11px] font-semibold text-[#0F766E] whitespace-nowrap">
                          Aktif
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EDF2F3] text-xs">
                      <div>
                        <p className="text-[#5D7277]">{mode === 'harian' ? 'Hadir' : 'Total'}</p>
                        <p className="font-mono font-semibold tabular-nums text-[#0D1B1E] mt-0.5">
                          {mode === 'harian' ? `${uniqueEmployees}/${bStaffCount}` : `${totalEntries}x`}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5D7277]">Bertugas</p>
                        <p className="font-mono font-semibold tabular-nums text-[#0F766E] mt-0.5">
                          {activeNow}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5D7277]">Jam Kerja</p>
                        <p className="font-mono font-semibold tabular-nums text-[#0D1B1E] mt-0.5">
                          {formatDurationLabel(totalMinutes)}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              }
            )}
          </div>
        )}
      </div>

      {/* Employee Monthly Summary Table (only in Bulanan mode) */}
      {mode === 'bulanan' && (
        <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8EA]">
            <h3 className="text-sm font-semibold text-[#0D1B1E]">
              Ringkasan per Karyawan — {formatMonthIndo(selectedMonth)}
            </h3>
            <p className="text-xs text-[#5D7277] mt-0.5">
              Akumulasi kehadiran dan jam kerja berdasarkan nama karyawan terpilih
            </p>
          </div>

          {employeeRecap.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5D7277]">
              Belum ada data presensi pada bulan ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8EA] text-xs font-medium text-[#5D7277] bg-[#F4F7F7]">
                    <th className="py-3 px-5">Nama Karyawan</th>
                    <th className="py-3 px-4">Cabang</th>
                    <th className="py-3 px-4 text-right">Hadir</th>
                    <th className="py-3 px-4 text-right">Lengkap</th>
                    <th className="py-3 px-4 text-right">Belum Pulang</th>
                    <th className="py-3 px-4 text-right">Rata-rata Masuk</th>
                    <th className="py-3 px-5 text-right">Total Jam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F3] text-sm">
                  {employeeRecap.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5">
                        <p className="font-medium text-[#0D1B1E]">{row.employeeName}</p>
                        <p className="text-xs text-[#5D7277]">{row.employeeEmail}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5D7277] whitespace-nowrap">
                        {row.branchName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0D1B1E]">
                        {row.daysPresent} hari
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {row.completedDays}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        {row.openDays}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5D7277]">
                        {avgTimeLabel(row.checkInTimes)}
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-[#0F766E]">
                        {formatDurationLabel(row.totalMinutes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Detailed Attendance Log */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8EA]">
          <h3 className="text-sm font-semibold text-[#0D1B1E]">
            Detail Presensi — {periodTitle}
          </h3>
          <p className="text-xs text-[#5D7277] mt-0.5">
            Menampilkan {scopedRecords.length} catatan presensi secara real-time
          </p>
        </div>

        {scopedRecords.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5D7277]">
            Belum ada presensi tercatat untuk periode dan cabang yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8EA] text-xs font-medium text-[#5D7277] bg-[#F4F7F7]">
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-4">Karyawan</th>
                  <th className="py-3 px-4">Cabang</th>
                  <th className="py-3 px-4">Masuk</th>
                  <th className="py-3 px-4">Pulang</th>
                  <th className="py-3 px-4">Durasi</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Catatan</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F3] text-sm">
                {scopedRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5 text-xs font-medium text-[#0D1B1E] whitespace-nowrap">
                      {formatDateIndo(rec.date)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0D1B1E] whitespace-nowrap">
                        {rec.employeeName}
                      </p>
                      <p className="text-[11px] text-[#5D7277]">{rec.employeeEmail}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5D7277] whitespace-nowrap">
                      {rec.branchName}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#0D1B1E]">
                      {rec.checkInTime}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#0D1B1E]">
                      {rec.checkOutTime || '-'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#5D7277] whitespace-nowrap">
                      {rec.status === 'selesai' ? formatDurationLabel(rec.durationMinutes) : '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {rec.status === 'selesai' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selesai
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
                          <Clock className="w-3.5 h-3.5" />
                          Bertugas
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5D7277] max-w-[200px] truncate">
                      {rec.notes || '-'}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        {rec.status === 'hadir' && (
                          <button
                            type="button"
                            onClick={() => handleOpenCloseModal(rec)}
                            className="px-2.5 py-1 text-xs font-medium text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap transition-colors"
                          >
                            Tandai Pulang
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenEditRecord(rec)}
                          className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                          title="Edit presensi"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecordToDelete(rec)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                          title="Hapus presensi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Owner Manage Branch Employees Modal */}
      {rosterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50">
          <div className="w-full max-w-2xl bg-white border border-[#E2E8EA] rounded-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-[#E2E8EA] flex items-start justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-semibold text-[#0D1B1E]">
                  Kelola Nama Karyawan Cabang
                </h3>
                <p className="text-xs text-[#5D7277] mt-0.5">
                  Nama yang ditambahkan otomatis muncul di pilihan Nama Karyawan di bawah Cabang
                  Tugas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRosterOpen(false)}
                className="p-1.5 text-[#5D7277] hover:bg-slate-100 rounded-md"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleAddEmployee}
              className="p-6 border-b border-[#EDF2F3] bg-[#F4F7F7]/60 grid grid-cols-1 sm:grid-cols-12 gap-3 shrink-0"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-[#5D7277] mb-1">
                  Nama Karyawan
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="Contoh: Siti Rahma"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-[#5D7277] mb-1">
                  Cabang Tugas
                </label>
                <select
                  required
                  value={empBranchId}
                  onChange={(e) => setEmpBranchId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4 flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-medium text-[#5D7277] mb-1">
                    Posisi
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={empRole}
                    onChange={(e) => setEmpRole(e.target.value)}
                    placeholder="Kasir / Cuci"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingEmp || branches.length === 0}
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Tambah
                </button>
              </div>
            </form>

            <div className="overflow-y-auto flex-1 divide-y divide-[#EDF2F3]">
              {activeRosterList.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#5D7277]">
                  Belum ada nama karyawan terdaftar pada filter cabang ini.
                </div>
              ) : (
                activeRosterList.map((emp) => (
                  <div
                    key={emp.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/60"
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          emp.isActive ? 'text-[#0D1B1E]' : 'text-slate-400 line-through'
                        }`}
                      >
                        {emp.name}
                      </p>
                      <p className="text-xs text-[#5D7277] truncate">
                        {emp.branchName} · {emp.roleLabel || 'Karyawan'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleEmployee(emp.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                          emp.isActive
                            ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                            : 'text-[#5D7277] bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        {emp.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEditEmployee(emp)}
                        className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                        title="Edit nama karyawan"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmpToDelete(emp)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                        title="Hapus nama karyawan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Owner Manual Clock-Out Modal */}
      {closingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50">
          <div className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#0D1B1E]">Tandai Jam Pulang</h3>
                <p className="text-xs text-[#5D7277] mt-0.5">
                  {closingRecord.employeeName} · {closingRecord.branchName} ·{' '}
                  {formatDateIndo(closingRecord.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClosingRecord(null)}
                className="p-1.5 text-[#5D7277] hover:bg-slate-100 rounded-md"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmClose} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5D7277] mb-1">
                  Jam Pulang (Masuk: {closingRecord.checkInTime})
                </label>
                <input
                  type="time"
                  required
                  value={closeTimeInput}
                  onChange={(e) => setCloseTimeInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D7277] mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={closeNoteInput}
                  onChange={(e) => setCloseNoteInput(e.target.value)}
                  placeholder="Contoh: Ditutup manual oleh pemilik"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClosingRecord(null)}
                  className="px-4 py-2 text-xs font-medium text-[#5D7277] bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingClose}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                >
                  {savingClose ? 'Menyimpan...' : 'Simpan Jam Pulang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Owner Edit Attendance Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50">
          <div className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#0D1B1E]">Edit Data Presensi</h3>
                <p className="text-xs text-[#5D7277] mt-0.5">
                  {editingRecord.employeeName} · {editingRecord.branchName} ·{' '}
                  {formatDateIndo(editingRecord.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="p-1.5 text-[#5D7277] hover:bg-slate-100 rounded-md"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditRecord} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5D7277] mb-1">
                    Jam Masuk
                  </label>
                  <input
                    type="time"
                    required
                    value={editInTime}
                    onChange={(e) => setEditInTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5D7277] mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'hadir' | 'selesai')}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                  >
                    <option value="hadir">Bertugas</option>
                    <option value="selesai">Selesai</option>
                  </select>
                </div>
              </div>

              {editStatus === 'selesai' && (
                <div>
                  <label className="block text-xs font-medium text-[#5D7277] mb-1">
                    Jam Pulang
                  </label>
                  <input
                    type="time"
                    required
                    value={editOutTime}
                    onChange={(e) => setEditOutTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#5D7277] mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 text-xs font-medium text-[#5D7277] bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEditRec}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                >
                  {savingEditRec ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Owner Edit Branch Employee Modal */}
      {editingEmp && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center p-4 bg-[#0B1618]/50">
          <div className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#0D1B1E]">Edit Nama Karyawan</h3>
                <p className="text-xs text-[#5D7277] mt-0.5">
                  Perubahan otomatis tersinkron ke pilihan Nama Karyawan cabang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="p-1.5 text-[#5D7277] hover:bg-slate-100 rounded-md"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditEmployee} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#5D7277] mb-1">
                  Nama Karyawan
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={editEmpName}
                  onChange={(e) => setEditEmpName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5D7277] mb-1">
                  Cabang Tugas
                </label>
                <select
                  required
                  value={editEmpBranchId}
                  onChange={(e) => setEditEmpBranchId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5D7277] mb-1">Posisi</label>
                <input
                  type="text"
                  maxLength={60}
                  value={editEmpRole}
                  onChange={(e) => setEditEmpRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editEmpActive}
                  onChange={(e) => setEditEmpActive(e.target.checked)}
                  className="w-4 h-4 accent-[#0F766E] rounded"
                />
                <span>Karyawan aktif</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEmp(null)}
                  className="px-4 py-2 text-xs font-medium text-[#5D7277] bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEditEmp}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                >
                  {savingEditEmp ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmations */}
      <ConfirmDeleteModal
        open={Boolean(recordToDelete)}
        title="Hapus Data Presensi"
        description="Catatan presensi ini akan dihapus permanen dari rekap cabang."
        details={
          recordToDelete
            ? [
                { label: 'Karyawan', value: recordToDelete.employeeName },
                { label: 'Cabang', value: recordToDelete.branchName },
                { label: 'Tanggal', value: formatDateIndo(recordToDelete.date) },
                {
                  label: 'Jam Masuk / Pulang',
                  value: `${recordToDelete.checkInTime} - ${recordToDelete.checkOutTime || '-'}`,
                  mono: true,
                },
              ]
            : []
        }
        confirmLabel="Hapus Presensi"
        onConfirm={handleConfirmDeleteRecord}
        onClose={() => setRecordToDelete(null)}
      />

      <ConfirmDeleteModal
        open={Boolean(empToDelete)}
        title="Hapus Nama Karyawan"
        description="Nama karyawan ini akan dihapus dari daftar pilihan cabang. Riwayat presensi lama tetap tersimpan."
        details={
          empToDelete
            ? [
                { label: 'Nama Karyawan', value: empToDelete.name },
                { label: 'Cabang', value: empToDelete.branchName },
                { label: 'Posisi', value: empToDelete.roleLabel || 'Karyawan' },
              ]
            : []
        }
        confirmLabel="Hapus Karyawan"
        onConfirm={handleConfirmDeleteEmployee}
        onClose={() => setEmpToDelete(null)}
      />
    </div>
  );
}
