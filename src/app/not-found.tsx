import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Página não encontrada',
};

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: '32px 20px',
        textAlign: 'center',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--color-text-tertiary)',
        }}
      >
        404
      </span>
      <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em' }}>
        Página não encontrada
      </h1>
      <p style={{ maxWidth: 420, color: 'var(--color-text-secondary)', fontSize: 14.5 }}>
        O endereço que você tentou abrir não existe ou não está disponível para a sua conta.
      </p>
      <Link
        href="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          minHeight: 40,
          padding: '0 18px',
          marginTop: 8,
          borderRadius: 999,
          background: 'var(--color-accent)',
          color: 'var(--color-accent-contrast)',
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        Voltar para a galeria
      </Link>
    </main>
  );
}
