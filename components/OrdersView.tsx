'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Printer,
  MessageCircle,
  Wallet,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  formatDateIndo,
  formatRupiah,
  getNextStatus,
  ORDER_STATUS_LIST,
  ORDER_STATUS_MAP,
  PAYMENT_METHOD_LABELS,
  type LaundryOrder,
  type OrderStatus,
  type PaymentMethod,
} from '@/lib/types';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { PaymentStatusLabel, StatusLabel } from './StatusBadge';
import { useToast } from './ToastProvider';

interface OrdersViewProps {
  onNewOrder: () => void;
  onOpenReceipt: (order: LaundryOrder) => void;
  onTriggerWaPrompt: (order: LaundryOrder) => void;
}

export function OrdersView({
  onNewOrder,
  onOpenReceipt,
  onTriggerWaPrompt,
}: OrdersViewProps) {
  const { isOwner } = useAuth();
  const {
    orders,
    selectedBranchId,
    updateOrderStatus,
    updateOrderPayment,
    deleteOrder,
  } = useDashboardData();
  const { showToast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [paymentModalOrder, setPaymentModalOrder] = useState<LaundryOrder | null>(null);
  const [payInput, setPayInput] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('tunai');
  const [savingPay, setSavingPay] = useState(false);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (selectedBranchId !== 'all' && o.branchId !== selectedBranchId) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.branchName.toLowerCase().includes(q)
      );
    });
  }, [orders, selectedBranchId, statusFilter, searchTerm]);

  const handleStatusChange = async (order: LaundryOrder, nextStatus: OrderStatus) => {
    if (order.status === 'diambil' && !isOwner) {
      showToast('Pesanan yang sudah diambil hanya dapat dikoreksi oleh pemilik.', 'info');
      return;
    }
    try {
      const updated = await updateOrderStatus(order, nextStatus);
      showToast(`Status ${order.orderCode} diubah ke ${ORDER_STATUS_MAP[nextStatus].label}.`);
      if (nextStatus === 'selesai') {
        onTriggerWaPrompt(updated);
      }
    } catch {
      showToast('Gagal mengubah status pesanan.', 'error');
    }
  };

  const openPaymentModal = (order: LaundryOrder) => {
    setPaymentModalOrder(order);
    setPayInput(order.totalAmount);
    setPayMethod(order.paymentMethod);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalOrder) return;
    setSavingPay(true);
    try {
      await updateOrderPayment(paymentModalOrder, payInput, payMethod);
      showToast(`Pembayaran ${paymentModalOrder.orderCode} diperbarui.`);
      setPaymentModalOrder(null);
    } catch {
      showToast('Gagal menyimpan pembayaran.', 'error');
    } finally {
      setSavingPay(false);
    }
  };

  const handleDelete = async (order: LaundryOrder) => {
    if (!isOwner) return;
    try {
      await deleteOrder(order);
      showToast(`Pesanan ${order.orderCode} dihapus.`);
    } catch {
      showToast('Gagal menghapus pesanan.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari kode nota, nama pelanggan, atau no. WhatsApp..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAFC] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#0369A1]"
            />
          </div>
          <button
            type="button"
            onClick={onNewOrder}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Pesanan Baru
          </button>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              statusFilter === 'all'
                ? 'bg-[#0369A1] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semua ({orders.filter((o) => selectedBranchId === 'all' || o.branchId === selectedBranchId).length})
          </button>
          {ORDER_STATUS_LIST.map((st) => {
            const count = orders.filter(
              (o) =>
                (selectedBranchId === 'all' || o.branchId === selectedBranchId) &&
                o.status === st.key
            ).length;
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => setStatusFilter(st.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  statusFilter === st.key
                    ? 'bg-[#0369A1] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {st.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">Tidak ada pesanan yang cocok</p>
            <p className="text-xs text-slate-500">
              Coba ubah filter status/cabang atau buat pesanan baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-[#F8FAFC]">
                  <th className="py-3 px-5">Kode &amp; Tanggal</th>
                  <th className="py-3 px-4">Pelanggan</th>
                  <th className="py-3 px-4">Rincian</th>
                  <th className="py-3 px-4">Cabang</th>
                  <th className="py-3 px-4">Status Pengerjaan</th>
                  <th className="py-3 px-4 text-right">Pembayaran</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrders.map((order) => {
                  const next = getNextStatus(order.status);
                  const locked = order.status === 'diambil' && !isOwner;
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {order.orderCode}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatDateIndo(order.orderDate)}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{order.customerName}</p>
                        <p className="text-xs text-slate-500 tabular-nums">{order.customerPhone}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-slate-800">{order.totalQtyLabel}</p>
                        <p className="text-xs text-slate-500 truncate max-w-[180px]">
                          {order.items.map((i) => i.name).join(', ')}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{order.branchName}</td>
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <select
                            value={order.status}
                            disabled={locked}
                            onChange={(e) =>
                              handleStatusChange(order, e.target.value as OrderStatus)
                            }
                            className="px-2 py-1 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:border-[#0369A1]"
                          >
                            {ORDER_STATUS_LIST.map((st) => (
                              <option key={st.key} value={st.key}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2">
                            <StatusLabel status={order.status} />
                            {order.status === 'selesai' && (
                              <span className="text-[11px] text-slate-500">
                                · {order.waNotified ? 'WA Terkirim' : 'Belum WA'}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <p className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                          {formatRupiah(order.totalAmount)}
                        </p>
                        <div className="flex items-center justify-end gap-1.5 text-xs">
                          <PaymentStatusLabel status={order.paymentStatus} />
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500">
                            {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex items-center justify-end gap-1">
                          {next && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(order, next)}
                              className="px-2 py-1.5 text-[11px] font-medium text-[#0369A1] bg-sky-50 hover:bg-sky-100 rounded-md whitespace-nowrap"
                              title={`Lanjut ke ${ORDER_STATUS_MAP[next].label}`}
                            >
                              → {ORDER_STATUS_MAP[next].shortLabel}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onTriggerWaPrompt(order)}
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                            title="Kirim pesan WhatsApp cucian selesai"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                          {order.paymentStatus !== 'lunas' && (
                            <button
                              type="button"
                              onClick={() => openPaymentModal(order)}
                              className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-md"
                              title="Lunasi / perbarui pembayaran"
                            >
                              <Wallet className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(order)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md"
                            title="Lihat & cetak nota"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleDelete(order)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                              title="Hapus pesanan"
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

      {/* Payment Update Modal */}
      <AnimatePresence>
        {paymentModalOrder && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45"
            onClick={() => setPaymentModalOrder(null)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSavePayment}
              className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Perbarui Pembayaran</h3>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {paymentModalOrder.orderCode} · Total{' '}
                    {formatRupiah(paymentModalOrder.totalAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentModalOrder(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">Jumlah Dibayar (Rp)</label>
                <input
                  type="number"
                  min={0}
                  max={paymentModalOrder.totalAmount}
                  step="500"
                  value={payInput}
                  onChange={(e) => setPayInput(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-[#0369A1]"
                />
                <button
                  type="button"
                  onClick={() => setPayInput(paymentModalOrder.totalAmount)}
                  className="text-xs font-medium text-[#0369A1] hover:underline"
                >
                  Isi Lunas ({formatRupiah(paymentModalOrder.totalAmount)})
                </button>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">Metode Pembayaran</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0369A1]"
                >
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalOrder(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg"
                >
                  {savingPay ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
