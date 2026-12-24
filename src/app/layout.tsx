import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import 'react-toastify/dist/ReactToastify.css';

import { ThemeProvider } from '@/components/ThemeProvider';
import { ThemeScript } from '@/components/ThemeScript';
import { ToastProvider } from '@/components/ToastProvider';
import { StyledComponentsRegistry } from '@/lib/styled-components/registry';
import { GlobalStyles } from '@/styles/GlobalStyles';

export const metadata: Metadata = {
  title: {
    default: 'Upper Moments',
    template: '%s · Upper Moments',
  },
  description: 'Galeria de fotos do servidor Upper Moments.',
  icons: {
    icon: '/images/favicon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5F5F7' },
    { media: '(prefers-color-scheme: dark)', color: '#0F0F11' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <StyledComponentsRegistry>
          <GlobalStyles />
          <ThemeProvider>
            <ToastProvider>{children}</ToastProvider>
          </ThemeProvider>
        </StyledComponentsRegistry>
      </body>
    </html>
  );
}
