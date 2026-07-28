import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { NetworkSyncProvider } from '@/components/providers/NetworkSyncProvider';
import { OfflineBanner } from '@/components/offline/OfflineBanner';
import { APP } from '@/constants/app';

export const metadata: Metadata = {
  title: `${APP.name} — ${APP.tagline}`,
  description: APP.tagline,
  openGraph: {
    title: `${APP.name} — ${APP.tagline}`,
    description: APP.tagline,
  },
  // ── Favicon / app icon coverage ────────────────────────────────────
  icons: {
    // Legacy browsers (IE, older Chrome/Firefox) — multi-size ICO
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      // Modern browsers prefer SVG — scales perfectly at any resolution
      { url: '/favicon.svg', type: 'image/svg+xml' },
      // PNG fallbacks for browsers that don't support SVG favicons
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    // iOS Safari "Add to Home Screen" icon
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    // Android / Chrome "Add to Home Screen" icons (declared in manifest too)
    other: [
      { rel: 'android-chrome-192x192', url: '/android-chrome-192x192.png' },
      { rel: 'android-chrome-512x512', url: '/android-chrome-512x512.png' },
      { rel: 'manifest', url: '/site.webmanifest' },
      { rel: 'msapplication-config', url: '/browserconfig.xml' },
    ],
  },
  // Windows pinned-site tile colour
  other: {
    'msapplication-TileColor': '#0a0a0a',
    'msapplication-TileImage': '/mstile-150x150.png',
  },
};


export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Required for env(safe-area-inset-*) to work on iOS/Capacitor
  viewportFit: 'cover',
  themeColor: '#0a0a0a',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased">
        <NetworkSyncProvider>
          <AuthProvider>
            {children}
            <OfflineBanner />
            <Toaster />
          </AuthProvider>
        </NetworkSyncProvider>
      </body>
    </html>
  );
}
