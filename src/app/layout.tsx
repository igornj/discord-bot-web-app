import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import 'react-toastify/dist/ReactToastify.css';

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
  themeColor: '#f5f5f7',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <StyledComponentsRegistry>
          <GlobalStyles />
          <ToastProvider>{children}</ToastProvider>
        </StyledComponentsRegistry>
      </body>
    </html>
  );
}
