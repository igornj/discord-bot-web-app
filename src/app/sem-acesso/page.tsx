import type { Metadata } from 'next';
import Link from 'next/link';
import styled from 'styled-components';

import { SignOutButton } from '@/components/SignOutButton';

export const metadata: Metadata = {
  title: 'Sem acesso',
};

const Page = styled.main`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
`;

const Card = styled.section`
  width: 100%;
  max-width: 460px;
  padding: 34px 32px;
  border-radius: 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-border-soft);
  box-shadow: var(--shadow-md);
  text-align: center;
`;

const Mark = styled.div`
  width: 48px;
  height: 48px;
  margin: 0 auto 16px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-warning-bg);
  color: var(--color-warning);
  font-size: 20px;
  font-weight: 700;
`;

const Title = styled.h1`
  font-size: 23px;
  font-weight: 700;
  letter-spacing: -0.02em;
`;

const Text = styled.p`
  margin-top: 10px;
  color: var(--color-text-secondary);
  font-size: 14.5px;
  line-height: 1.6;
`;

const Actions = styled.div`
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 24px;
`;

const LinkButton = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-pill);
  border: 1px solid transparent;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 14px;
  font-weight: 600;

  &:hover {
    background: var(--color-accent-hover);
  }
`;

export default async function SemAcessoPage({
  searchParams,
}: {
  searchParams: Promise<{ motivo?: string }>;
}) {
  const params = await searchParams;
  const discordUnavailable = params.motivo === 'discord';

  return (
    <Page>
      <Card>
        <Mark aria-hidden="true">!</Mark>
        <Title>{discordUnavailable ? 'Não foi possível validar agora' : 'Acesso não liberado'}</Title>
        {discordUnavailable ? (
          <Text>
            O Discord não respondeu para confirmar seus cargos neste momento. Isso não significa
            que você perdeu o acesso: tente novamente em instantes.
          </Text>
        ) : (
          <Text>
            Sua conta do Discord não atende aos requisitos de acesso. É preciso estar no servidor
            e possuir o cargo de membro ou administrador.
          </Text>
        )}
        <Actions>
          <LinkButton href="/">Tentar novamente</LinkButton>
          <SignOutButton />
        </Actions>
      </Card>
    </Page>
  );
}
