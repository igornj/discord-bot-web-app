'use client';

import type { ReactNode } from 'react';
import { ToastContainer } from 'react-toastify';
import { createGlobalStyle } from 'styled-components';

import { useTheme } from '@/components/ThemeProvider';

const ToastThemeStyles = createGlobalStyle`
  .Toastify__toast-container {
    --toastify-color-light: var(--color-surface);
    --toastify-color-dark: var(--color-surface);
    --toastify-text-color-light: var(--color-text);
    --toastify-text-color-dark: var(--color-text);
    --toastify-color-progress-light: var(--color-secondary);
    --toastify-color-progress-dark: var(--color-secondary);
  }

  .Toastify__toast {
    border: 1px solid var(--color-border-soft);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-md);
    font-family: var(--font-sans);
  }

  .Toastify__close-button {
    color: var(--color-text-secondary);
  }
`;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { theme } = useTheme();

  return (
    <>
      <ToastThemeStyles />
      {children}
      <ToastContainer
        position="bottom-right"
        autoClose={4500}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss={false}
        theme={theme}
        aria-label="Notificações"
      />
    </>
  );
}
