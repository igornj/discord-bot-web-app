# Upper Moments

Galeria de fotos do servidor Upper Moments: Next.js 16 (App Router) + TypeScript +
styled-components, com Supabase Auth (Discord OAuth), Postgres e Storage.

Substitui o antigo site CRA/Express/S3/Firebase. O bot do Discord continua usando o
bucket `upperbase`; o contrato de integração (incluindo a RPC `get_random_image()`) está
em [`docs/bot-contract.md`](docs/bot-contract.md).

## Visão geral

- **Acesso:** login apenas via Discord OAuth. Elegibilidade e cargos são revalidados no
  servidor a cada ação protegida:
  - **UpperClutch** → `member`: vê a galeria, envia arquivos, exclui as próprias imagens;
  - **Jorge** → `admin`: vê tudo, exclui qualquer imagem (inclusive legado) e acessa
    `/arquivo` (restaurar / excluir permanentemente). Se tiver os dois cargos, vale Jorge.
- **Galeria unificada (`/`):** grade agrupada por data (fuso `America/Sao_Paulo`),
  lightbox acessível por teclado, download individual, ZIP de até 50 selecionadas
  (gerado no navegador), exclusão com confirmação (move para o arquivo).
- **Upload:** arquivos de até **1 MiB (`1.048.576` bytes)** nos formatos JPEG, PNG, WebP,
  GIF e AVIF, validados pela assinatura real + decodificação `sharp` no servidor, com
  miniatura WebP (≤512 px, qualidade 72) em bucket separado. Não há cota horária.
- **Armazenamento:** teto global de **900 MiB (`943.718.400` bytes)** somando os quatro
  buckets, com aviso em 80% e uploads pausados ao atingir. O uso vem do ledger
  `storage_objects` + reservas pendentes.
- **Exclusão:** move o original de `upperbase` para `upperarchive` (privado) e remove a
  miniatura; não libera o espaço do original. **Exclusão permanente** (somente Jorge, em
  `/arquivo`) remove de `upperarchive` e libera o espaço.
- **Acervo legado:** objetos já existentes em `upperbase` são indexados sem mover,
  copiar ou renomear. Itens inválidos ficam no bucket e no ledger como
  `legacy_unindexed`.
- **Limpeza:** imediata em cancelamento/falha, preguiçosa a cada upload e varredura
  diária via `GET /api/cron/cleanup` (Vercel Cron, `0 4 * * *`).

## Requisitos

- Node.js **24.x** (ver `package.json` / `.nvmrc` se aplicável)
- Projeto Supabase (o mesmo do bot, compartilhado)
- Aplicação Discord com OAuth configurado no Supabase
- Vercel (Hobby atende ao uso pessoal/não comercial)

## Configuração local

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Use o arquivo **`.env`** na raiz (ignorado pelo git) como fonte única de
   configuração local. Copie `.env.example` para `.env` e preencha os valores (nunca
   commite `.env`; `.env.local` é opcional e, se existir, tem precedência nos scripts):

   | Variável | Descrição |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave publishable/anon do projeto |
   | `NEXT_PUBLIC_SITE_URL` | URL pública do site (ex.: `http://localhost:3000`) |
   | `SUPABASE_SERVICE_ROLE_KEY` | Service role (apenas servidor/scripts) |
   | `SUPABASE_ORIGINALS_BUCKET` | `upperbase` |
   | `SUPABASE_STAGING_BUCKET` | `upperbase-staging` |
   | `SUPABASE_THUMBNAILS_BUCKET` | `upperbase-thumbnails` |
   | `SUPABASE_ARCHIVE_BUCKET` | `upperarchive` |
   | `DISCORD_BOT_TOKEN` | Token do bot (consulta de membro/cargos) |
   | `DISCORD_GUILD_ID` | ID do servidor |
   | `DISCORD_MEMBER_ROLE_ID` | ID do cargo **UpperClutch** |
   | `DISCORD_ADMIN_ROLE_ID` | ID do cargo **Jorge** |
   | `CRON_SECRET` | Segredo do endpoint de cron (`Authorization: Bearer ...`) |
   | `STORAGE_LIMIT_BYTES` | Opcional; padrão `943718400` (900 MiB) |
   | `STORAGE_WARNING_PERCENT` | Opcional; padrão `80` |
   | `PLANNING_AVERAGE_BYTES` | Opcional; média inicial usada só sem histórico |
   | `UPLOAD_RESERVATION_TTL_SECONDS` | Opcional; padrão `900` (15 min) |
   | `FINALIZING_GRACE_SECONDS` | Opcional; padrão `1800` (30 min) |
   | `ORPHAN_GRACE_SECONDS` | Opcional; padrão `3600` (1 h) |

