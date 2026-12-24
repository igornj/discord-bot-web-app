import { expect, test } from '@playwright/test';

const enabled = Boolean(process.env.E2E_BASE_URL);

test.describe('fluxos públicos e proteções', () => {
  test.skip(!enabled, 'Defina E2E_BASE_URL para rodar os testes E2E.');

  test('home protegida sem sessão redireciona para /login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('link', { name: /Discord/i })).toBeVisible();
  });

  test('API de imagens sem sessão responde 401 UNAUTHENTICATED', async ({ request }) => {
    const response = await request.get('/api/images');
    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body.error.code).toBe('UNAUTHENTICATED');
  });

  test('cron sem segredo responde 401', async ({ request }) => {
    const response = await request.get('/api/cron/cleanup');
    expect(response.status()).toBe(401);
  });

  test('mutação cross-origin é bloqueada pela validação de origem', async ({ request }) => {
    const response = await request.post('/api/uploads', {
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      data: {},
    });
    expect([401, 403]).toContain(response.status());
  });
});

test.describe('fluxos autenticados (storageState fornecido por E2E_AUTH_STORAGE)', () => {
  test.skip(
    !enabled || !process.env.E2E_AUTH_STORAGE,
    'Defina E2E_BASE_URL e E2E_AUTH_STORAGE com uma sessão real do Discord.',
  );

  test('galeria carrega com cabeçalho, badge e grade ou estado vazio', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('role-badge')).toBeVisible();
    await expect(
      page.getByTestId('gallery-grid').or(page.getByTestId('gallery-empty')),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('arquivo é acessível apenas para Jorge', async ({ page }) => {
    await page.goto('/arquivo');
    const badge = await page.getByTestId('role-badge').textContent().catch(() => null);
    if (badge === 'Jorge') {
      await expect(page.getByRole('heading', { name: 'Arquivo' })).toBeVisible();
    } else {
      await expect(page.getByRole('heading', { name: /não encontrada|404/i })).toBeVisible();
    }
  });
});
