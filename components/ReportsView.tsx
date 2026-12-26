'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Download } from 'lucide-react';
import {
  formatDateIndo,
  formatMonthIndo,
  formatRupiah,
  getCurrentMonthStr,
  getTodayDateStr,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type PaymentMethod,
} from '@/lib/types';
import { useDashboardData } from './DashboardDataContext';

export function ReportsView() {
  const { orders, branches, selectedBranchId } = useDashboardData();
  const [periodMode, setPeriodMode] = useState<'harian' | 'bulanan'>('harian');
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr());

  const periodOrders = useMemo(() => {
    return orders.filter((o) => {
      if (selectedBranchId !== 'all' && o.branchId !== selectedBranchId) return false;
      if (periodMode === 'harian') return o.orderDate === selectedDate;
      return o.orderMonth === selectedMonth;
    });
  }, [orders, selectedBranchId, periodMode, selectedDate, selectedMonth]);

  const summary = useMemo(() => {
    const gross = periodOrders.reduce((s, o) => s + o.totalAmount, 0);
    const collected = periodOrders.reduce((s, o) => s + o.paidAmount, 0);
    const receivable = Math.max(0, gross - collected);
    const totalKg = periodOrders.reduce((s, o) => s + (o.totalWeightKg || 0), 0);

    const byMethod: Record<PaymentMethod, number> = {
      tunai: 0,
      qris: 0,
      transfer: 0,
    };
    for (const o of periodOrders) {
      byMethod[o.paymentMethod] += o.paidAmount;
    }

    const byBranch = branches.map((b) => {
      const bOrders = orders.filter(
        (o) =>
          o.branchId === b.id &&
          (periodMode === 'harian' ? o.orderDate === selectedDate : o.orderMonth === selectedMonth)
      );
      return {
        name: b.name,
        code: b.code,
        count: bOrders.length,
        collected: bOrders.reduce((s, o) => s + o.paidAmount, 0),
        gross: bOrders.reduce((s, o) => s + o.totalAmount, 0),
      };
    });

    return { gross, collected, receivable, totalKg, byMethod, byBranch };
  }, [periodOrders, orders, branches, periodMode, selectedDate, selectedMonth]);

  const chartData = useMemo(() => {
    const scoped =
      selectedBranchId === 'all'
        ? orders
        : orders.filter((o) => o.branchId === selectedBranchId);

    if (periodMode === 'harian') {
      // Last 14 days ending on selectedDate
      const end = new Date(`${selectedDate}T00:00:00`);
      const rows: { label: string; date: string; pendapatan: number }[] = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(end);
        d.setDate(end.getDate() - i);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const key = `${y}-${m}-${day}`;
        const rev = scoped
          .filter((o) => o.orderDate === key)
          .reduce((s, o) => s + o.paidAmount, 0);
        rows.push({ label: `${day}/${m}`, date: key, pendapatan: rev });
      }
      return rows;
    }

    // Monthly mode: breakdown per day inside selectedMonth
    const [y, m] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const rows: { label: string; date: string; pendapatan: number }[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dd = String(day).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      const key = `${y}-${mm}-${dd}`;
      const rev = scoped
        .filter((o) => o.orderDate === key)
        .reduce((s, o) => s + o.paidAmount, 0);
      rows.push({ label: String(day), date: key, pendapatan: rev });
    }
    return rows;
  }, [orders, selectedBranchId, periodMode, selectedDate, selectedMonth]);

  const handleExportCsv = () => {
    const header = [
      'Kode Nota',
      'Tanggal',
      'Cabang',
      'Pelanggan',
      'No WhatsApp',
      'Ringkasan',
      'Total (Rp)',
      'Dibayar (Rp)',
      'Status Bayar',
      'Metode',
      'Status Cucian',
    ];
    const lines = periodOrders.map((o) => [
      o.orderCode,
      o.orderDate,
      `"${o.branchName.replaceAll('"', '""')}"`,
      `"${o.customerName.replaceAll('"', '""')}"`,
      o.customerPhone,
      `"${o.totalQtyLabel}"`,
      o.totalAmount,
      o.paidAmount,
      PAYMENT_STATUS_LABELS[o.paymentStatus],
      PAYMENT_METHOD_LABELS[o.paymentMethod],
      o.status,
    ]);
    const csv = [header.join(','), ...lines.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-a-laundry-${periodMode === 'harian' ? selectedDate : selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setPeriodMode('harian')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                periodMode === 'harian'
                  ? 'bg-white text-[#0D1B1E] shadow-sm'
                  : 'text-slate-600 hover:text-[#0D1B1E]'
              }`}
            >
              Laporan Harian
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('bulanan')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                periodMode === 'bulanan'
                  ? 'bg-white text-[#0D1B1E] shadow-sm'
                  : 'text-slate-600 hover:text-[#0D1B1E]'
              }`}
            >
              Laporan Bulanan
            </button>
          </div>

          {periodMode === 'harian' ? (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={periodOrders.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Unduh CSV
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Uang Masuk (Diterima)</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
            {formatRupiah(summary.collected)}
          </p>
          <p className="text-xs text-[#5D7277]">
            {periodMode === 'harian'
              ? formatDateIndo(selectedDate)
              : formatMonthIndo(selectedMonth)}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Total Omzet Pesanan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {formatRupiah(summary.gross)}
          </p>
          <p className="text-xs text-[#5D7277] tabular-nums">{periodOrders.length} nota</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Piutang / Belum Lunas</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {formatRupiah(summary.receivable)}
          </p>
          <p className="text-xs text-[#5D7277]">Menunggu pelunasan</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Total Berat Kiloan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {Number(summary.totalKg.toFixed(1))} kg
          </p>
          <p className="text-xs text-[#5D7277]">Tercatat pada periode ini</p>
        </div>
      </div>

      {/* Revenue Chart + Method Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0D1B1E]">
              {periodMode === 'harian'
                ? 'Tren Pendapatan 14 Hari Terakhir'
                : `Grafik Pendapatan Harian — ${formatMonthIndo(selectedMonth)}`}
            </h3>
            <p className="text-xs text-[#5D7277]">Berdasarkan pembayaran yang telah diterima</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8EA" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#5D7277' }}
                  axisLine={{ stroke: '#E2E8EA' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#5D7277' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(val) => [formatRupiah(Number(val)), 'Pendapatan']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8EA',
                    backgroundColor: '#FFFFFF',
                    boxShadow: '0 8px 24px rgba(13, 27, 30, 0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="pendapatan" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 space-y-6">
          <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0D1B1E]">Metode Pembayaran</h3>
            <div className="divide-y divide-[#EDF2F3] text-sm">
              {(['tunai', 'qris', 'transfer'] as PaymentMethod[]).map((m) => (
                <div key={m} className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">{PAYMENT_METHOD_LABELS[m]}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#0D1B1E]">
                    {formatRupiah(summary.byMethod[m])}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0D1B1E]">Perbandingan Cabang</h3>
            <div className="divide-y divide-[#EDF2F3] text-sm">
              {summary.byBranch.map((b) => (
                <div key={b.code} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-[#0D1B1E] truncate">{b.name}</p>
                    <p className="text-xs text-[#5D7277] tabular-nums">{b.count} pesanan</p>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-[#0D1B1E] shrink-0">
                    {formatRupiah(b.collected)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Period Transactions Table */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8EA]">
          <h3 className="text-sm font-semibold text-[#0D1B1E]">Rincian Transaksi Periode</h3>
        </div>
        {periodOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5D7277]">
            Tidak ada transaksi pada periode yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8EA] text-xs font-medium text-[#5D7277] bg-[#F4F7F7]">
                  <th className="py-3 px-5">Kode Nota</th>
                  <th className="py-3 px-4">Pelanggan</th>
                  <th className="py-3 px-4">Cabang</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-5 text-right">Diterima</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F3]">
                {periodOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-700">
                      {o.orderCode}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0D1B1E]">{o.customerName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{o.branchName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {PAYMENT_METHOD_LABELS[o.paymentMethod]} ·{' '}
                      {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatRupiah(o.totalAmount)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-emerald-700">
                      {formatRupiah(o.paidAmount)}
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
