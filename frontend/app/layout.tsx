import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from '@/components/ui/sonner';
import { APP } from '@/constants/app';

const inter = Inter({ subsets: ['latin'] });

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
      <body className={inter.className}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
