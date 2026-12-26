'use client';

import React from 'react';
import {
  Clock,
  Droplets,
  Wind,
  Sparkles,
  CheckCircle2,
  PackageCheck,
} from 'lucide-react';
import { ORDER_STATUS_MAP, type OrderStatus } from '@/lib/types';

const STATUS_ICONS: Record<OrderStatus, React.ComponentType<{ className?: string }>> = {
  diterima: Clock,
  dicuci: Droplets,
  dikeringkan: Wind,
  disetrika: Sparkles,
  selesai: CheckCircle2,
  diambil: PackageCheck,
};

export function StatusLabel({ status }: { status: OrderStatus }) {
  const info = ORDER_STATUS_MAP[status];
  const Icon = STATUS_ICONS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${info.textColor}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{info.label}</span>
    </span>
  );
}

export function PaymentStatusLabel({ status }: { status: 'belum_bayar' | 'dp' | 'lunas' }) {
  const config = {
    lunas: { label: 'Lunas', cls: 'text-emerald-700' },
    dp: { label: 'DP', cls: 'text-amber-700' },
    belum_bayar: { label: 'Belum Bayar', cls: 'text-red-700' },
  }[status];

  return (
    <span className={`text-xs font-medium whitespace-nowrap ${config.cls}`}>
      {config.label}
    </span>
  );
}
