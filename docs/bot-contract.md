# Contrato de integração com o bot (`/upper`)

Este documento descreve como o discord-bot-uppermoments continua funcionando com o
`upperbase` e como pode evoluir para consumir a RPC `public.get_random_image()`.
Alterações no código do bot ficam fora do escopo deste repositório.

## 1. Compatibilidade atual (sem alterar o bot)

O bot atual lista o bucket `upperbase` no nível raiz (prefixo vazio, sem recursão).
Isso é preservado:

- O bucket continua com o nome `upperbase`, leitura pública e os objetos legados nos
  mesmos caminhos (nenhum original é movido, renomeado ou recopiado pela indexação).
- Novos originais são gravados pela service role na raiz do bucket com nome
  `"<uuid>.<ext>"` (ex.: `3f0c...e9.jpg`), sem prefixo e sem `/`.
- Miniaturas ficam em `upperbase-thumbnails` (fora do bucket lido pelo bot).
- Uploads temporários ficam em `upperbase-staging` (privado) e só chegam ao
  `upperbase` depois de validados.
- Exclusão pelo site move o objeto de `upperbase` para `upperarchive` (privado);
  ele deixa de ser listado pelo bot e pode ser restaurado pelo admin no mesmo
  caminho.
- Objetos considerados inválidos na indexação (`legacy_unindexed`) continuam no
  `upperbase` e no ledger; não são apagados automaticamente.

URL pública do original (inalterada):

```text
{SUPABASE_URL}/storage/v1/object/public/upperbase/{storage_path}
```

## 2. RPC recomendada: `public.get_random_image()`

Criada nas migrações `supabase/migrations/0001_schema.sql` e `0002_functions.sql`.
Retorna uma imagem `available` aleatória, ou nenhuma linha se a galeria estiver
vazia. É a única função executável pela chave pública (`anon`).

### Retorno

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | `uuid` | ID interno da imagem |
| `storage_path` | `text` | Caminho relativo dentro de `upperbase` |
| `mime_type` | `text` | `image/jpeg`, `image/png`, `image/webp`, `image/gif` ou `image/avif` |
| `title` | `text` | Título técnico sanitizado (nome do arquivo) |
| `uploader_name` | `text \| null` | Snapshot do nome no Discord; `null` para acervo legado |
| `source` | `text` | `upload` ou `legacy_upperbase` |

Imagens `pending`, `finalizing`, `archiving`, `archived`, `restoring`, `rejected` e
`deleting` nunca são retornadas.

### Exemplo com `@supabase/supabase-js`

Use a chave pública (`anon` / publishable) no bot, nunca a service role:

```js
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const { data, error } = await supabase.rpc('get_random_image');

if (error) {
  // Ex.: função ausente (migração não aplicada) ou permissão negada.
  console.error('Falha ao sortear imagem:', error.message);
} else if (!data || data.length === 0) {
  // Nenhuma imagem disponível: usar fallback definido pelo bot.
} else {
  const image = data[0];
  const publicUrl = `${process.env.SUPABASE_URL}/storage/v1/object/public/upperbase/${image.storage_path}`;
  const byline =
    image.source === 'legacy_upperbase' || !image.uploader_name
      ? 'Acervo antigo'
      : `Enviado por ${image.uploader_name}`;
  // Usar publicUrl no embed e image.title / byline como texto.
}
```

Equivalente via HTTP:

```http
POST {SUPABASE_URL}/rest/v1/rpc/get_random_image
apikey: {SUPABASE_ANON_KEY}
Authorization: Bearer {SUPABASE_ANON_KEY}
Content-Type: application/json

{}
```

Resposta de sucesso (array com zero ou uma linha):

```json
[
  {
    "id": "00000000-0000-0000-0000-000000000000",
    "storage_path": "foto-antiga.jpg",
    "mime_type": "image/jpeg",
    "title": "foto-antiga.jpg",
    "uploader_name": null,
    "source": "legacy_upperbase"
  }
]
```

### Segurança e erros

- `SECURITY DEFINER` com `SET search_path = ''` e nomes totalmente qualificados.
- `REVOKE ALL` de `PUBLIC`, `anon`, `authenticated` e `service_role` na criação;
  `GRANT EXECUTE` apenas para `anon`.
- A tabela `public.images` tem RLS habilitada sem policies para `anon` e
  `authenticated`; leitura direta da tabela é negada.
- Se a RPC não existir ou as migrações não tiverem sido aplicadas, o PostgREST
  retorna erro (`PGRST202` / `42883`, função inexistente). O bot deve tratar como
  falha de sorteio e usar fallback.
- Não há promessa de unicidade entre sorteios consecutivos.

## 3. Checklist de implantação

1. Aplicar `supabase/migrations/0001_schema.sql` e `0002_functions.sql` no projeto
   Supabase compartilhado.
2. Rodar `npm run setup:buckets` com `NEXT_PUBLIC_SUPABASE_URL` e
   `SUPABASE_SERVICE_ROLE_KEY` no `.env`:
   - `upperbase` existente é apenas ajustado (nunca recriado);
   - cria/ajusta `upperbase-staging` (privado), `upperbase-thumbnails` (público,
     só WebP) e `upperarchive` (privado).
3. Rodar `npm run index:upperbase` (idempotente; aceita `--batch-size=25`,
   `--limit=N`, `--dry-run`, `--report=caminho.json`). O relatório padrão é
   `upperbase-index-report.json` (ignorado pelo git).
4. Validar que `get_random_image()` responde com a chave pública e que a URL
   pública do original abre no Discord.
5. Opcionalmente, migrar o bot para a RPC mantendo o fallback atual por listagem
   do `upperbase`.

### Variáveis de ambiente do bot

| Variável | Uso |
|---|---|
| `SUPABASE_URL` | URL do projeto (`https://xikywmmmzjhhmelimqnk.supabase.co`) |
| `SUPABASE_ANON_KEY` | Chave pública usada para chamar `get_random_image()` |
| `SUPABASE_SERVICE_ROLE_KEY` | Apenas para tarefas administrativas; não usar no sorteio |
| `WEB_APP` | URL pública do site (link existente do `/upper`) |

Nunca commite chaves reais; o site mantém apenas os nomes em `.env.example`.
