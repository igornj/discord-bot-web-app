'use client';

import { useState } from 'react';
import { FaDiscord } from 'react-icons/fa';
import styled from 'styled-components';

import { createBrowserSupabaseClient } from '@/lib/supabase/client';

const Button = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  min-height: 46px;
  padding: 0 22px;
  border: 0;
  border-radius: var(--radius-pill);
  background: #5865f2;
  color: #fff;
  font-size: 15px;
  font-weight: 650;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(88, 101, 242, 0.25);
  transition: background 140ms ease, transform 140ms ease, opacity 140ms ease;

  &:hover:not(:disabled) {
    background: #4752c4;
  }

  &:active:not(:disabled) {
    transform: translateY(1px);
  }

  &:disabled {
    opacity: 0.7;
    cursor: wait;
  }
`;

const ErrorText = styled.p`
  margin-top: 14px;
  color: var(--color-danger-text);
  font-size: 13px;
  text-align: center;
`;

export function LoginForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    setError(null);
    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'discord',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (oauthError) {
        setError('Não foi possível iniciar o login com o Discord. Tente novamente.');
        setLoading(false);
      }
    } catch {
      setError('Não foi possível iniciar o login. Verifique a configuração e tente novamente.');
      setLoading(false);
    }
  }

  return (
    <div>
      <Button type="button" onClick={handleLogin} disabled={loading}>
        <FaDiscord size={20} aria-hidden="true" />
        {loading ? 'Redirecionando…' : 'Entrar com Discord'}
      </Button>
      {error && (
        <ErrorText role="alert" aria-live="polite">
          {error}
        </ErrorText>
      )}
    </div>
  );
}
