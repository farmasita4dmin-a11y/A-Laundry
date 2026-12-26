'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  calculateDurationMinutes,
  formatDateIndo,
  formatDurationLabel,
  formatMonthIndo,
  getCurrentMonthStr,
  getTodayDateStr,
} from '@/lib/types';
import { useDashboardData } from './DashboardDataContext';
import { useToast } from './ToastProvider';

function formatLiveClock(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatFullDateIndo(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function EmployeeAttendanceView() {
  const { assignedBranch, attendanceRecords, checkInAttendance, checkOutAttendance } =
    useDashboardData();
  const { showToast } = useToast();

  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthStr());
  const [noteInput, setNoteInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayStr = getTodayDateStr();
  const todayRecord = useMemo(
    () => attendanceRecords.find((r) => r.date === todayStr) || null,
    [attendanceRecords, todayStr]
  );

  const monthRecords = useMemo(
    () =>
      attendanceRecords
        .filter((r) => r.month === selectedMonth)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendanceRecords, selectedMonth]
  );

  const stats = useMemo(() => {
    const totalDays = monthRecords.length;
    const completedDays = monthRecords.filter((r) => r.status === 'selesai').length;
    const totalMinutes = monthRecords.reduce((sum, r) => sum + (r.durationMinutes || 0), 0);
    return { totalDays, completedDays, totalMinutes };
  }, [monthRecords]);

  const elapsedMinutes = useMemo(() => {
    if (!todayRecord || todayRecord.status !== 'hadir') return 0;
    const currentHm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    return calculateDurationMinutes(todayRecord.checkInTime, currentHm);
  }, [todayRecord, now]);

  const handleCheckIn = async () => {
    if (!assignedBranch) {
      showToast('Cabang tugas Anda belum ditentukan oleh pemilik.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await checkInAttendance(noteInput);
      setNoteInput('');
      showToast(`Presensi masuk di ${assignedBranch.name} berhasil dicatat.`);
    } catch {
      showToast('Gagal mencatat presensi masuk.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async () => {
    if (!todayRecord) return;
    setSubmitting(true);
    try {
      const mergedNote = noteInput.trim() ? noteInput : todayRecord.notes;
      await checkOutAttendance(todayRecord, mergedNote);
      setNoteInput('');
      showToast('Presensi pulang berhasil dicatat. Terima kasih atas kerja keras hari ini!');
    } catch {
      showToast('Gagal mencatat presensi pulang.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Assigned Branch Info */}
      {assignedBranch && (
        <div className="bg-white border border-teal-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#0F766E] uppercase tracking-wide">
                Lokasi Presensi Cabang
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
          <div className="text-left sm:text-right shrink-0">
            <p className="text-xl font-mono font-semibold tabular-nums text-[#0D1B1E]">
              {formatLiveClock(now)}
            </p>
            <p className="text-xs text-[#5D7277]">{formatFullDateIndo(now)}</p>
          </div>
        </div>
      )}

      {/* Main Clock-In / Clock-Out Card */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#EDF2F3]">
          <div>
            <h3 className="text-base font-semibold text-[#0D1B1E]">Presensi Hari Ini</h3>
            <p className="text-xs text-[#5D7277] mt-0.5">{formatDateIndo(todayStr)}</p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
            {!todayRecord && <span className="text-[#5D7277]">Belum Absen Masuk</span>}
            {todayRecord?.status === 'hadir' && (
              <span className="text-[#0F766E] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Sedang Bertugas
              </span>
            )}
            {todayRecord?.status === 'selesai' && (
              <span className="text-emerald-700 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Selesai Hari Ini
              </span>
            )}
          </div>
        </div>

        {/* Time Summary Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg px-4 py-3">
            <p className="text-xs text-[#5D7277]">Jam Masuk</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-[#0D1B1E] mt-1">
              {todayRecord ? todayRecord.checkInTime : '--:--'}
            </p>
          </div>
          <div className="bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg px-4 py-3">
            <p className="text-xs text-[#5D7277]">Jam Pulang</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-[#0D1B1E] mt-1">
              {todayRecord?.checkOutTime ? todayRecord.checkOutTime : '--:--'}
            </p>
          </div>
          <div className="bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg px-4 py-3">
            <p className="text-xs text-[#5D7277]">Durasi Kerja</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-[#0F766E] mt-1">
              {!todayRecord
                ? '-'
                : todayRecord.status === 'selesai'
                  ? formatDurationLabel(todayRecord.durationMinutes)
                  : formatDurationLabel(elapsedMinutes)}
            </p>
          </div>
        </div>

        {/* Actions */}
        {todayRecord?.status === 'selesai' ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-900 space-y-0.5">
              <p className="font-semibold">Presensi hari ini sudah lengkap.</p>
              {todayRecord.notes && <p className="text-emerald-800">Catatan: {todayRecord.notes}</p>}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-[#5D7277] mb-1">
                Catatan Shift (opsional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={
                  !todayRecord
                    ? 'Contoh: Shift pagi'
                    : todayRecord.notes || 'Contoh: Serah terima kasir selesai'
                }
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
              />
            </div>

            {!todayRecord ? (
              <button
                type="button"
                disabled={submitting || !assignedBranch}
                onClick={handleCheckIn}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Menyimpan...' : 'Absen Masuk'}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleCheckOut}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" />
                {submitting ? 'Menyimpan...' : 'Absen Pulang'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Monthly KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Total Hari Hadir</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {stats.totalDays}
          </p>
          <p className="text-xs text-[#5D7277]">{formatMonthIndo(selectedMonth)}</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Presensi Lengkap</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
            {stats.completedDays}
          </p>
          <p className="text-xs text-[#5D7277]">Masuk &amp; pulang tercatat</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Total Jam Kerja</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F766E]">
            {formatDurationLabel(stats.totalMinutes)}
          </p>
          <p className="text-xs text-[#5D7277]">Akumulasi bulan dipilih</p>
        </div>
      </div>

      {/* Monthly History Table */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8EA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0D1B1E]">Riwayat Presensi Saya</h3>
            <p className="text-xs text-[#5D7277] mt-0.5">
              Catatan kehadiran bulanan pada cabang tugas Anda
            </p>
          </div>
          <div className="inline-flex items-center gap-2 shrink-0">
            <CalendarDays className="w-4 h-4 text-[#5D7277]" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:border-[#0F766E]"
            />
          </div>
        </div>

        {monthRecords.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5D7277]">
            Belum ada catatan presensi untuk bulan {formatMonthIndo(selectedMonth)}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8EA] text-xs font-medium text-[#5D7277] bg-[#F4F7F7]">
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-4">Cabang</th>
                  <th className="py-3 px-4">Masuk</th>
                  <th className="py-3 px-4">Pulang</th>
                  <th className="py-3 px-4">Durasi</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F3] text-sm">
                {monthRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5 font-medium text-[#0D1B1E] whitespace-nowrap">
                      {formatDateIndo(rec.date)}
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
                        <span className="text-xs font-semibold text-emerald-700">Selesai</span>
                      ) : (
                        <span className="text-xs font-semibold text-[#0F766E]">Sedang Tugas</span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-xs text-[#5D7277] max-w-[240px] truncate">
                      {rec.notes || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
