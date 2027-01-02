'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { MessageCircle, X, Copy, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BRAND_LOGO_PATH,
  RECEIPT_POWERED_BY,
  buildWaUrl,
  composeReadyWaMessage,
  type AppSetting,
  type Branch,
  type LaundryOrder,
} from '@/lib/types';
import { useToast } from './ToastProvider';

interface WhatsAppPromptModalProps {
  order: LaundryOrder | null;
  branch?: Branch;
  settings: AppSetting | null;
  onMarkSent: (orderId: string) => Promise<void>;
  onClose: () => void;
}

export function WhatsAppPromptModal({
  order,
  branch,
  settings,
  onMarkSent,
  onClose,
}: WhatsAppPromptModalProps) {
  return (
    <AnimatePresence>
      {order && (
        <WhatsAppPromptDialog
          key={order.id}
          order={order}
          branch={branch}
          settings={settings}
          onMarkSent={onMarkSent}
          onClose={onClose}
        />
      )}
    </AnimatePresence>
  );
}

function WhatsAppPromptDialog({
  order,
  branch,
  settings,
  onMarkSent,
  onClose,
}: {
  order: LaundryOrder;
  branch?: Branch;
  settings: AppSetting | null;
  onMarkSent: (orderId: string) => Promise<void>;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [message, setMessage] = useState(() => composeReadyWaMessage(order, branch, settings));
  const [copied, setCopied] = useState(false);

  const finalMessage = message.toLowerCase().includes(RECEIPT_POWERED_BY.toLowerCase())
    ? message
    : `${message.trim()}\n\n${RECEIPT_POWERED_BY}`;

  const waUrl = buildWaUrl(order.customerPhone, finalMessage);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(finalMessage);
      setCopied(true);
      showToast('Pesan WhatsApp disalin.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Gagal menyalin pesan.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
        transition={{ duration: 0.16 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-[#E2E8EA] rounded-xl overflow-hidden"
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-[#E2E8EA]">
          <div className="flex items-start gap-3">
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
              <h2 className="text-base font-semibold text-[#0D1B1E]">
                Kirim Notifikasi Cucian Selesai
              </h2>
              <p className="text-xs text-[#5D7277] mt-0.5">
                {order.customerName} · <span className="tabular-nums">{order.customerPhone}</span> ·{' '}
                <span className="font-mono tabular-nums">{order.orderCode}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-slate-600 leading-relaxed">
            Status pesanan telah diubah ke <span className="font-semibold text-emerald-700">Selesai</span>.
            Periksa atau sesuaikan pesan di bawah ini, lalu klik kirim untuk membuka WhatsApp
            pelanggan dengan teks otomatis terisi.
          </p>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={9}
            className="w-full text-sm bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg p-3 text-[#0D1B1E] leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
          <p className="text-[11px] font-medium text-[#5D7277] select-none">
            Footer permanen (otomatis terpasang):{' '}
            <span className="text-[#0D1B1E] font-semibold">{RECEIPT_POWERED_BY}</span>
          </p>
        </div>

        <div className="px-5 py-4 border-t border-[#E2E8EA] bg-[#F4F7F7] flex flex-wrap items-center gap-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              void onMarkSent(order.id);
              onClose();
            }}
            className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            Kirim Notifikasi WhatsApp
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Disalin' : 'Salin'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:text-[#0D1B1E] rounded-lg transition-colors whitespace-nowrap"
          >
            Nanti
          </button>
        </div>
      </motion.div>
    </div>
  );
}