3. Configure o provedor **Discord** em Supabase → Authentication → Providers:
   - Client ID e Client Secret da aplicação Discord;
   - Redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `https://SEU_DOMINIO/auth/callback`
   - Scopes necessários: `identify` (e `email` se habilitado no provedor).

4. Aplique as migrações SQL no projeto Supabase, nesta ordem:
   - `supabase/migrations/0001_schema.sql` — tabelas `images` e `storage_objects`,
     constraints, índices e RLS (sem policies para `anon`/`authenticated`);
   - `supabase/migrations/0002_functions.sql` — funções transacionais, uso do teto e
     RPC pública `get_random_image()`.

   Use o SQL Editor do Supabase ou a CLI (`supabase db push`) apontando para o projeto.
   As migrações são idempotentes na criação (`create table if not exists`,
   `create or replace function`).

5. Configure os buckets (não recria nem renomeia `upperbase`):

   ```bash
   npm run setup:buckets
   ```

   O script lê `.env` (ou `.env.local`, se existir), ajusta `upperbase` (público, 1 MiB, MIME de imagem),
   cria `upperbase-staging` (privado, 1 MiB), `upperbase-thumbnails` (público, apenas
   WebP) e `upperarchive` (privado, sem limite para acomodar legados). Configure CORS
   dos buckets públicos para o domínio do site se necessário ao download em ZIP.

6. Indexe o acervo atual do `upperbase` (idempotente; podem ser feitas execuções em
   lotes):

   ```bash
   npm run index:upperbase
   # opções: --batch-size=25 --limit=50 --dry-run --report=upperbase-index-report.json
   ```

   O script valida cada objeto, gera miniaturas determinísticas em
   `upperbase-thumbnails`, cria registros `source = 'legacy_upperbase'` com
   `legacy_key` para retomada e registra todos os objetos no ledger (inclusive
   inválidos). Nenhum original é movido, copiado ou renomeado. O relatório JSON é
   ignorado pelo git.

7. Rode o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

   Acesse `http://localhost:3000`.

## Scripts

| Comando | Função |
|---|---|
| `npm run dev` | Servidor Next em desenvolvimento |
| `npm run build` / `npm start` | Build e execução de produção |
| `npm run lint` | ESLint (flat config do Next) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Testes unitários (Vitest + Testing Library) |
| `npm run test:watch` | Vitest em modo watch |
| `npm run test:e2e` | Playwright (requer `E2E_BASE_URL`, veja abaixo) |
| `npm run setup:buckets` | Cria/ajusta os quatro buckets |
| `npm run index:upperbase` | Indexa objetos existentes do `upperbase` |

## Testes

- **Unitários:** `npm test`. Cobrem env, título, validação/magic bytes/`sharp`,
  miniaturas, ZIP, capacidade, cargos, Discord (mock de `fetch`), CSRF, catálogo de
  erros, `Content-Disposition`, validação no cliente e componentes de UI.
