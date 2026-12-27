'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { X, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BRAND_LOGO_PATH,
  DEFAULT_SERVICE_PRESETS,
  formatRupiah,
  ORDER_STATUS_LIST,
  PAYMENT_METHOD_LABELS,
  type LaundryOrder,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type ServiceUnit,
} from '@/lib/types';
import { useDashboardData } from './DashboardDataContext';
import { useToast } from './ToastProvider';

interface EditOrderModalProps {
  order: LaundryOrder | null;
  onClose: () => void;
}

export function EditOrderModal({ order, onClose }: EditOrderModalProps) {
  return (
    <AnimatePresence>
      {order && <EditOrderDialog key={order.id} order={order} onClose={onClose} />}
    </AnimatePresence>
  );
}

function EditOrderDialog({
  order,
  onClose,
}: {
  order: LaundryOrder;
  onClose: () => void;
}) {
  const { servicePrices, updateOrderDetails } = useDashboardData();
  const { showToast } = useToast();

  const [customerName, setCustomerName] = useState(order.customerName);
  const [customerPhone, setCustomerPhone] = useState(order.customerPhone);
  const [customerAddress, setCustomerAddress] = useState(order.customerAddress || '');
  const [createdByName, setCreatedByName] = useState(order.createdByName);
  const [orderDate, setOrderDate] = useState(order.orderDate);
  const [estimatedFinish, setEstimatedFinish] = useState(order.estimatedFinish);
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [items, setItems] = useState<OrderItem[]>(order.items.map((item) => ({ ...item })));
  const [paidAmount, setPaidAmount] = useState(order.paidAmount);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(order.paymentMethod);
  const [notes, setNotes] = useState(order.notes || '');
  const [saving, setSaving] = useState(false);

  const presets = useMemo(() => {
    const active = servicePrices.filter((s) => s.isActive);
    return active.length > 0 ? active : DEFAULT_SERVICE_PRESETS;
  }, [servicePrices]);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Math.round((Number(item.qty) || 0) * (Number(item.price) || 0)),
        0
      ),
    [items]
  );

  const updateItem = (idx: number, patch: Partial<OrderItem>) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        next.subtotal = Math.round((Number(next.qty) || 0) * (Number(next.price) || 0));
        return next;
      })
    );
  };

  const handleAddPreset = (preset: { name: string; unit: ServiceUnit; price: number }) => {
    if (items.length >= 15) {
      showToast('Maksimal 15 item per nota.', 'info');
      return;
    }
    setItems((prev) => [
      ...prev,
      { name: preset.name, unit: preset.unit, qty: 1, price: preset.price, subtotal: preset.price },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customerName.trim().length < 2) {
      showToast('Nama pelanggan minimal 2 huruf.', 'error');
      return;
    }
    if (customerPhone.trim().length < 6) {
      showToast('No. WhatsApp pelanggan tidak valid.', 'error');
      return;
    }
    const cleanedItems = items.map((item) => ({
      name: item.name.trim().slice(0, 100),
      unit: item.unit,
      qty: Number(item.qty) || 0,
      price: Math.max(0, Math.round(Number(item.price) || 0)),
      subtotal: Math.round((Number(item.qty) || 0) * Math.max(0, Math.round(Number(item.price) || 0))),
    }));
    if (cleanedItems.length === 0 || cleanedItems.some((i) => i.name.length < 2 || i.qty <= 0)) {
      showToast('Periksa nama layanan dan jumlah setiap item.', 'error');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(orderDate)) {
      showToast('Format tanggal pesanan tidak valid.', 'error');
      return;
    }

    setSaving(true);
    try {
      await updateOrderDetails(order, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        createdByName: createdByName.trim() || order.createdByName,
        orderDate,
        estimatedFinish: estimatedFinish.trim() || order.estimatedFinish,
        status,
        items: cleanedItems,
        paidAmount: Number(paidAmount) || 0,
        paymentMethod,
        notes: notes.trim(),
      });
      showToast(`Pesanan ${order.orderCode} berhasil diperbarui.`);
      onClose();
    } catch {
      showToast('Gagal menyimpan perubahan pesanan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50 backdrop-blur-[1px] no-print"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
        transition={{ duration: 0.16 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-[#E2E8EA] rounded-xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8EA]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8EA] p-0.5 flex items-center justify-center shrink-0">
              <Image
                src={BRAND_LOGO_PATH}
                alt="Logo A Laundry"
                width={36}
                height={33}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0D1B1E]">Edit Pesanan (Pemilik)</h2>
              <p className="text-xs text-[#5D7277] font-mono tabular-nums">
                {order.orderCode} · {order.branchName}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            aria-label="Tutup edit pesanan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 flex flex-col">
          <div className="p-6 space-y-5 flex-1">
            {/* Pelanggan & Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Nama Pelanggan</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">No. WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Alamat Pelanggan</label>
                <input
                  type="text"
                  maxLength={300}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Karyawan Pencatat</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={createdByName}
                  onChange={(e) => setCreatedByName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Status Pengerjaan</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                >
                  {ORDER_STATUS_LIST.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Tanggal Pesanan</label>
                <input
                  type="date"
                  required
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Estimasi Selesai</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={estimatedFinish}
                  onChange={(e) => setEstimatedFinish(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            </div>

            {/* Quick Presets */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700">Tambah Cepat Layanan</p>
              <div className="flex flex-wrap gap-1.5">
                {presets.slice(0, 7).map((preset, idx) => (
                  <button
                    key={`${preset.name}-${idx}`}
                    type="button"
                    onClick={() => handleAddPreset(preset)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-teal-50 hover:text-[#0F766E] rounded-md transition-colors"
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">Rincian Item Cucian</label>
                <button
                  type="button"
                  onClick={() => {
                    if (items.length >= 15) return;
                    setItems((prev) => [
                      ...prev,
                      { name: '', unit: 'kg', qty: 1, price: 8000, subtotal: 8000 },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Baris
                </button>
              </div>
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg p-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={item.name}
                      onChange={(e) => updateItem(idx, { name: e.target.value })}
                      placeholder="Nama layanan"
                      className="col-span-12 sm:col-span-4 px-2.5 py-1.5 text-sm bg-white border border-[#E2E8EA] rounded-md"
                    />
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={item.qty}
                      onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })}
                      className="col-span-4 sm:col-span-2 px-2 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-md"
                    />
                    <select
                      value={item.unit}
                      onChange={(e) => updateItem(idx, { unit: e.target.value as ServiceUnit })}
                      className="col-span-4 sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-[#E2E8EA] rounded-md"
                    >
                      <option value="kg">kg</option>
                      <option value="pcs">pcs</option>
                      <option value="pasang">pasang</option>
                      <option value="set">set</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={item.price}
                      onChange={(e) => updateItem(idx, { price: Number(e.target.value) })}
                      className="col-span-4 sm:col-span-3 px-2 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-md"
                    />
                    <button
                      type="button"
                      disabled={items.length <= 1}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-12 sm:col-span-1 flex justify-center p-1 text-slate-400 hover:text-red-600 disabled:opacity-30"
                      title="Hapus baris"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EDF2F3]">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Jumlah Dibayar (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalAmount}
                  step="500"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  onClick={() => setPaidAmount(totalAmount)}
                  className="text-xs font-medium text-[#0F766E] hover:underline"
                >
                  Isi Lunas ({formatRupiah(totalAmount)})
                </button>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Metode Pembayaran
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                >
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Catatan</label>
                <input
                  type="text"
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-[#E2E8EA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#5D7277]">Total Nota Baru</p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#0D1B1E]">
                {formatRupiah(totalAmount)}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] rounded-lg disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
              >
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
