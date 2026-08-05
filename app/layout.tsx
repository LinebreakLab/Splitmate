import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { inter, fraunces } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: 'SplitMate — split group costs, settle up fast',
  description:
    'Track who paid, who owes, and the shortest set of transfers to settle up. Built for group trips and shared events.',
};

export const viewport = {
  themeColor: '#f6f2ea',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            classNames: {
              toast: 'rounded-xl border border-border bg-card text-foreground shadow-lg',
            },
          }}
        />
      </body>
    </html>
  );
}
