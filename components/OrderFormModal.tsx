'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { X, Plus, Trash2, UserPlus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BRAND_LOGO_PATH,
  DEFAULT_SERVICE_PRESETS,
  formatRupiah,
  PAYMENT_METHOD_LABELS,
  type LaundryOrder,
  type OrderItem,
  type PaymentMethod,
  type ServiceUnit,
} from '@/lib/types';
import { customerSchema, orderFormSchema } from '@/lib/validation';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { useToast } from './ToastProvider';

interface OrderFormModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (order: LaundryOrder) => void;
}

export function OrderFormModal({ open, onClose, onCreated }: OrderFormModalProps) {
  return (
    <AnimatePresence>
      {open && <OrderFormDialog onClose={onClose} onCreated={onCreated} />}
    </AnimatePresence>
  );
}

function OrderFormDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (order: LaundryOrder) => void;
}) {
  const { isOwner, profile, user } = useAuth();
  const {
    branches,
    customers,
    servicePrices,
    selectedBranchId,
    isBranchLocked,
    branchEmployeeOptions,
    selectedEmployee,
    setSelectedEmployeeKey,
    createCustomer,
    createOrder,
  } = useDashboardData();
  const { showToast } = useToast();

  const recorderName =
    (!isOwner && selectedEmployee?.name) || profile?.displayName || user?.displayName || 'Kasir';

  const presets = useMemo(() => {
    const active = servicePrices.filter((s) => s.isActive);
    if (active.length > 0) return active;
    return DEFAULT_SERVICE_PRESETS.map((p, idx) => ({ id: `preset-${idx}`, ...p }));
  }, [servicePrices]);

  const effectiveBranchId = isBranchLocked ? selectedBranchId : (
    selectedBranchId !== 'all' && branches.some((b) => b.id === selectedBranchId)
      ? selectedBranchId
      : branches[0]?.id || ''
  );
  const scopedCustomers = useMemo(
    () =>
      isBranchLocked
        ? customers.filter((c) => c.branchId === selectedBranchId)
        : customers,
    [customers, isBranchLocked, selectedBranchId]
  );

  const [branchId, setBranchId] = useState(() => effectiveBranchId);
  const [customerId, setCustomerId] = useState(() => scopedCustomers[0]?.id || '');
  const [items, setItems] = useState<OrderItem[]>(() => {
    const first = presets[0] || DEFAULT_SERVICE_PRESETS[0];
    return [
      {
        name: first.name,
        unit: first.unit,
        qty: 3,
        price: first.price,
        subtotal: first.price * 3,
      },
    ];
  });
  const [paymentMode, setPaymentMode] = useState<'lunas' | 'dp' | 'belum_bayar'>('lunas');
  const [dpAmount, setDpAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [estimatedFinish, setEstimatedFinish] = useState('Besok 17:00');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline add customer state
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Math.round((Number(item.qty) || 0) * (Number(item.price) || 0)),
        0
      ),
    [items]
  );

  const computedPaid = useMemo(() => {
    if (paymentMode === 'lunas') return totalAmount;
    if (paymentMode === 'belum_bayar') return 0;
    return Math.min(totalAmount, Math.max(0, Number(dpAmount) || 0));
  }, [paymentMode, totalAmount, dpAmount]);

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

  const handleQuickAddCustomer = async () => {
    const activeBranchId = isBranchLocked ? selectedBranchId : branchId || branches[0]?.id || '';
    const parsed = customerSchema.safeParse({
      name: newCustName,
      phone: newCustPhone,
      address: newCustAddress,
      branchId: activeBranchId,
      notes: '',
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa data pelanggan.', 'error');
      return;
    }
    setSavingCustomer(true);
    try {
      const id = await createCustomer(parsed.data);
      setCustomerId(id);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setShowNewCustomer(false);
      showToast('Pelanggan baru ditambahkan.');
    } catch {
      showToast('Gagal menambahkan pelanggan.', 'error');
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedItems = items.map((item) => ({
      ...item,
      qty: Number(item.qty) || 0,
      price: Number(item.price) || 0,
      subtotal: Math.round((Number(item.qty) || 0) * (Number(item.price) || 0)),
    }));

    const parsed = orderFormSchema.safeParse({
      branchId: isBranchLocked ? selectedBranchId : branchId,
      customerId,
      items: cleanedItems,
      paidAmount: computedPaid,
      paymentMethod,
      estimatedFinish,
      notes,
    });

    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali rincian pesanan.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createOrder(parsed.data);
      showToast(`Pesanan ${created.orderCode} berhasil dibuat.`);
      onCreated(created);
      onClose();
    } catch {
      showToast('Gagal menyimpan pesanan. Pastikan data sudah lengkap.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 10 }}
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
              <h2 className="text-base font-semibold text-[#0D1B1E]">Buat Pesanan Baru</h2>
              <p className="text-xs text-[#5D7277]">
                Pesanan langsung tersinkronisasi real-time ke seluruh cabang.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup form"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {branches.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Tambahkan cabang laundry terlebih dahulu sebelum mencatat pesanan.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
            >
              Mengerti
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 flex flex-col">
            <div className="p-6 space-y-6 flex-1">
              {/* Branch, Recorder & Customer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Cabang</label>
                  <select
                    value={isBranchLocked ? selectedBranchId : branchId}
                    disabled={isBranchLocked}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Karyawan Pencatat
                  </label>
                  {!isOwner && branchEmployeeOptions.length > 1 ? (
                    <select
                      value={selectedEmployee?.key || ''}
                      onChange={(e) => setSelectedEmployeeKey(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-medium bg-teal-50/50 border border-teal-200 rounded-lg text-[#0D1B1E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                    >
                      {branchEmployeeOptions.map((emp) => (
                        <option key={emp.key} value={emp.key}>
                          {emp.name}
                          {emp.roleLabel ? ` · ${emp.roleLabel}` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      readOnly
                      value={recorderName}
                      className="w-full px-3 py-2.5 text-sm font-medium bg-teal-50/50 border border-teal-200 rounded-lg text-[#0D1B1E] focus:outline-none"
                    />
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-700">Pelanggan</label>
                    <button
                      type="button"
                      onClick={() => setShowNewCustomer((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59]"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {showNewCustomer ? 'Batal' : 'Pelanggan Baru'}
                    </button>
                  </div>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    disabled={showNewCustomer}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                  >
                    <option value="">— Pilih pelanggan —</option>
                    {scopedCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.phone}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Inline New Customer */}
              {showNewCustomer && (
                <div className="bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg p-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-800">Tambah Pelanggan Cepat</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      placeholder="Nama lengkap"
                      className="px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                    <input
                      type="tel"
                      value={newCustPhone}
                      onChange={(e) => setNewCustPhone(e.target.value)}
                      placeholder="No. WhatsApp (0812...)"
                      className="px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <input
                    type="text"
                    value={newCustAddress}
                    onChange={(e) => setNewCustAddress(e.target.value)}
                    placeholder="Alamat pelanggan (opsional)"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleQuickAddCustomer}
                      disabled={savingCustomer}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                    >
                      {savingCustomer ? 'Menyimpan...' : 'Simpan & Pilih'}
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Service Presets */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">Tambah Cepat Layanan</p>
                <div className="flex flex-wrap gap-1.5">
                  {presets.slice(0, 7).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleAddPreset(preset)}
                      className="px-2.5 py-1.5 text-xs text-slate-700 bg-[#F4F7F7] hover:bg-teal-50 hover:text-[#0F766E] border border-[#E2E8EA] rounded-md transition-colors whitespace-nowrap"
                    >
                      + {preset.name} ({formatRupiah(preset.price)}/{preset.unit})
                    </button>
                  ))}
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">
                    Rincian Pakaian / Layanan
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.length < 15
                          ? [...prev, { name: '', unit: 'kg', qty: 1, price: 8000, subtotal: 8000 }]
                          : prev
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris
                  </button>
                </div>

                <div className="border border-[#E2E8EA] rounded-lg divide-y divide-[#EDF2F3] overflow-hidden">
                  {items.map((item, idx) => (
                    <div key={idx} className="p-3 grid grid-cols-12 gap-2 items-center bg-white">
                      <div className="col-span-12 sm:col-span-5">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateItem(idx, { name: e.target.value })}
                          placeholder="Jenis pakaian / layanan"
                          className="w-full px-2.5 py-1.5 text-sm border border-[#E2E8EA] rounded-md focus:outline-none focus:border-[#0F766E]"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={item.qty}
                          onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 text-sm text-right font-mono tabular-nums border border-[#E2E8EA] rounded-md focus:outline-none focus:border-[#0F766E]"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <select
                          value={item.unit}
                          onChange={(e) => updateItem(idx, { unit: e.target.value as ServiceUnit })}
                          className="w-full px-2 py-1.5 text-sm border border-[#E2E8EA] rounded-md bg-white focus:outline-none focus:border-[#0F766E]"
                        >
                          <option value="kg">kg</option>
                          <option value="pcs">pcs</option>
                          <option value="pasang">pasang</option>
                          <option value="set">set</option>
                        </select>
                      </div>
                      <div className="col-span-3 sm:col-span-2">
                        <input
                          type="number"
                          step="500"
                          min="0"
                          value={item.price}
                          onChange={(e) => updateItem(idx, { price: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 text-sm text-right font-mono tabular-nums border border-[#E2E8EA] rounded-md focus:outline-none focus:border-[#0F766E]"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={items.length <= 1}
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                          aria-label="Hapus item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment & Schedule */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EDF2F3]">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Status Pembayaran
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: 'lunas', label: 'Lunas' },
                        { id: 'dp', label: 'DP' },
                        { id: 'belum_bayar', label: 'Nanti' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMode(opt.id)}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          paymentMode === opt.id
                            ? 'bg-white text-[#0D1B1E] shadow-sm'
                            : 'text-slate-600 hover:text-[#0D1B1E]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {paymentMode === 'dp' && (
                    <input
                      type="number"
                      min="0"
                      max={totalAmount}
                      step="1000"
                      value={dpAmount}
                      onChange={(e) => setDpAmount(Number(e.target.value))}
                      placeholder="Nominal DP (Rp)"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Metode Pembayaran
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Estimasi Selesai
                  </label>
                  <input
                    type="text"
                    value={estimatedFinish}
                    onChange={(e) => setEstimatedFinish(e.target.value)}
                    placeholder="Contoh: Besok 17:00"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Catatan Khusus (opsional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Pisahkan baju putih, pewangi lembut..."
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>
            </div>

            {/* Sticky Footer Summary */}
            <div className="px-6 py-4 border-t border-[#E2E8EA] bg-[#F4F7F7] flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#5D7277]">Total Tagihan</p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#0D1B1E]">
                  {formatRupiah(totalAmount)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan & Cetak Nota'}
                </button>
              </div>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
