import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'A Laundry — Manajemen Pesanan & Multi-Cabang',
  description:
    'Aplikasi manajemen pesanan laundry multi-cabang dengan pelacakan status pakaian real-time, laporan keuangan, nota siap cetak, dan notifikasi WhatsApp.',
  openGraph: {
    title: 'A Laundry — Manajemen Pesanan & Multi-Cabang',
    description:
      'Aplikasi manajemen pesanan laundry multi-cabang dengan pelacakan status pakaian real-time, laporan keuangan, nota siap cetak, dan notifikasi WhatsApp.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'A Laundry — Manajemen Pesanan & Multi-Cabang',
    description:
      'Aplikasi manajemen pesanan laundry multi-cabang dengan pelacakan status pakaian real-time, laporan keuangan, nota siap cetak, dan notifikasi WhatsApp.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plusJakartaSans.variable} ${ibmPlexMono.variable}`}>
      <body className="font-sans bg-[#F8FAFC] text-[#0F172A] antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
