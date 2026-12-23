import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import styled from 'styled-components';

import { LoginForm } from '@/app/login/LoginForm';
import { getCurrentEligibleUser } from '@/lib/auth/require-user';

export const metadata: Metadata = {
  title: 'Entrar',
};

export const dynamic = 'force-dynamic';

const Page = styled.main`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(circle at 20% 10%, rgba(255, 255, 255, 0.95), transparent 42%),
    radial-gradient(circle at 85% 90%, rgba(214, 219, 232, 0.7), transparent 45%),
    var(--color-bg);
`;

const Card = styled.section`
  width: 100%;
  max-width: 390px;
  padding: 38px 32px 34px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid var(--color-border-soft);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(16px);
  text-align: center;
`;

const Mark = styled.div`
  width: 54px;
  height: 54px;
  margin: 0 auto 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  background: var(--color-accent);
  color: #fff;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.04em;
  box-shadow: var(--shadow-sm);
`;

const Title = styled.h1`
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.03em;
`;

const Subtitle = styled.p`
  margin: 8px 0 26px;
  color: var(--color-text-secondary);
  font-size: 14.5px;
  line-height: 1.55;
`;

const Hint = styled.p`
  margin-top: 20px;
  color: var(--color-text-tertiary);
  font-size: 12.5px;
  line-height: 1.5;
`;

const ERROR_MESSAGES: Record<string, string> = {
  oauth: 'O login com o Discord foi cancelado ou não pôde ser concluído. Tente novamente.',
  callback: 'O login expirou ou não pôde ser concluído. Tente novamente.',
  session: 'Sua sessão não foi criada. Tente entrar novamente.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  // Se já houver sessão elegível, a home resolve o redirecionamento.
  const result = await getCurrentEligibleUser();
  if (result.status === 'ok') {
    redirect('/');
  }

  const params = await searchParams;
  const errorKey = typeof params.error === 'string' ? params.error : null;
  const errorMessage = errorKey ? (ERROR_MESSAGES[errorKey] ?? ERROR_MESSAGES.callback) : null;

  return (
    <Page>
      <Card>
        <Mark aria-hidden="true">UM</Mark>
        <Title>Upper Moments</Title>
        <Subtitle>As fotos do servidor, reunidas em uma galeria só sua.</Subtitle>
        <LoginForm />
        {errorMessage && (
          <p role="alert" style={{ marginTop: 16, color: 'var(--color-danger)', fontSize: 13 }}>
            {errorMessage}
          </p>
        )}
        <Hint>Acesso restrito a membros do servidor com os cargos permitidos.</Hint>
      </Card>
    </Page>
  );
}
