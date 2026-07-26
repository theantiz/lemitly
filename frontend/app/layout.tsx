import './globals.css';
import type { Metadata } from 'next';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { APP } from '@/constants/app';

export const metadata: Metadata = {
  title: `${APP.name} — ${APP.tagline}`,
  description: APP.tagline,
  openGraph: {
    title: `${APP.name} — ${APP.tagline}`,
    description: APP.tagline,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased">
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
