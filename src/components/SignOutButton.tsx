'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'react-toastify';
import styled from 'styled-components';

import { apiFetch, getErrorMessage } from '@/lib/http/client';

const Button = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease, opacity 140ms ease;

  &:hover:not(:disabled) {
    background: var(--color-bg);
  }

  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
`;

export function SignOutButton({
  label = 'Sair da conta',
  redirectTo = '/login',
}: {
  label?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    if (loading) return;
    setLoading(true);
    try {
      await apiFetch('/api/auth/signout', { method: 'POST' });
      router.replace(redirectTo);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setLoading(false);
    }
  }

  return (
    <Button type="button" onClick={handleSignOut} disabled={loading}>
      {loading ? 'Saindo…' : label}
    </Button>
  );
}
