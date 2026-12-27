'use client';

import React, { useMemo } from 'react';
import { ArrowRight, MessageCircle, Pencil, Printer, Trash2 } from 'lucide-react';
import {
  formatRupiah,
  getNextStatus,
  ORDER_STATUS_LIST,
  ORDER_STATUS_MAP,
  type LaundryOrder,
} from '@/lib/types';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { PaymentStatusLabel } from './StatusBadge';
import { useToast } from './ToastProvider';

interface TrackingViewProps {
  onOpenReceipt: (order: LaundryOrder) => void;
  onTriggerWaPrompt: (order: LaundryOrder) => void;
  onRequestEditOrder?: (order: LaundryOrder) => void;
  onRequestDeleteOrder?: (order: LaundryOrder) => void;
}

export function TrackingView({
  onOpenReceipt,
  onTriggerWaPrompt,
  onRequestEditOrder,
  onRequestDeleteOrder,
}: TrackingViewProps) {
  const { isOwner } = useAuth();
  const { orders, selectedBranchId, updateOrderStatus } = useDashboardData();
  const { showToast } = useToast();

  const scopedOrders = useMemo(
    () =>
      selectedBranchId === 'all'
        ? orders
        : orders.filter((o) => o.branchId === selectedBranchId),
    [orders, selectedBranchId]
  );

  const handleAdvance = async (order: LaundryOrder) => {
    const next = getNextStatus(order.status);
    if (!next) return;
    try {
      const updated = await updateOrderStatus(order, next);
      showToast(`${order.orderCode} berpindah ke ${ORDER_STATUS_MAP[next].label}.`);
      if (next === 'selesai') {
        onTriggerWaPrompt(updated);
      }
    } catch {
      showToast('Gagal memindahkan status cucian.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#0D1B1E]">Papan Pelacakan Real-Time</h2>
          <p className="text-xs text-[#5D7277]">
            Perubahan status langsung terlihat di semua perangkat &amp; cabang. Saat status mencapai{' '}
            <span className="font-medium text-emerald-700">Selesai</span>, notifikasi WhatsApp akan
            disiapkan otomatis.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="grid grid-cols-6 gap-4 min-w-[1180px] items-start">
          {ORDER_STATUS_LIST.map((stage) => {
            const stageOrders = scopedOrders.filter((o) => o.status === stage.key);
            return (
              <div
                key={stage.key}
                className="bg-[#EAEFEF]/80 border border-[#E2E8EA] rounded-xl p-3 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="min-w-0">
                    <h3 className={`text-xs font-semibold ${stage.textColor}`}>{stage.label}</h3>
                    <p className="text-[11px] text-[#5D7277] truncate">{stage.description}</p>
                  </div>
                  <span className="text-xs font-mono font-semibold tabular-nums text-slate-600 shrink-0 ml-2">
                    {stageOrders.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {stageOrders.length === 0 ? (
                    <div className="py-8 px-3 text-center text-xs text-slate-400 bg-white/60 rounded-lg border border-dashed border-[#E2E8EA]">
                      Kosong
                    </div>
                  ) : (
                    stageOrders.map((order) => {
                      const next = getNextStatus(order.status);
                      return (
                        <div
                          key={order.id}
                          className="bg-white border border-[#E2E8EA] rounded-lg p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-mono text-[11px] font-semibold text-[#5D7277] tabular-nums">
                                {order.orderCode}
                              </p>
                              <p className="text-sm font-semibold text-[#0D1B1E] truncate">
                                {order.customerName}
                              </p>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(order)}
                                className="p-1 text-slate-400 hover:text-slate-800 rounded"
                                title="Cetak nota"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              {isOwner && onRequestEditOrder && (
                                <button
                                  type="button"
                                  onClick={() => onRequestEditOrder(order)}
                                  className="p-1 text-slate-400 hover:text-[#0D1B1E] rounded"
                                  title="Edit pesanan (khusus pemilik)"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isOwner && onRequestDeleteOrder && (
                                <button
                                  type="button"
                                  onClick={() => onRequestDeleteOrder(order)}
                                  className="p-1 text-slate-400 hover:text-red-600 rounded"
                                  title="Hapus pesanan (khusus pemilik)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="text-xs text-slate-600 space-y-0.5">
                            <p className="truncate">{order.branchName}</p>
                            <p className="tabular-nums">
                              {order.totalQtyLabel} · Est: {order.estimatedFinish}
                            </p>
                            <p className="text-[#5D7277] truncate">Kasir: {order.createdByName}</p>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-[#EDF2F3]">
                            <span className="font-mono text-xs font-semibold tabular-nums text-[#0D1B1E]">
                              {formatRupiah(order.totalAmount)}
                            </span>
                            <PaymentStatusLabel status={order.paymentStatus} />
                          </div>

                          <div className="flex items-center gap-1.5 pt-0.5">
                            {order.status === 'selesai' && (
                              <button
                                type="button"
                                onClick={() => onTriggerWaPrompt(order)}
                                className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                                  order.waNotified
                                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                }`}
                              >
                                <MessageCircle className="w-3 h-3" />
                                {order.waNotified ? 'WA Ulang' : 'Kirim WA'}
                              </button>
                            )}
                            {next && (
                              <button
                                type="button"
                                onClick={() => handleAdvance(order)}
                                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap"
                              >
                                {ORDER_STATUS_MAP[next].shortLabel}
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
