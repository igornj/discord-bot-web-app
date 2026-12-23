'use client';

import type { ReactNode } from 'react';
import { ToastContainer } from 'react-toastify';

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ToastContainer
        position="bottom-right"
        autoClose={4500}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss={false}
        theme="light"
        aria-label="Notificações"
      />
    </>
  );
}