- **Integração Supabase (somente leitura):** opt-in explícito, para não tocar em dados
  de produção por acidente:

  ```bash
  RUN_INTEGRATION_TESTS=1 npm test
  ```

  Requer `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e, para os testes com
  `anon`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ou `SUPABASE_ANON_KEY`). Verifica os
  buckets e a RPC/RLS.

- **E2E (Playwright):**

  ```bash
  # Com o app já rodando em http://localhost:3000:
  E2E_BASE_URL=http://localhost:3000 npm run test:e2e
  ```

  No PowerShell, defina as variáveis com `$env:E2E_BASE_URL = "http://localhost:3000"`.
  Para iniciar o servidor automaticamente pelo Playwright use `E2E_START_SERVER=1`.
  Fluxos autenticados exigem um `storageState` real (`E2E_AUTH_STORAGE=caminho.json`);
  sem ele, apenas os fluxos públicos/proteções rodam (e sem `E2E_BASE_URL` tudo é
  marcado como skipped). OAuth, cargos e avatar com Discord real exigem validação
  manual.

## Deploy na Vercel

1. Importe o repositório (branch de produção) e configure as variáveis de ambiente do
   projeto na Vercel com os mesmos nomes do `.env.example` (incluindo
   `NEXT_PUBLIC_*`, `CRON_SECRET` e `NEXT_PUBLIC_SITE_URL=https://SEU_DOMINIO`).
2. O `vercel.json` agenda `GET /api/cron/cleanup` diariamente às `0 4 * * *`
   (horário UTC). A Vercel envia automaticamente o header
   `Authorization: Bearer $CRON_SECRET` quando `CRON_SECRET` está configurado no
   projeto. A rota responde `401` sem o segredo correto e não aceita `POST`.
3. Ajuste as Redirect URLs do Discord no Supabase incluindo
   `https://SEU_DOMINIO/auth/callback`.
4. Após o deploy, valide login com Discord, cargos (UpperClutch/Jorge), avatar, upload,
   exclusão/restauração/purga e o sorteio do bot via `get_random_image()`.

## Segurança e limpeza de segredos antigos

- O código do site não usa mais Firebase, S3 nem Express; as dependências antigas foram
  removidas do `package.json`.
- O arquivo `.env` local antigo e diretórios/arquivos não versionados (`Backups/`,
  `functions/`, `.firebase/`, `aws keys/`, etc.) podem conter credenciais antigas de
  AWS/Firebase. **Revogue/rotacione essas chaves** nos consoles correspondentes e
  remova os arquivos locais quando não forem mais necessários. O histórico do git ainda
  pode conter segredos antigos; avalie limpá-lo (ex.: `git filter-repo`) ou considerar
  as chaves comprometidas.
- Segredos atuais (service role, bot token, `CRON_SECRET`) ficam apenas no `.env`
  local / Vercel; nunca use `NEXT_PUBLIC_*` para eles.
- Mutação com cookie valida `Origin`/`Sec-Fetch-Site` (CSRF → `403`).
- `upperbase-staging` e `upperarchive` são privados; o arquivo só é exibido ao admin via
  URLs assinadas temporárias.

## Estrutura

```text
src/app/                 páginas (/, /login, /sem-acesso, /arquivo, /auth/callback) e Route Handlers (/api/*)
src/components/          Header, Gallery, Lightbox, UploadModal, ArchivePage, Modal, ConfirmDialog, ToastProvider
src/lib/auth/            sessão + elegibilidade Discord
src/lib/discord/         cargos, membro, avatar
src/lib/images/          título, validação, thumbnail, ZIP, validação no cliente
src/lib/uploads/         reserva, URL assinada, finalização idempotente
src/lib/archive/         arquivamento, restauração, purga
src/lib/cleanup/         limpeza preguiçosa e varredura completa/reconciliação
src/lib/storage/         buckets, ledger, uso, capacidade
src/lib/gallery/         consulta paginada da galeria
src/lib/http/            erros, CSRF, Content-Disposition, helpers
src/lib/supabase/        clientes browser/server/service-role/proxy e tipos
supabase/migrations/     schema e funções SQL
scripts/                 setup de buckets e indexador do upperbase
tests/                   unit, integration e e2e
docs/bot-contract.md     contrato do bot (/upper) e RPC get_random_image()
vercel.json              cron diário do cleanup
```
