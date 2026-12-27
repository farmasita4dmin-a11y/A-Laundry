import type { Metadata, Viewport } from 'next';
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

export const viewport: Viewport = {
  themeColor: '#0F766E',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'A Laundry — more than just clean | Manajemen Pesanan & Multi-Cabang',
  description:
    'Aplikasi manajemen pesanan laundry multi-cabang dengan pelacakan status pakaian real-time, laporan keuangan, nota siap cetak, dan notifikasi WhatsApp.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'A Laundry',
  },
  icons: {
    icon: '/pwa-192x192.png',
    shortcut: '/pwa-192x192.png',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'A Laundry — more than just clean | Manajemen Pesanan & Multi-Cabang',
    description:
      'Aplikasi manajemen pesanan laundry multi-cabang dengan pelacakan status pakaian real-time, laporan keuangan, nota siap cetak, dan notifikasi WhatsApp.',
    type: 'website',
    images: ['/pwa-512x512.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'A Laundry — more than just clean | Manajemen Pesanan & Multi-Cabang',
    description:
      'Aplikasi manajemen pesanan laundry multi-cabang dengan pelacakan status pakaian real-time, laporan keuangan, nota siap cetak, dan notifikasi WhatsApp.',
    images: ['/pwa-512x512.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plusJakartaSans.variable} ${ibmPlexMono.variable}`}>
      <body className="font-sans bg-[#F4F7F7] text-[#0D1B1E] antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
