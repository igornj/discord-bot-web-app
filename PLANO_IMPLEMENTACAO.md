# Plano de Implementação — Upper Moments

> Documento consolidado em 22/12/2026 e revisado após avaliação técnica e ampliação de escopo (cargos, arquivo restaurável e direção visual).

## 1. Resumo executivo

O Upper Moments continuará sendo um site em React para upload de imagens usadas pelo bot do Discord no comando `/upper`, mas passará por uma reestruturação:

- Migrar de Create React App para **Next.js 16 (App Router) com TypeScript**, mantendo `styled-components`.
- Substituir o upload em AWS S3 pelo **Supabase Storage** e adicionar **Supabase Postgres** para metadados, controle de armazenamento e integração com o bot.
- Usar quatro buckets:
  - `upperbase` — originais ativos e os 302 itens atuais; público para leitura e lido pelo bot;
  - `upperbase-staging` — uploads pendentes; privado e temporário;
  - `upperbase-thumbnails` — miniaturas WebP; público para leitura;
  - `upperarchive` — originais de imagens excluídas; privado, para restauração pelo admin.
- Substituir Firebase Auth por **login com Discord via Supabase Auth**.
- Controlar o acesso por dois cargos do servidor:
  - **UpperClutch** — acesso padrão, upload e exclusão apenas das próprias imagens;
  - **Jorge** — cargo administrativo, acesso, upload, exclusão de qualquer imagem, acesso ao arquivo e restauração/exclusão permanente de imagens arquivadas.
- Exibir no topo direito a foto do Discord do usuário logado com o badge do cargo. Quem tem os dois cargos vê apenas **Jorge**; quem tem um vê esse cargo. Cores provisórias: **UpperClutch azul** e **Jorge amarelo**, sujeitas ao plano de design.
- Aceitar uploads de até **1 MiB por arquivo** (exibido como “1 MB”), sem cota horária, apenas nos formatos exibíveis no Discord: JPEG, PNG, WebP, GIF e AVIF.
- Cada imagem terá **título igual ao nome do arquivo enviado** e exibirá **“Enviado por {usuário do Discord}”**; itens antigos aparecem como **“Acervo antigo”**.
- Pausar novos uploads quando um teto interno de **900 MiB** for atingido, sem apagar imagens automaticamente.
- Exclusão pelo site move a imagem para `upperarchive`; o admin pode restaurá-la ou excluí-la permanentemente.
- Transformar a home em uma **galeria unificada minimalista**, próxima ao iCloud Photos, com upload dentro dela, visualização expandida, download individual, download múltiplo em ZIP e exclusão conforme o cargo.
- Aproveitar os **302 itens já existentes no bucket `upperbase`**, indexando-os no Postgres e gerando miniaturas sem mover nem renomear os originais.
- Manter o site hospedado de graça na **Vercel Hobby** (projeto pessoal/não comercial confirmado) e o backend no **Supabase Free**.
- Entregar o contrato de integração para o bot; alterações no código do bot ficam fora deste escopo.

### 1.1 Direção visual

- A interface será **minimalista, neutra e próxima ao iCloud Photos**: bastante espaço em branco, grade limpa, tipografia simples, controles discretos e foco nas imagens.
- A paleta de cores definitiva e os detalhes visuais serão definidos em um **plano de implementação de design separado**.
- Até essa definição, usar cores neutras para o tema e manter apenas as cores provisórias dos badges de cargo (UpperClutch azul, Jorge amarelo).

---

## 2. Diagnóstico do projeto atual

| Área | Situação atual |
|---|---|
| Front-end | Create React App, React 17, JavaScript, `styled-components` 5 e `react-router-dom` 5 |
| Autenticação | Firebase Auth com e-mail e senha, cadastro e recuperação de senha |
| Upload | Express + Multer gravando temporariamente em `uploads/`, depois enviando para AWS S3 |
| Acervo do bot | 302 imagens já estão no bucket Supabase `upperbase`, que o bot utiliza; o site atual envia para outro destino (S3) |
| Galeria | Inacabada; faz chamada à AWS direto no navegador e a rota `/galeria` leva para a página 404 |
| Bot | Código separado, hospedado na Vercel; este repositório contém apenas o site |
| Dependências | Várias não utilizadas (`discord.js`, `mongoose`, `bcrypt`, `jsonwebtoken`, entre outras); Node fixado em 14 |
| Deploy | Express com disco local e Firebase Hosting não se encaixam em Vercel + Supabase |

### 2.1 Ponto de segurança urgente

Existem credenciais da AWS embutidas em:

- `awsUploadObjects.js`
- `src/components/Galeria/awsListObjects.js`

As chaves devem ser **revogadas e rotacionadas imediatamente**, antes de qualquer outra etapa. Apenas remover do código não resolve, porque já estão no histórico do Git. Depois da rotação, limpar código e histórico e remover variáveis antigas.

---

## 3. Decisões tomadas

| Tema | Decisão |
|---|---|
| Framework | Next.js 16 com App Router e TypeScript, mantendo React |
| Visual | Minimalista e neutro, próximo ao iCloud Photos; paleta e detalhes finais em plano de design separado |
| Backend | Route Handlers do próprio Next na Vercel; remover Express |
| Banco e arquivos | Supabase Postgres + Supabase Storage; originais ativos em `upperbase` |
| Buckets | `upperbase` (originais ativos), `upperbase-staging` (temporário/privado), `upperbase-thumbnails` (miniaturas) e `upperarchive` (arquivo privado de excluídas) |
| Compatibilidade do bot | O bot continua lendo `upperbase`; novos arquivos só entram lá validados, e os 302 atuais permanecem nos mesmos caminhos |
| Exclusão | Move o original para `upperarchive` e remove a miniatura; não apaga o original imediatamente |
| Restauração | Apenas cargo Jorge; devolve o original de `upperarchive` para `upperbase` e regenera a miniatura |
| Exclusão permanente | Apenas cargo Jorge, dentro do menu de arquivo; é a ação que libera o espaço do original |
| Cargos e permissões | UpperClutch: acesso/upload/excluir próprias; Jorge: acesso/upload/excluir qualquer imagem/admin do arquivo |
| Badge de cargo | Foto do Discord no topo direito + badge; se tiver os dois, mostrar só Jorge; cores provisórias azul/amarelo |
| Limpeza | Imediata em falha/cancelamento, preguiçosa a cada upload e **Vercel Cron diário via GET** como varredura de segurança |
| Autenticação | Supabase Auth com Discord OAuth; remover Firebase |
| Elegibilidade | Verificar servidor e cargos pelo bot token do Discord, no login e em cada ação protegida |
| Upload | URL assinada temporária do Supabase; navegador envia direto ao staging privado |
| Limite por arquivo | **1 MiB (`1.048.576` bytes)**, exibido como “1 MB”, sem cota horária |
| Formatos | JPEG, PNG, WebP, GIF e AVIF, validados pelo conteúdo real |
| Título e autoria | Título = nome do arquivo; autoria = snapshot do nome do Discord no upload, exibido como “Enviado por …” |
| Sanitização do título | Apenas sanitização técnica para evitar erros de nome de arquivo/ZIP; sem validação de títulos maliciosos |
| Limites anti-imagem-bomba | Adiados por enquanto; manter apenas limite de 1 MiB, validação de conteúdo e decodificação com `sharp` |
| Teto de armazenamento | 900 MiB contando os quatro buckets; aviso em 80%; uploads pausados ao atingir; sem exclusão automática |
| Armazenamento | Ledger `storage_objects` + reservas pendentes; tarefa diária reconcilia o ledger com os buckets |
| Dimensionamento | Planejado pela média real (referência inicial de 0,5 MiB por imagem; acervo atual tem 302 itens quase todos abaixo de 1 MiB) |
| Galeria | Unificada na home, minimalista, com upload, título/autoria, lightbox, download individual/ZIP e exclusão conforme permissão |
| Hospedagem | Vercel Hobby para o site; Supabase Free para banco, auth e storage |
| Uso do projeto | Pessoal/não comercial confirmado; restrição comercial da Vercel Hobby não se aplica atualmente |
| Escopo do bot | Fora deste plano; será entregue o contrato de integração para o `/upper` |
| Acervo atual | 302 itens já em `upperbase`; indexados no Postgres sem cópia/movimentação; itens inválidos permanecem e são contados no ledger |

### 3.1 Limite de upload — decisão confirmada

O requisito inicial dizia “10 MB por hora”. Após esclarecimentos, a regra adotada é:

- **1 MiB por arquivo** (`1.048.576` bytes; exibido como “1 MB” na interface);
- **não há cota horária** por usuário;
- tentativas recusadas não consomem nada;
- o único limite adicional é o teto global de armazenamento.

O limite vale para **novos uploads**. Imagens já existentes no `upperbase` que eventualmente tenham mais de 1 MiB não são removidas nem bloqueadas; continuam disponíveis ao bot e à galeria.

Não serão fixados por enquanto limites numéricos anti-imagem-bomba (dimensões máximas, pixels totais ou quadros de animação). Fica registrado como melhoria futura. A validação básica de formato, tamanho real e decodificação com `sharp` continua obrigatória.

### 3.2 Título e autoria de cada imagem

| Metadado | Regra |
|---|---|
| **Título** | Nome do arquivo como a pessoa o enviou, incluindo a extensão (ex.: `praia-2026.jpg`) |
| **Enviado por** | Nome de exibição do usuário do Discord no momento do upload, exibido como “Enviado por {nome}” |

Regras:

- O título recebe apenas **sanitização técnica** no servidor: normalização Unicode NFC, remoção de caracteres de controle, `trim`, substituição de `/` e `\` por `_`, remoção de pontos/espaços no final, limite de 120 caracteres preservando a extensão quando possível e fallback `imagem` se ficar vazio.
- Não haverá tratamento especial para “títulos maliciosos”, listas de nomes reservados do Windows ou validação de conteúdo ofensivo; o projeto é pessoal e restrito a amigos do Discord.
- O título **não** é usado para montar caminhos no Storage; o caminho continua sendo um UUID gerado pelo servidor.
- Títulos duplicados são permitidos. No ZIP, nomes repetidos recebem sufixo determinístico, com comparação sem diferenciar maiúsculas/minúsculas para evitar colisão ao extrair no Windows.
- No download individual, usar `Content-Disposition` com `filename` sanitizado e `filename*` em UTF-8 (RFC 5987).
- O “Enviado por” é um **snapshot**: mudanças posteriores no nome do Discord não alteram imagens antigas.
- O nome do uploader vem da sessão autenticada e da API do Discord no servidor; o navegador não escolhe nem envia esse nome.
- Textos de título e uploader são renderizados como texto comum (escapados), nunca como HTML.
- Imagens do acervo antigo seguem regras próprias na seção 3.3.

### 3.3 Acervo atual no bucket `upperbase` (302 itens)

O acervo atual tem **302 itens, somente imagens**, quase todos abaixo de 1 MiB, e eles **já estão no bucket `upperbase`**, usado pelo bot. Não há cópia de originais a fazer: o trabalho é de **indexação e complemento**.

- O bucket `upperbase` é a fonte oficial dos originais ativos e deve continuar com o mesmo nome, acessível ao bot.
- Os 302 objetos permanecem exatamente nos caminhos atuais; nada é movido, renomeado ou reenviado. URLs já usadas pelo bot continuam válidas.
- Cada item válido recebe um registro na tabela `images` com `storage_path` igual à chave atual no bucket, `title` igual ao basename, `uploader_name` nulo, `source = 'legacy_upperbase'` e `legacy_key` igual à chave original.
- A interface mostra **“Acervo antigo”** no lugar de “Enviado por …”.
- Todos os objetos encontrados no `upperbase` entram no ledger `storage_objects`, inclusive inválidos/não suportados (`legacy_unindexed`).
- Itens legados inválidos **não são apagados automaticamente**; continuam consumindo a cota, podem continuar visíveis se o bot lista o bucket diretamente e só saem por administração manual. O relatório do indexador registra o motivo.
- Imagens legadas não têm dono pelo site e não podem ser excluídas por membros comuns; o admin (Jorge) pode excluí-las, arquivá-las, restaurá-las ou purgá-las.
- O inventário mede o total real em bytes e a média dos 302 objetos, alimentando a estimativa de capacidade.
- Se o bot lista o bucket diretamente, novos uploads precisam ser gravados no mesmo nível/prefixo que ele percorre (confirmar na fase 0).
- Imagens que estejam apenas no S3 antigo do site e **não** em `upperbase` não fazem parte do acervo do bot; só entram se houver importação extra solicitada.

---

## 4. Escolha de tecnologia

### 4.1 Next.js em vez de Angular ou Vite SPA

| Alternativa | Avaliação |
|---|---|
| **Next.js 16 (recomendado)** | Reaproveita React e componentes estilizados; elimina Express separado; resolve auth, APIs e deploy na Vercel no mesmo projeto |
| Angular | Exigiria reescrever a interface sem benefício para o tamanho do projeto |
| Vite SPA | Continuaria precisando de funções serverless separadas para OAuth, URLs assinadas, validação e exclusão |
| Manter CRA | `react-scripts` está descontinuado; não vale atualizar o CRA |

### 4.2 Vercel Hobby

Restrições relevantes:

1. **Corpo de requisição de funções limitado a 4,5 MB por padrão.** Com o limite de 1 MiB, o arquivo caberia, mas o plano mantém o upload direto do navegador ao Supabase Storage por URL assinada, evitando trafegar o binário pela função e preservando o `upperbase-staging` como área isolada de validação.
2. **Cron da Vercel Hobby roda apenas uma vez por dia**, com atraso possível dentro da hora agendada. Será usado como rede de segurança diária; a urgência fica com a limpeza imediata e a preguiçosa.
3. O Vercel Cron envia uma requisição **`GET`** ao endpoint configurado.

O responsável confirmou que o projeto é **pessoal e não comercial**, então a restrição de uso comercial da Hobby está atendida. Se o projeto se tornar comercial, revisar a hospedagem.

### 4.3 Supabase Free

Limites atuais relevantes:

- 1 GB de armazenamento de arquivos, **compartilhado entre todos os buckets**;
- 5 GB de egress e 5 GB de cached egress;
- 500 MB de banco;
- 50.000 usuários ativos por mês;
- projetos pausados após uma semana sem atividade;
- transformações de imagem **não incluídas** (exclusivas do Pro).

Não há limite documentado de quantidade de buckets no Free; o que limita é o armazenamento total. Quatro buckets consomem metadados desprezíveis. Como `upperarchive` também conta no 1 GB, o teto interno e a exclusão permanente precisam ser controlados.

---

## 5. Arquitetura proposta

```text
Navegador
  └── Next.js na Vercel
        ├── Supabase Auth (login com Discord)
        ├── Supabase Postgres (metadados, ledger, cargos/permissões, RPCs)
        ├── Supabase Storage
        │     ├── upperbase-staging      (temporário, privado)
        │     ├── upperbase              (originais ativos, público)
        │     ├── upperbase-thumbnails   (miniaturas, público)
        │     └── upperarchive           (excluídas, privado)
        └── API do Discord (membro, cargos e avatar via bot token)

Bot /upper
  ├── leitura atual: bucket upperbase
  └── evolução: RPC get_random_image() com anon key
```

### 5.1 Autenticação, cargos e permissões

1. `/login` tem apenas **“Entrar com Discord”**, em layout minimalista.
2. O Supabase Auth cuida do OAuth, sessão e cookies via `@supabase/ssr`.
3. No login e em **toda chamada protegida**, o servidor:
   - identifica o usuário pelo Supabase;
   - obtém o ID do Discord pela identidade vinculada, não por metadado editável;
   - consulta o membro no servidor configurado usando o bot token;
   - resolve os cargos a partir dos IDs configurados e obtém nome de exibição e avatar do Discord.
4. Regras de resolução de cargo:
   - fora do servidor ou sem nenhum dos cargos exigidos: sem acesso;
   - tem **Jorge**: `admin`, mesmo sem UpperClutch;
   - tem apenas **UpperClutch**: `member`;
   - tem os dois: `admin` (para permissões e badge, vale apenas Jorge);
   - os cargos são identificados por **IDs do Discord** em variáveis de ambiente; “UpperClutch” e “Jorge” são apenas nomes de exibição.
5. Quem não atende aos requisitos vai para `/sem-acesso`.
6. Se o Discord estiver indisponível, a operação é negada com “não foi possível validar agora”, sem afirmar que o usuário não tem cargo.
7. Mudanças de cargo ou saída do servidor valem na próxima requisição, inclusive durante um upload em andamento.
8. O bot precisa estar no servidor para consultar membro, cargos e avatar.

Matriz de permissões:

| Cargo | Acesso/login | Upload | Excluir | Menu de arquivo | Restaurar | Excluir permanentemente |
|---|---|---|---|---|---|---|
| Sem cargo / fora do servidor | Não | Não | Não | Não | Não | Não |
| UpperClutch | Sim | Sim | Apenas imagens próprias | Não | Não | Não |
| Jorge | Sim | Sim | Qualquer imagem, inclusive de outros e legado | Sim | Sim | Sim |

Variáveis server-only relacionadas:

- `DISCORD_BOT_TOKEN`
- `DISCORD_GUILD_ID`
- `DISCORD_MEMBER_ROLE_ID` — ID do cargo UpperClutch
- `DISCORD_ADMIN_ROLE_ID` — ID do cargo Jorge

Não será mantido login por e-mail/senha, cadastro nem recuperação de senha.

### 5.2 Perfil no topo direito

- O cabeçalho exibe, no canto superior direito, a **foto do Discord** do usuário logado e o **badge do cargo** ao lado.
- Regra do badge:
  - tem UpperClutch e Jorge → mostrar apenas **Jorge**;
  - tem apenas um dos dois → mostrar esse único cargo.
- Cores provisórias: **UpperClutch azul**, **Jorge amarelo**. A paleta final será definida no plano de design.
- O avatar vem do Discord (via API do bot ou dados da identidade), com fallback para avatar padrão.
- O nome/avatar devem ter texto alternativo e tooltip acessível.
- O link para o menu de arquivo (`/arquivo`) aparece apenas para Jorge.

---

## 6. Upload de imagens

### 6.1 Fluxo

1. A pessoa seleciona um ou mais arquivos na galeria. Cada arquivo precisa ter no máximo **1 MiB** e terá o título igual ao nome do arquivo.
2. O navegador faz checagem inicial de tipo e tamanho; o servidor confere de novo.
3. `POST /api/uploads` recebe os metadados (incluindo o nome original), valida sessão, cargo, formato declarado, título técnico, tamanho e espaço disponível. Em transação, reserva o espaço e cria registro `pending` com `title`, owner e uploader. Devolve uma **URL assinada temporária de upload para `upperbase-staging`**.
4. O navegador envia o arquivo **direto para `upperbase-staging`**. Nada é enviado ao `upperbase` ainda. O nome do uploader não é aceito do navegador.
5. `POST /api/uploads/[id]/complete` é **idempotente**:
   - adquire trava no registro;
   - se já estiver `available`, retorna sucesso com o registro atual;
   - se estiver `finalizing`, informa que o processamento está em andamento, sem duplicar objetos;
   - se estiver `pending`, marca `finalizing`, grava `finalizing_at` e persiste os caminhos UUID planejados (`storage_path` e `thumb_path`);
   - baixa o objeto de `upperbase-staging` e confere tamanho real, assinatura e decodificação com `sharp`;
   - rejeita arquivo falso, corrompido ou fora dos formatos permitidos;
   - gera a miniatura WebP;
   - confere o teto global com o ledger e as reservas;
   - **copia o original validado para `upperbase` usando a cópia server-side do Supabase Storage** (sem baixar e reenviar pela função), em caminho UUID no mesmo nível/prefixo do bot;
   - envia a miniatura para `upperbase-thumbnails`;
   - em transação, converte a reserva em entradas do ledger, marca `available` e grava metadados;
   - remove o objeto temporário do staging.
6. Se algo falhar dentro da função, remover objetos copiados e miniatura, apagar o staging, limpar reserva/ledger e marcar `rejected`.
7. **Quedas/timeout:** se a função cair após entrar em `finalizing` ou após a cópia para `upperbase`, o registro permanece `finalizing`. A reconciliação (limpeza preguiçosa e cron diário), após período de carência, verifica os buckets e remove objetos órfãos não referenciados por um registro `available`, marcando o registro como `rejected` ou removendo-o. A cópia só ocorre após validação, mas existe uma pequena janela em que um original validado pode ficar visível no `upperbase` até a reconciliação; isso é aceito e coberto por teste.
8. Reservas `pending` não concluídas expiram em 15 minutos. Cancelamento é aceito apenas para `pending`; `finalizing` não pode ser cancelado pelo cliente e é tratado pela finalização ou reconciliação.
9. A limpeza preguiçosa roda no início de `POST /api/uploads` e o cron diário faz a varredura completa.

> **Importante:** o navegador nunca envia direto ao `upperbase`. Apenas originais validados são copiados para lá; miniaturas ficam em bucket separado e arquivos temporários ficam no staging.

### 6.2 Regras de validação

- O tipo e o tamanho declarados pelo navegador nunca são confiáveis sozinhos.
- O tipo final é determinado pelo conteúdo real do arquivo, não pela extensão nem pelo `Content-Type`.
- Formatos aceitos: JPEG, PNG, WebP, GIF e AVIF.
- Formatos fora da lista (HEIC, TIFF, BMP, SVG etc.) são recusados com mensagem clara.
- Não há limite fixo de dimensões/pixels/quadros por enquanto; o limite de 1 MiB e a decodificação com `sharp` são as proteções atuais. Sem ZIP, mas ciente de que imagens comprimidas ainda podem expandir; risco aceito por ser projeto pessoal e restrito.
- Para GIF/WebP/AVIF animados, a miniatura usa o primeiro quadro; o original animado é preservado para a visualização expandida e para o Discord.
- `sharp` valida a decodificação e gera miniaturas WebP leves; as rotas que usam `sharp` devem rodar em runtime Node.js.
- O título segue apenas a sanitização técnica da seção 3.2; não há validação de títulos “maliciosos”.
- O nome do uploader é obtido no servidor a partir da identidade do Discord; nunca é aceito valor de autoria vindo do corpo da requisição.

### 6.3 Por que o upload direto foi mantido

- O limite de 1 MiB cabe nos 4,5 MB do corpo da Vercel, mas o envio direto evita trafegar o binário pela função e mantém a validação isolada no staging.
- O arquivo vai do navegador ao bucket privado `upperbase-staging` por URL assinada; a Vercel só recebe JSON pequeno.
- A finalização baixa do staging apenas para validação e miniatura; a cópia para `upperbase` é feita server-side pelo Supabase Storage.
- A URL assinada é gerada pelo servidor somente após validar sessão, cargo, tamanho e espaço, e só permite escrita no staging.
- **A URL assinada é temporária, não de uso único:** a documentação atual do Supabase indica validade padrão de 2 horas e não há promessa de revogação antecipada. A proteção real vem do bucket privado, caminho UUID, limite de 1 MiB, MIME types permitidos, expiração da reserva, validação no `complete` e limpeza do staging.

### 6.4 Teto de armazenamento

- O Supabase Free oferece 1 GB de Storage. O teto interno configurável é **900 MiB**, contando tudo que ocupa os quatro buckets:
  - originais em `upperbase`;
  - miniaturas em `upperbase-thumbnails`;
  - uploads pendentes/finalizando em `upperbase-staging`;
  - originais arquivados em `upperarchive`;
  - objetos legados inválidos/não indexados e órfãos.
- A fonte de verdade é o ledger `storage_objects` (todos os objetos físicos dos quatro buckets) somado às reservas ainda não convertidas. O uso é recalculado no servidor; a interface não é fonte de verdade.
- A conversão de reserva em ledger é atômica para não contar duas vezes o mesmo upload.
- A partir de cerca de 80% do teto, aparece aviso na interface.
- Ao atingir o teto, uploads pausam para todos com aviso claro.
- **Nenhuma imagem válida é apagada automaticamente.**
- O `/upper` continua com imagens existentes.
- Excluir uma imagem **não libera o tamanho do original**, pois ele vai para `upperarchive`; apenas a miniatura é removida. O espaço do original só é liberado com **exclusão permanente pelo admin Jorge**.
- O teto é aplicado em funções SQL transacionais com trava global, evitando corrida entre uploads.
- A reserva usa o **tamanho real do arquivo + folga para a miniatura**, nunca 1 MiB fixo. Ex.: 500 KiB reservam ~600 KiB.
- Reservas vencidas continuam contando até a conversão em ledger ou exclusão física confirmada.
- A miniatura tem no máximo 512 px no maior lado, WebP qualidade ~72, normalmente 20–80 KiB; planejamento de 0,1 MiB por miniatura.
- A restauração gera uma nova miniatura e precisa checar se há espaço para ela; o original arquivado já estava contado.

#### Capacidade estimada

O teto de 900 MiB comporta aproximadamente (sem contar o archive):

| Média do original | Total por imagem (com miniatura de até 0,1 MiB) | Cabem em 900 MiB | Novas imagens além das 302 atuais |
|---:|---:|---:|---:|
| 300 KiB | ~400 KiB | ~2.250 | ~1.948 |
| 500 KiB | ~600 KiB | ~1.500 | ~1.198 |
| 700 KiB | ~800 KiB | ~1.125 | ~823 |
| 1 MiB | ~1,1 MiB | ~818 | ~516 |

- Com 1 MiB por novo arquivo, nenhum upload novo ultrapassa a última linha; a referência inicial é 0,5 MiB.
- O acervo de 302 itens deve ocupar cerca de 150–300 MiB com miniaturas, mas o inventário real define a estimativa.
- Imagens em `upperarchive` continuam ocupando o teto e reduzem a capacidade disponível; a exclusão permanente é a válvula para recuperar espaço.
- A interface mostra uso em MiB e estimativa de imagens restantes pela média real das imagens aceitas; sem histórico, usa 0,5 MiB.
- O limite é de espaço, não de quantidade de arquivos.

### 6.5 Limpeza, reconciliação e cron

A limpeza funciona em três camadas, sem Supabase Cron:

1. **Limpeza imediata:** cancelamento, rejeição ou falha na finalização remove objetos temporários/copiados e limpa o staging; exclusão permanente remove o objeto de `upperarchive`; arquivamento/restauração atualizam os buckets e o ledger na própria requisição.
2. **Limpeza preguiçosa:** todo `POST /api/uploads` executa, antes de reservar espaço, uma limpeza em lote de reservas `pending` expiradas, registros `finalizing` antigos, retentativas de `deleting` e pequenos lotes de reconciliação de órfãos.
3. **Vercel Cron diário:** um agendamento em `vercel.json` (ex.: `0 4 * * *` UTC) chama **`GET /api/cron/cleanup`**. O endpoint exige `Authorization: Bearer $CRON_SECRET`; sem segredo ou com segredo errado retorna 401. Faz uma varredura completa:
   - remove objetos e registros `pending` expirados no staging;
   - remove objetos/registros `rejected`;
   - tenta novamente exclusões `deleting` incompletas;
   - trata `finalizing` com `finalizing_at` mais antigo que o período de carência (padrão 30 min): remove caminhos gerados não referenciados por `available` e marca rejeitado/remove;
   - reconcilia `archiving`/`restoring` antigos verificando em qual bucket o objeto está e completa ou reverte a transição;
   - remove objetos órfãos no staging sem reserva ativa correspondente;
   - remove objetos UUID órfãos em `upperbase` e `upperbase-thumbnails` sem registro ativo correspondente e mais antigos que a carência (padrão 1 hora), **sem tocar em caminhos legados (`legacy_key`)**;
   - **em `upperbase-thumbnails`, remove apenas miniaturas de imagens rejeitadas, arquivadas, em exclusão permanente, em restauração antiga ou órfãs. Nunca esvazia o bucket inteiro nem remove miniaturas de imagens `available`**;
   - reconcilia o ledger `storage_objects` com a listagem real dos quatro buckets (insere desconhecidos, corrige tamanhos, remove ausentes), incluindo legados inválidos;
   - nunca remove originais `available` do `upperbase`, objetos legados inválidos ou originais arquivados válidos sem ação de admin;
   - no staging, mantém uploads `pending` ainda dentro do prazo; o objetivo é não deixar lixo acumulado, não esvaziar uploads ativos.

Regras:

- No Hobby o cron pode atrasar dentro da hora agendada; a limpeza preguiçosa cobre o dia a dia.
- Se a exclusão física falhar, os bytes continuam no ledger até a remoção ser confirmada.
- O endpoint retorna resumo (removidos, falhas, bytes liberados, divergências de ledger) para os logs.
- Não é necessário `pg_cron`, `pg_net` nem Vault do Supabase.
- O cron que o bot já usa para chamar o Supabase é independente; se estiver no mesmo projeto Vercel, os dois convivem no `vercel.json`. O site usa apenas seu endpoint com `CRON_SECRET`.

---

## 7. Galeria unificada e interface

A home `/` vira um único espaço de galeria minimalista, no estilo iCloud Photos, mantendo o login separado.

### 7.1 Estrutura da interface

- **Direção visual:** layout limpo, bastante respiro, grade de imagens em destaque, controles discretos, sem elementos decorativos excessivos. Paleta final e tipografia definidas em plano de design posterior; por enquanto usar neutros.
- **Cabeçalho:** marca, botão “Enviar imagens”, indicador discreto de uso do armazenamento e, no canto superior direito, **foto do Discord + badge do cargo**; para Jorge, link para `/arquivo`.
- **Avatar e badge:** foto redonda pequena; badge com texto do cargo. Se tiver os dois cargos, exibir apenas **Jorge**; se tiver só um, exibir esse. Cores provisórias: UpperClutch azul, Jorge amarelo.
- **Grade:** imagens disponíveis para todos os elegíveis, miniaturas leves, carregamento sob demanda, paginação por cursor e agrupamento por data. Cada card exibe o título (nome do arquivo) e “Enviado por {usuário}”; textos longos truncados com tooltip, visíveis no celular sem hover.
- **Lightbox:** abre o original em diálogo com fundo escurecido, navegação anterior/próxima, teclado, foco preso e fechar com `Esc`. Mostra título, “Enviado por …” (ou “Acervo antigo”), data, formato, dimensões e tamanho.
- **Seleção múltipla:** modo de seleção na grade; barra discreta com quantidade marcada.
- **Download individual:** usa o título como nome sugerido, com `Content-Disposition` seguro.
- **Download múltiplo:** “Baixar selecionadas” gera ZIP no navegador com `client-zip` em streaming, sem passar pela Vercel. Entradas usam o título; nomes duplicados recebem sufixo determinístico (comparação case-insensitive). Lote máximo configurável, sugestão de 50 imagens.
- **Exclusão:** botão aparece para o dono e para Jorge em qualquer imagem (inclusive legado). A confirmação mostra o título e avisa que a imagem sai da galeria e do `/upper`, mas vai para o arquivo e pode ser restaurada pelo admin. Para UpperClutch comum, nunca aparece em imagem de outra pessoa.
- **Upload dentro da galeria:** modal com área de arrastar/soltar, fila, estado por arquivo e erros claros. Cada item mostra título e uploader. Uploads em sequência; ao concluir, imagem entra no topo.
- **Estados:** galeria vazia com chamada para upload, carregando, erro com nova tentativa, aviso de armazenamento perto do limite, estado pausado.
- **Acessibilidade:** foco preso nos modais, `Esc`, rótulos ARIA, navegação por teclado, texto alternativo.
- **Responsividade:** grade adaptada para celular e desktop.
- **Roteamento:** `/galeria` e `/upload` redirecionam para `/`; 404 para rotas desconhecidas.
- **Menu de arquivo (`/arquivo`), apenas para Jorge:** lista paginada de imagens com status `archived`, com prévia via URL assinada, título, uploader, datas de envio e arquivamento, quem arquivou e ações:
  - **Restaurar** — devolve para a galeria e `/upper`;
  - **Excluir permanentemente** — remove do `upperarchive` e libera espaço, com confirmação explícita.
- O menu de arquivo e suas APIs nunca são acessíveis por UpperClutch comum.

### 7.2 Escopo da galeria

Incluído:

- galeria compartilhada entre usuários elegíveis;
- upload;
- título e autoria visíveis;
- avatar + badge de cargo no topo direito;
- visualização expandida;
- download individual e múltiplo em ZIP;
- exclusão conforme permissão (dono ou admin);
- arquivo restaurável e exclusão permanente apenas para admin.

Fora do escopo:

- álbuns;
- favoritos;
- edição de imagem;
- sincronização com nuvem;
- reconhecimento facial ou IA;
- moderação de conteúdo.

### 7.3 Regras de acesso e proteção das requisições

- Apenas usuários autenticados e elegíveis acessam galeria e APIs.
- Qualquer elegível pode ver e baixar imagens `available`.
- Apenas o dono pode excluir imagem própria; Jorge pode excluir qualquer imagem.
- Apenas Jorge acessa `/arquivo`, restaura e exclui permanentemente.
- A API nunca confia no cliente para decidir propriedade ou cargo.
- **CSRF:** rotas de mutação (`POST`, `DELETE`) com autenticação por cookie devem validar `Origin`/`Sec-Fetch-Site` contra o domínio do site, manter cookies com `SameSite=Lax` ou mais restritivo e rejeitar mutações cross-origin. O cron não usa cookie; usa Bearer `CRON_SECRET`.
- Não abrir CORS com credenciais para origens arbitrárias.

---

## 8. Banco de dados

### 8.1 Tabela `images`

Campos principais:

- `id` — UUID;
- `title` — título exibido; nome do arquivo original sanitizado (ex.: `praia-2026.jpg`);
- `owner_auth_id` — usuário do Supabase Auth (nulo para legado? usar nullable para legado);
- `owner_discord_id` — ID do Discord do dono, usado para propriedade; nulo para legado;
- `uploader_name` — snapshot do nome de exibição do Discord no upload; nulo para legado;
- `source` — `upload` (site) ou `legacy_upperbase`;
- `legacy_key` — chave original no `upperbase`, única quando existir;
- `storage_path` — caminho do objeto no bucket conforme o status: em `upperbase` quando ativo, em `upperarchive` quando arquivado; novos uploads usam UUID; legados preservam a chave;
- `thumb_path` — caminho da miniatura em `upperbase-thumbnails` (removido ao arquivar, recriado ao restaurar);
- `staging_path` — caminho temporário em `upperbase-staging`;
- `mime_type`, `size_bytes`, `thumb_size_bytes`, `width`, `height`;
- `status` — `pending`, `finalizing`, `available`, `archiving`, `archived`, `restoring`, `rejected`, `deleting`;
- `reserved_bytes` — espaço reservado enquanto não convertido em ledger;
- `expires_at`, `created_at`, `finalized_at`, `finalizing_at`, `archived_at`, `archived_by_discord_id`.

Regras:

- `title` é obrigatório para imagens do site e legados; não há título digitado manualmente.
- `uploader_name` é gravado a partir da sessão/API do Discord e não é editável pelo cliente.
- A API expõe `title`, `uploaderName`, `isLegacy`, `isOwner`, `canDelete`; para legado, `uploaderName` é nulo e a UI mostra “Acervo antigo”.
- O antigo `original_name` é substituído por `title`.
- `storage_path` dos 302 legados é exatamente a chave atual; indexação não altera objeto nem URL.
- Propriedade é verificada por `owner_discord_id`; admin ignora a checagem de propriedade.
- `archived_by_discord_id` registra quem arquivou; ao restaurar, `archived_at` e `archived_by_discord_id` são limpos.
- Transições válidas:
  - `pending → finalizing → available | rejected`;
  - `available → archiving → archived`;
  - `archived → restoring → available`;
  - `archived → deleting` (exclusão permanente);
  - `pending → rejected`/expirado.

### 8.2 Tabela `storage_objects` — ledger de armazenamento

Campos:

- `id` — UUID;
- `bucket` — `upperbase`, `upperbase-staging`, `upperbase-thumbnails` ou `upperarchive`;
- `object_path` — caminho do objeto no bucket;
- `kind` — `original`, `thumbnail`, `staging`, `archive`, `legacy_unindexed`;
- `size_bytes` — tamanho real do objeto;
- `image_id` — UUID opcional da imagem relacionada;
- `legacy_key` — chave legada quando aplicável;
- `created_at`, `last_seen_at`.

Regras:

- Único por `(bucket, object_path)`.
- O indexador registra todos os objetos dos 302, inclusive inválidos como `legacy_unindexed`; estes contam no teto.
- Cópia, movimentação, exclusão, arquivamento, restauração e geração de miniatura atualizam o ledger na mesma operação lógica.
- A reserva em `images.reserved_bytes` deixa de contar quando a entrada correspondente no ledger é criada; a conversão é atômica para evitar dupla contagem.
- `storage_usage_bytes()` soma `storage_objects.size_bytes` + reservas ainda não convertidas.
- O cron diário confronta o ledger com a listagem real dos quatro buckets e corrige divergências.
- RLS habilitada e sem acesso direto para `anon`/`authenticated`; apenas service role no servidor.

### 8.3 Índices e segurança

- Índices em `images`: `(status, finalized_at, id)` para listagem; `(owner_discord_id)`; `(status, expires_at)` para limpeza; `(status, finalizing_at)`; `(status, archived_at, id)` para o arquivo; `legacy_key` único quando não nulo.
- Índices em `storage_objects`: único `(bucket, object_path)`, índice por `image_id`, por `bucket` e por `kind`.
- RLS habilitada em `images` e `storage_objects`, **sem acesso direto** de `anon` ou `authenticated`.
- O site acessa o banco com service role somente no servidor.
- Módulos com segredos usam `server-only`.
- Funções de reserva/finalização/transição têm execução restrita à service role.

### 8.4 Funções SQL

- **Reserva de upload:** valida teto global com trava, calcula uso pelo ledger + reservas, cria registro `pending` com título, owner, uploader e reserva.
- **Finalização:** idempotente, valida estado `pending`/`finalizing`, converte reserva em ledger, grava caminhos, dimensões, miniatura e marca `available`; se não couber, rejeita.
- **Uso de armazenamento:** função que soma ledger + reservas não convertidas; usada por API, interface, reserva e restauração.
- **`get_random_image()`:** retorna imagem `available` aleatória para o bot, com título e uploader.
- **Endurecimento da RPC `get_random_image()`:**
  - `SECURITY DEFINER SET search_path = ''`;
  - nomes totalmente qualificados (`public.images`);
  - `REVOKE ALL` de `PUBLIC`;
  - `GRANT EXECUTE` somente para `anon`;
  - retorno limitado a `id`, `storage_path`, `mime_type`, `title`, `uploader_name`, `source`;
  - filtra `status = 'available'`;
  - a tabela `images` continua sem leitura direta para `anon`/`authenticated`.
- Motivo do endurecimento: a `anon key` fica no bot/cliente e é pública; a RPC é uma janela estreita e somente-leitura para sortear uma imagem, e não pode virar acesso amplo à tabela.

### 8.5 Buckets

#### `upperbase` — originais ativos (existente, permanente)

- **Não recriar, renomear nem mover os 302 objetos atuais.**
- Bucket oficial do bot; leitura pública.
- Contém acervo atual e novos originais validados/finalizados.
- Novos uploads gravados pela service role em caminho UUID, no mesmo nível/prefixo que o bot percorre.
- Limite de 1 MiB e MIME types permitidos para novos uploads, sem restringir leitura dos existentes.
- Sem escrita para `anon`/`authenticated`.
- Nunca recebe miniaturas nem arquivos pendentes/rejeitados.
- Pode receber temporariamente cópia órfã de finalização interrompida; a reconciliação remove após carência.

#### `upperbase-staging` — uploads temporários (novo, privado)

- Privado, sem leitura pública; temporário.
- Recebe upload direto do navegador via URL assinada temporária (validade padrão 2h no Supabase, não revogável antecipadamente, não tratar como uso único).
- Aceita apenas MIME types permitidos e até 1 MiB (`1.048.576` bytes).
- Objetos são removidos após finalização, cancelamento, rejeição, expiração ou reconciliação.
- O cron não remove uploads ativos dentro do prazo; remove apenas expirados/órfãos.
- Acesso pela service role e pela URL assinada emitida pelo servidor.

#### `upperbase-thumbnails` — miniaturas (novo, permanente)

- Leitura pública para a galeria.
- Somente WebP, gerado pelo servidor com até 512 px no maior lado.
- Sem escrita para `anon`/`authenticated`.
- Separado do `upperbase` para o bot não listar miniaturas como imagens do banco.
- **Nunca é esvaziado pelo cron.** O cleanup remove apenas miniaturas de imagens rejeitadas, arquivadas (miniatura removida no arquivamento), em exclusão permanente, em restauração antiga ou órfãs sem imagem ativa; miniaturas de imagens `available` são preservadas.

#### `upperarchive` — imagens excluídas (novo, privado, permanente)

- Privado, sem leitura pública; não é lido pelo bot.
- Armazena originais de imagens excluídas, mantendo o mesmo `storage_path`/UUID para restauração.
- Sem escrita para `anon`/`authenticated`; apenas service role.
- Miniatura não é mantida aqui; é removida no arquivamento e regenerada na restauração.
- Acesso de visualização apenas pelo menu admin, via URLs assinadas temporárias geradas no servidor.
- Conta integralmente no teto de 900 MiB.
- Só sai por restauração (volta para `upperbase`) ou exclusão permanente pelo admin.

#### Regras gerais

- Escritas em `upperbase`, `upperbase-thumbnails` e `upperarchive` apenas pela service role; no staging, por URL assinada/service role.
- Cópia e movimentação entre buckets usam as operações server-side do Supabase Storage (sem baixar/reenviar pela função).
- CORS configurado para o domínio do site no necessário ao download em ZIP.
- Caminhos de novos arquivos são UUIDs; título nunca vira caminho.
- Caminhos dos 302 legados preservados exatamente.
- **Quantidade de buckets:** quatro buckets; não há limite documentado de quantidade no Free, e o que importa é o total de 1 GB compartilhado.

### 8.6 Privacidade dos arquivos

`upperbase` e `upperbase-thumbnails` são públicos para leitura porque o bot, o Discord e a galeria precisam de URLs. Quem tiver o link direto acessa; isso é compatível com o banco já publicado pelo bot.

`upperbase-staging` e `upperarchive` são privados. Arquivos pendentes e excluídos nunca ficam publicamente acessíveis; o admin vê o archive por URLs assinadas temporárias.

Se no futuro as imagens precisarem ser privadas até para quem tem a URL, será necessário bucket privado com URLs assinadas e mudança no contrato do bot.

---

## 9. Integração com o bot e contrato do `/upper`

### 9.1 Compatibilidade com o bot atual

O bot já utiliza o bucket `upperbase`. Isso é preservado:

- Nome do bucket, caminhos dos 302 objetos atuais e URLs públicas continuam os mesmos.
- O bot pode continuar lendo `upperbase` diretamente, sem alteração obrigatória.
- Novos uploads só aparecem em `upperbase` depois de validados; leitura direta não vê temporários, inválidos ou miniaturas.
- Miniaturas ficam em `upperbase-thumbnails`, fora do bucket lido pelo bot.
- Ao excluir, o objeto é movido para `upperarchive`; se o bot lista `upperbase`, deixa de aparecer; se usa RPC, deixa de ser retornado.
- Ao restaurar, o objeto volta para `upperbase` no mesmo caminho; o bot volta a vê-lo e a RPC pode sorteá-lo novamente.
- Objetos apenas no S3 antigo do site não são movidos para `upperbase` neste escopo.

### 9.2 RPC (evolução recomendada)

Criar `public.get_random_image()`, que retorna:

- `id`
- `storage_path` (caminho relativo a `upperbase`)
- `mime_type`
- `title`
- `uploader_name` (nulo para legado)
- `source` (`upload` ou `legacy_upperbase`)

Regras de segurança:

- retorna apenas `status = 'available'`;
- `SECURITY DEFINER SET search_path = ''`, com nomes qualificados;
- `REVOKE ALL` de `PUBLIC` e `GRANT EXECUTE` somente para `anon`;
- tabela `images` sem leitura direta para `anon`/`authenticated`;
- se não houver imagens, retorna vazio e o bot trata com fallback.

### 9.3 Uso no `/upper` com a RPC

1. Bot chama a RPC com a `anon key`.
2. Monta a URL pública do original usando `storage_path` no bucket `upperbase`.
3. Usa a URL no embed e pode exibir `title` como título.
4. Se `uploader_name` existir, pode exibir “Enviado por {uploader_name}” na descrição/rodapé; para legado, “Acervo antigo”.
5. O link do site continua como está.
6. Imagem arquivada, em exclusão permanente ou rejeitada não é retornada.

A adoção da RPC e a exibição de título/uploader no embed dependem de ajuste no bot, fora deste escopo. O bot atual continua funcionando com `upperbase` enquanto isso. Documentar formato de retorno e exemplo de chamada.

---

## 10. API do site

| Rota | Função |
|---|---|
| `/login` | Página minimalista com botão de login pelo Discord |
| `/auth/callback` | Troca o código OAuth do Supabase pela sessão |
| `/sem-acesso` | Explica que a conta não atende aos requisitos de servidor/cargo |
| `/` | Home protegida com a galeria unificada |
| `/arquivo` | Menu de imagens arquivadas; apenas cargo Jorge |
| `GET /api/me` | Usuário, avatar, cargo (`member`/`admin`), permissões, uso atual e estado do teto |
| `POST /api/auth/signout` | Logout |
| `GET /api/images` | Lista paginada por cursor das imagens `available`, com `title`, `uploaderName`, `isLegacy`, `isOwner`, `canDelete`, miniatura, URL, data e dimensões |
| `POST /api/uploads` | Valida título técnico, formato, tamanho e espaço; reserva e devolve URL assinada temporária para `upperbase-staging` |
| `POST /api/uploads/[id]/complete` | Finalização idempotente: valida, gera miniatura, copia server-side para `upperbase`, atualiza ledger, marca `available` e limpa staging |
| `POST /api/uploads/[id]/cancel` | Cancela apenas upload `pending` e libera reserva/staging |
| `DELETE /api/images/[id]` | Move imagem para `upperarchive` (arquivamento); permitido ao dono ou a Jorge |
| `GET /api/archive` | Lista paginada de imagens `archived` com URLs assinadas de prévia; apenas Jorge |
| `POST /api/archive/[id]/restore` | Restaura imagem de `upperarchive` para `upperbase`, regenera miniatura e marca `available`; apenas Jorge |
| `DELETE /api/archive/[id]` | Exclui permanentemente um item arquivado e libera espaço; apenas Jorge |
| `GET /api/cron/cleanup` | Limpeza/reconciliação protegida por `Authorization: Bearer $CRON_SECRET`; chamada pelo Vercel Cron via GET |

Códigos de erro previstos:

- `UNAUTHENTICATED`
- `NOT_ELIGIBLE`
- `FORBIDDEN`
- `INVALID_FILE_TYPE`
- `FILE_TOO_LARGE`
- `STORAGE_FULL`
- `UPLOAD_EXPIRED`
- `UPLOAD_IN_PROGRESS`
- `INVALID_STATE`
- `NOT_FOUND`
- `PROCESSING_FAILED`
- `RESTORE_FAILED`

Rotas de mutação com cookie validam `Origin`/`Sec-Fetch-Site`; erro de CSRF retorna 403.

---

## 11. Fluxo de exclusão, arquivo e restauração

### 11.1 Exclusão (dono ou admin)

1. O usuário abre a imagem e confirma; a confirmação mostra o título e avisa que a imagem vai para o arquivo e pode ser restaurada pelo admin.
2. O servidor valida sessão, elegibilidade e permissão: dono (`owner_discord_id`) ou cargo Jorge. UpperClutch tentando excluir imagem de outro recebe 403.
3. A imagem é marcada como `archiving`, saindo imediatamente da galeria e do `/upper`.
4. O original é movido server-side de `upperbase` para `upperarchive`, mantendo o mesmo caminho/UUID; a miniatura é removida de `upperbase-thumbnails`.
5. O ledger é atualizado (bucket do original muda para `upperarchive`; entrada da miniatura é removida); o registro vira `archived` com `archived_at` e `archived_by_discord_id`.
6. Em falha, o registro permanece `archiving` e a reconciliação verifica em qual bucket o objeto está, completando ou revertendo. Enquanto isso, a imagem continua oculta e os bytes contam no teto.

### 11.2 Restauração (apenas Jorge)

1. Admin acessa `/arquivo`, vê a prévia via URL assinada temporária e escolhe **Restaurar**.
2. Servidor valida sessão, elegibilidade e cargo Jorge.
3. Registro passa a `restoring`; confere se há espaço para a nova miniatura no teto (o original já está contado no archive).
4. Original é movido server-side de `upperarchive` para `upperbase` no mesmo caminho.
5. Miniatura WebP é gerada e enviada a `upperbase-thumbnails`; ledger é atualizado.
6. Registro volta a `available`, com `archived_at`/`archived_by_discord_id` limpos; imagem reaparece na galeria e pode ser sorteada pelo `/upper`.
7. Em falha, permanece `restoring` e a reconciliação completa ou reverte sem duplicar.

### 11.3 Exclusão permanente (apenas Jorge)

1. Admin confirma a ação no menu de arquivo; o aviso deixa claro que é irreversível e libera espaço.
2. Servidor valida cargo Jorge e marca `deleting`.
3. Objeto é removido de `upperarchive`; ledger é atualizado; registro é removido e o espaço é liberado.
4. Em falha, permanece `deleting` e a limpeza preguiçosa/cron tenta novamente. Os bytes continuam contando até a remoção física confirmada.

### 11.4 Regras gerais

- Excluir (arquivar) não libera o tamanho do original; apenas a exclusão permanente libera.
- Imagens `archived` não aparecem na galeria, no `/api/images` nem no `/upper`.
- O `upperarchive` nunca é público.
- Itens legados podem ser arquivados/restaurados/purgados apenas por Jorge.

---

## 12. Pacotes e versões

Não vale atualizar o CRA no lugar; criar o projeto Next e portar os componentes visuais.

| Hoje | Ação |
|---|---|
| `react-scripts` 4, React 17, JavaScript, Node 14 | Trocar por Next.js 16.5, React 19.3, TypeScript e Node 24 |
| `firebase` 9 | Remover; usar Supabase Auth |
| `aws-sdk`, `express`, `multer`, `cors`, `dotenv`, `bcrypt`, `jsonwebtoken`, `mongoose`, `validator`, `serve`, `npm-run-all`, `nodemon` | Remover do site |
| `discord.js` 12 | Remover do site; pertence ao projeto do bot |
| `axios` 0.21 | Remover; usar `fetch` |
| `react-router-dom` 5, `history`, `prop-types`, `react-loading`, `web-vitals` | Remover ou substituir pelo Next |
| `styled-components` 5.3 | Atualizar para 6.7 e configurar registro de estilos no App Router |
| `react-icons` 4.3 | Atualizar para 5.7 |
| `react-toastify` 7 | Atualizar para 11.2 |
| ESLint 7 + Airbnb + `babel-eslint`, Prettier 2 | Trocar por ESLint 10 flat config do Next e Prettier 3 |
| Testes antigos CRA | Vitest 5 + Testing Library 16 + Playwright 1.66 |

### 12.1 Dependências novas

- `@supabase/supabase-js` — cliente Supabase;
- `@supabase/ssr` — sessão e cookies no Next;
- `zod` — validação de entrada e variáveis de ambiente;
- `sharp` — validação de imagens e geração de miniaturas no servidor;
- `client-zip` — ZIP em streaming no navegador;
- `server-only` — proteção de módulos com segredos.

### 12.2 Observação sobre TypeScript

O npm possui TypeScript 7.1.2, mas `eslint-config-next` 16.5.3 declara suporte até `<6.1.0`. Alvo seguro: **TypeScript 6.0.3**, com versões fixadas no lockfile. Conferir peer dependencies na execução.

---

## 13. Variáveis de ambiente

Valores nunca devem ser commitados. Manter `.env.example` apenas com nomes e descrições.

### 13.1 Públicas

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ou chave pública equivalente)
- `NEXT_PUBLIC_SITE_URL` (quando necessário)

### 13.2 Server-only

- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_ORIGINALS_BUCKET` (padrão: `upperbase`)
- `SUPABASE_STAGING_BUCKET` (padrão: `upperbase-staging`)
- `SUPABASE_THUMBNAILS_BUCKET` (padrão: `upperbase-thumbnails`)
- `SUPABASE_ARCHIVE_BUCKET` (padrão: `upperarchive`)
- `DISCORD_BOT_TOKEN`
- `DISCORD_GUILD_ID`
- `DISCORD_MEMBER_ROLE_ID` (ID do cargo UpperClutch)
- `DISCORD_ADMIN_ROLE_ID` (ID do cargo Jorge)
- `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` (configurados no Supabase Auth conforme necessidade)
- `CRON_SECRET`
- `STORAGE_LIMIT_BYTES` (padrão sugerido: `943718400`, 900 MiB)
- `STORAGE_WARNING_PERCENT` (padrão sugerido: `80`)
- `PLANNING_AVERAGE_BYTES` (padrão sugerido: `524288`, 0,5 MiB; usado só na estimativa inicial)
- `UPLOAD_RESERVATION_TTL_SECONDS` (padrão: `900`, 15 minutos)
- `FINALIZING_GRACE_SECONDS` (padrão: `1800`, 30 minutos)
- `ORPHAN_GRACE_SECONDS` (padrão: `3600`, 1 hora)

Não há variáveis de limites anti-imagem-bomba nesta versão do plano.

---

## 14. Fases de implementação

### Fase 0 — Segurança e preparação

- Revogar e rotacionar as chaves AWS expostas.
- Confirmar projeto Supabase, aplicação Discord, bot token, ID do servidor e IDs dos cargos UpperClutch e Jorge.
- Criar projetos separados de desenvolvimento e produção no Supabase, se possível (Free permite 2 ativos).
- Configurar OAuth do Discord no Supabase, URLs de redirecionamento e domínios permitidos.
- Confirmar acesso ao bucket existente `upperbase` e inventariar os 302 objetos.
- Confirmar como o bot lista `upperbase`: raiz ou prefixo, recursivo ou não, URLs públicas ou `list()`. Novos originais devem seguir o mesmo padrão.
- Confirmar que `upperbase` já é público para leitura e que o bot continuará lendo o mesmo bucket na transição.

### Fase 1 — Base Next.js

- Criar o app com Next, TypeScript, ESLint e Prettier.
- Configurar `styled-components` no App Router e estilos globais neutros/minimalistas.
- Configurar validação de variáveis de ambiente e separação de módulos server-only.
- Remover Express, Firebase, AWS e arquivos obsoletos.
- Montar teste de fumaça do build.

### Fase 2 — Supabase

- Criar migrações das tabelas `images` e `storage_objects`, índices, constraints, RLS e funções de reserva/finalização/uso.
- Criar a RPC `get_random_image()` endurecida (SECURITY DEFINER, search_path vazio, grants restritos).
- Preservar `upperbase`; criar `upperbase-staging` (privado), `upperbase-thumbnails` (público, WebP) e `upperarchive` (privado).
- Configurar limites de 1 MiB e MIME types para novos uploads, políticas e CORS.
- Gerar tipos TypeScript do banco.

### Fase 3 — Autenticação, cargos e perfil

- Tela de login com Discord, callback do Supabase e atualização de sessão no `proxy.ts` do Next 16.
- Serviço de membro/cargos/avatar com bot token e IDs dos cargos.
- Resolver `member`/`admin`; Jorge sem UpperClutch tem acesso; ambos viram admin.
- Página `/sem-acesso`, logout e `GET /api/me` com avatar, cargo, permissões e estado do teto.
- Componente de avatar + badge no topo direito, com regra de exibir apenas Jorge quando ambos e cores provisórias.

### Fase 4 — Pipeline de upload, ledger e limpeza

- Reserva e URL assinada temporária para `upperbase-staging`, com título técnico.
- Upload direto ao staging; nada em `upperbase` antes da validação.
- Captura do nome do uploader e avatar no servidor a partir do Discord.
- Finalização idempotente com `finalizing`, `sharp`, cópia server-side para `upperbase`, miniatura em `upperbase-thumbnails`, ledger e limpeza do staging.
- Cancelamento (apenas `pending`) e reconciliação de falhas/timeout.
- Limpeza imediata, preguiçosa e cron diário `GET /api/cron/cleanup` com `CRON_SECRET`.
- Mapeamento de erros em português.

### Fase 5 — Galeria, upload e arquivo (UI)

- Layout minimalista próximo ao iCloud Photos, com paleta neutra provisória.
- Cabeçalho com avatar + badge e link de arquivo apenas para Jorge.
- Grade paginada com título e “Enviado por”; lightbox com metadados.
- Seleção múltipla e download em ZIP com títulos seguros.
- Modal de upload com fila, título por arquivo, estados e erros.
- Exclusão para dono/admin com confirmação indicando arquivamento.
- Menu `/arquivo` para Jorge: lista, prévia assinada, restaurar e excluir permanentemente.
- Avisos de armazenamento, estado pausado, vazio, carregando e erro; acessibilidade e responsividade.

### Fase 6 — Indexação do acervo no `upperbase` e contrato do bot

- Documentar a RPC (incluindo `title`, `uploader_name` e segurança) e validar o `/upper`.
- Inventariar os 302 objetos: chave, bytes, média, mediana, maior arquivo, formatos, dimensões e possíveis corrompidos.
- Criar indexador executado como script local/único, em lotes e retomável:
  - valida por conteúdo e com `sharp`;
  - preserva chave/URL como `storage_path`;
  - gera miniatura WebP em `upperbase-thumbnails`;
  - cria registro `available` com `source = 'legacy_upperbase'`, `title` pelo basename, `uploader_name` nulo e `legacy_key`;
  - registra **todos** os objetos no ledger, inclusive inválidos como `legacy_unindexed`;
  - não apaga itens inválidos;
  - gera relatório de ignorados e motivos.
- Conferir contagem, bytes, amostras na galeria e no `/upper`; validar que nenhuma miniatura/temporário foi gravado em `upperbase`.

### Fase 7 — Testes, deploy e desligamento do legado

- Testes unitários, integração, indexador e E2E.
- Configurar Vercel e Supabase de produção; validar envs, OAuth e `vercel.json` com cron GET.
- Testar manualmente OAuth Discord, cargos e avatares em ambiente de teste.
- Desativar Firebase e S3 antigo do site após validação; `upperbase` permanece.
- Limpar segredos e histórico do Git, se necessário.

---

## 15. Testes e critérios de aceite

### 15.1 Testes automatizados

- **Unitários:**
  - validação de formato/tamanho, detecção por conteúdo;
  - sanitização técnica do título (trim, controle, separadores, limite, fallback) sem cenários de “título malicioso”;
  - geração de nomes no ZIP, duplicados e comparação case-insensitive;
  - cálculo de capacidade pela média real;
  - resolução de cargos: ambos → admin, Jorge → admin, UpperClutch → member, nenhum → sem acesso;
  - regra do badge: ambos → só Jorge, único → ele mesmo;
  - componentes de avatar/badge e cores provisórias.
- **Integração com Supabase local:**
  - funções de reserva/finalização e concorrência no teto;
  - idempotência de `complete`; falha entre cópia e atualização do banco; `finalizing` antigo e reconciliação;
  - cópia server-side para `upperbase`; isolamento dos quatro buckets;
  - ledger: legado inválido conta, órfão conta, conversão de reserva sem dupla contagem, reconciliação de divergências;
  - `upperbase-thumbnails`: cleanup remove só órfãs/rejeitadas/arquivadas e preserva miniaturas válidas;
  - `upperbase-staging`: cleanup remove expirados/órfãos e preserva upload ativo;
  - exclusão: dono ou admin; UpperClutch não exclui de outro (403); Jorge exclui qualquer imagem e legado;
  - arquivamento move para `upperarchive`, remove miniatura, atualiza ledger;
  - restauração apenas admin, checa espaço da miniatura, move de volta, regenera miniatura;
  - exclusão permanente apenas admin, remove objeto e libera bytes;
  - RPC: `anon` executa e recebe só campos permitidos; `anon`/`authenticated` não leem tabelas;
  - CSRF: mutação cross-origin rejeitada;
  - cron: GET com Bearer válido funciona; ausente/errado retorna 401;
  - URL assinada temporária: finalização após expiração da reserva é recusada.
- **Indexação:** script em lotes, retomável, idempotente por `legacy_key`; inválidos intactos e no ledger; nenhuma cópia de originais; URLs inalteradas; reexecução sem duplicar.
- **E2E:** login, acesso negado, avatar/badge, upload com título e “Enviado por”, galeria, lightbox, ZIP, exclusão própria, admin excluindo qualquer imagem, menu de arquivo restaurando e purgando, estado cheio e itens legados.
- Discord e Supabase Auth podem ser simulados nos testes automatizados; fluxo real de OAuth/cargos/avatar validado manualmente.

### 15.2 Critérios de aceite

- Login só funciona pelo Discord; membro sem cargo ou fora do servidor não entra nem usa APIs.
- UpperClutch acessa, faz upload e exclui apenas imagens próprias; tentar excluir de outro retorna 403.
- Jorge acessa mesmo sem UpperClutch; exclui qualquer imagem, inclusive de outros e itens legados; acessa `/arquivo`, restaura e exclui permanentemente.
- Topo direito mostra foto do Discord e badge do cargo: ambos os cargos → só Jorge; um cargo → ele mesmo; cores provisórias azul/amarelo.
- Arquivo de até 1 MiB é aceito; acima disso é recusado no cliente e no servidor (“1 MB”).
- Renomear arquivo qualquer para `.jpg` não passa na validação por conteúdo.
- JPEG, PNG, WebP, GIF e AVIF válidos aparecem na galeria e no `/upper`.
- Títulos recebem só sanitização técnica; acentos, emojis e espaços comuns são preservados; nomes longos são limitados; fallback `imagem`; nada de validação de “título malicioso”.
- Títulos iguais são permitidos; ZIP diferencia nomes com sufixo e caracteres não quebram o download.
- Upload de 1 MiB passa pelo `upperbase-staging` sem usar o corpo da função Vercel.
- Upload pendente/rejeitado não aparece em `upperbase`; eventual cópia órfã de finalização interrompida é removida pela reconciliação.
- `complete` repetido não duplica objeto nem registro.
- Uploads/exclusões continuam compatíveis com o bot em `upperbase`.
- Toda imagem nova do site exibe título = nome do arquivo e “Enviado por {nome}”; alteração posterior de nome no Discord não muda o snapshot.
- Imagem própria aparece no topo da galeria e pode ser sorteada pelo `/upper`; imagem arquivada sai da galeria e do `/upper`.
- Excluir move para `upperarchive` (privado), remove miniatura, não libera o original; Jorge restaura e a imagem volta à galeria/`/upper`.
- Excluir permanentemente pelo admin remove do `upperarchive`, atualiza ledger e libera os bytes.
- Os 302 itens atuais são indexados sem mover/renomear/copiar; inválidos continuam intactos e contados no ledger; legados mostram “Acervo antigo” e não têm dono comum.
- Os quatro buckets permanecem separados e com permissões corretas; `upperarchive` e staging não são públicos.
- `upperbase-thumbnails` nunca é esvaziado pelo cron; miniaturas válidas permanecem e só órfãs/rejeitadas/arquivadas são removidas.
- Cron responde somente a `GET` com Bearer `CRON_SECRET`; sem segredo retorna 401.
- Mutações cross-origin com cookie são rejeitadas.
- RPC `get_random_image()` é executável por `anon`, retorna apenas campos permitidos e a tabela não é legível diretamente.
- URL assinada é tratada como temporária (não uso único), com validade padrão de 2h; reserva expirada não finaliza.
- Uso do armazenamento considera os quatro buckets, legados inválidos, miniaturas e órfãos; ledger reconcilia com os buckets; estimativa usa média real.
- No teto de 900 MiB os uploads pausam sem apagar nada; só exclusão permanente de item arquivado libera o tamanho do original.
- Nenhum segredo aparece no bundle do cliente, repositório ou logs.
- Firebase, AWS e Express não são mais necessários para o site.

---

## 16. Riscos e pontos de atenção

- **Custo grátis e egress:** além do 1 GB de Storage, o Free inclui ~5 GB de egress e 5 GB cached. Com originais de até 1 MiB, 5 GB cobrem ~5 mil visualizações de 1 MiB ou ~10 mil de 0,5 MiB; miniaturas de ~50 KiB permitem mais de 100 mil visualizações na grade. Cache ajuda como margem. Se crescer, migrar para Pro ou mover arquivos para storage externo mantendo metadados.
- **Vercel Hobby:** projeto confirmado pessoal/não comercial; restrição comercial atendida. Revisar apenas se virar comercial.
- **Supabase Free:** pausa após uma semana sem atividade; bot e site tendem a manter ativo. Limite de armazenamento é compartilhado entre os quatro buckets.
- **`upperarchive` consome o teto:** excluir não libera o original; sem exclusão permanente pelo admin, o arquivo acumula e pode pausar uploads. O menu admin deve mostrar claramente espaço do archive e botão de purga.
- **Buckets privados:** `upperbase-staging` e `upperarchive` não são públicos; archive só é visto por URLs assinadas geradas no servidor para Jorge.
- **Buckets públicos:** `upperbase` e `upperbase-thumbnails` expõem quem tiver a URL. Isso é aceito para o acervo já publicado; se no futuro precisar privar, muda o contrato do bot.
- **Acervo atual:** 302 itens já em `upperbase`; sem cópia/movimentação/renomeação. Inventário real mede bytes/média. Indexação não pode alterar chaves, URLs ou permissões do bot.
- **Itens legados inválidos:** não são apagados; continuam consumindo cota e podem aparecer se o bot lista o bucket. O relatório deve listá-los para decisão manual.
- **Compatibilidade com o bot:** bot lê `upperbase`; novos originais só depois de validados, no prefixo correto, sem miniaturas/temporários. Confirmar o modo de listagem antes de definir o caminho.
- **Títulos:** só sanitização técnica; não há moderação nem validação de conteúdo ofensivo. Risco aceito por ser site pessoal restrito.
- **Imagens-bomba:** limites numéricos adiados; não aceitar ZIP reduz vetor de arquivo compactado arbitrário, mas PNG/GIF/WebP comprimidos ainda podem expandir muito. Risco aceito por enquanto; monitorar erros/timeout do `sharp` e revisar se o acesso mudar.
- **URL assinada temporária:** válida por padrão até 2h e sem revogação antecipada; se vazar, pode ser usada no prazo. Proteção vem de bucket privado, UUID, MIME/tamanho, expiração da reserva, validação e limpeza.
- **Quedas na finalização/arquivamento/restauração:** Storage e banco não são atômicos; estados intermediários (`finalizing`, `archiving`, `restoring`, `deleting`) + reconciliação cobrem. Testar falha em cada etapa.
- **Ledger e teto:** se o ledger divergir dos buckets, o teto fica incorreto; o cron diário reconcilia e o cálculo inclui reservas não convertidas.
- **Cron e limpeza:** `GET /api/cron/cleanup` com `CRON_SECRET`; Hobby pode atrasar dentro da hora. Cron do bot é independente; se estiver no mesmo projeto Vercel, convivem no `vercel.json`. Não usar Supabase Cron.
- **Miniaturas:** cron nunca esvazia `upperbase-thumbnails`; remover só órfãs/rejeitadas/arquivadas.
- **Discord indisponível:** negar com mensagem de indisponibilidade, sem cair para permissão aberta. Sem cache permissivo que ignore mudança de cargo.
- **Exclusão permanente:** irreversível; confirmação forte e apenas Jorge.
- **Miniaturas e CPU:** `sharp` consome CPU da função; volume baixo deve caber no Hobby, mas monitorar. Rotas com `sharp` em runtime Node.js.
- **Design:** paleta e detalhes finais ficam para plano de design separado; até lá, neutro/minimalista e cores provisórias dos badges.

---

## 17. Decomposição em tarefas executáveis

**Goal:** entregar o novo Upper Moments em Next.js com login Discord, galeria minimalista, upload de até 1 MiB, cargos UpperClutch/Jorge, arquivo restaurável e operação no Free.

**Architecture:** Next.js na Vercel; Supabase Auth/Postgres/Storage com quatro buckets; ledger de armazenamento; RPC endurecida para o bot; finalização idempotente com reconciliação.

**Tech Stack:** Next.js 16.5, React 19.3, TypeScript 6.0.3, Node 24, styled-components 6.7, Supabase, sharp, client-zip, Vitest, Testing Library, Playwright.

**Spec:** este documento, seções 1–16.

**Global Constraints:**

- 1 MiB (`1.048.576` bytes) por arquivo; 900 MiB de teto somando os quatro buckets.
- Buckets: `upperbase` (existente/preservado), `upperbase-staging`, `upperbase-thumbnails`, `upperarchive`.
- Cargos por ID: UpperClutch (`DISCORD_MEMBER_ROLE_ID`) e Jorge (`DISCORD_ADMIN_ROLE_ID`).
- `GET /api/cron/cleanup` com `Authorization: Bearer $CRON_SECRET`.
- Sem validação de título malicioso; apenas sanitização técnica.
- Sem limites numéricos anti-imagem-bomba nesta versão.
- Direção visual minimalista/neutra; paleta final fora deste plano.

**Review Focus:**

1. Queda/timeout no meio da finalização deixa objeto em `upperbase` sem registro `available` → reconciliação remove e retry é idempotente.
2. Uso do teto divergente dos buckets (legado inválido, archive, miniaturas, órfãos) → ledger + reconciliação diária.
3. Exclusão/restauração parcial ou permissão incorreta → estados `archiving`/`restoring`/`deleting`, API revalida cargo e testes de 403.
4. `upperbase-thumbnails` esvaziado indevidamente → cleanup só remove órfãs/rejeitadas/arquivadas e preserva válidas.
5. Título com separadores/duplicados quebrando ZIP/download → sanitização técnica, sufixo case-insensitive e `Content-Disposition` seguro.

**Ciclo por tarefa:** escrever o teste e vê-lo falhar → implementar o mínimo → rodar o teste e ver passar → rodar a suíte relacionada → commit.

### Estrutura-alvo de arquivos

```text
src/app/layout.tsx
src/app/page.tsx
src/app/login/page.tsx
src/app/auth/callback/route.ts
src/app/sem-acesso/page.tsx
src/app/arquivo/page.tsx
src/app/api/me/route.ts
src/app/api/auth/signout/route.ts
src/app/api/images/route.ts
src/app/api/images/[id]/route.ts
src/app/api/uploads/route.ts
src/app/api/uploads/[id]/complete/route.ts
src/app/api/uploads/[id]/cancel/route.ts
src/app/api/archive/route.ts
src/app/api/archive/[id]/route.ts
src/app/api/archive/[id]/restore/route.ts
src/app/api/cron/cleanup/route.ts
src/proxy.ts
src/lib/env.ts
src/lib/supabase/server.ts
src/lib/supabase/client.ts
src/lib/supabase/proxy.ts
src/lib/supabase/database.types.ts
src/lib/discord/member.ts
src/lib/discord/roles.ts
src/lib/auth/require-user.ts
src/lib/http/errors.ts
src/lib/http/csrf.ts
src/lib/images/title.ts
src/lib/images/validation.ts
src/lib/images/thumbnail.ts
src/lib/images/zip.ts
src/lib/storage/buckets.ts
src/lib/storage/ledger.ts
src/lib/storage/usage.ts
src/lib/uploads/service.ts
src/lib/archive/service.ts
src/lib/cleanup/service.ts
src/lib/gallery/queries.ts
src/lib/styled-components/registry.tsx
src/components/Header/*
src/components/Gallery/*
src/components/Lightbox/*
src/components/UploadModal/*
src/components/ArchivePage/*
supabase/migrations/0001_schema.sql
supabase/migrations/0002_functions.sql
scripts/index-upperbase.ts
vercel.json
tests/unit/*
tests/integration/*
tests/e2e/*
```

### T1 — Fundação Next.js, estilos e ambiente

- **Files:** `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/styled-components/registry.tsx`, `src/lib/env.ts`, `vitest.config.ts`.
- **Interfaces:** `serverEnv` e `publicEnv` validados com zod; `StyledComponentsRegistry`; tokens neutros mínimos em `src/styles/GlobalStyles.ts`.
- **Testes:** env válido/inválido falha cedo; build de fumaça; render do layout.
- **Conclusão:** app Next sobe, `styled-components` funciona no App Router, envs antigas removidas.

### T2 — Supabase Auth, sessão e rotas de login

- **Files:** `src/lib/supabase/server.ts`, `client.ts`, `proxy.ts`, `src/proxy.ts`, `src/app/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/sem-acesso/page.tsx`, `src/app/api/auth/signout/route.ts`.
- **Interfaces:** `createServerSupabaseClient()`, `createBrowserSupabaseClient()`, `updateSession(request)`, `GET` do callback, `POST /api/auth/signout`.
- **Testes:** callback troca código e cria cookie; rota protegida sem sessão redireciona; logout limpa sessão; sem login por e-mail.

### T3 — Discord, cargos, avatar e `/api/me`

- **Files:** `src/lib/discord/member.ts`, `roles.ts`, `src/lib/auth/require-user.ts`, `src/app/api/me/route.ts`.
- **Interfaces:**
  - `getDiscordMember(discordId): Promise<{ displayName; avatarUrl; roles: string[] }>`;
  - `resolveAccess(member): { role: 'member' | 'admin'; badge: 'UpperClutch' | 'Jorge'; canDeleteAny: boolean; canAccessArchive: boolean } | null`;
  - `requireEligibleUser()` revalida sessão + Discord em toda requisição protegida.
- **Regras:** Jorge sem UpperClutch → admin; ambos → admin/badge Jorge; só UpperClutch → member; nenhum/fora → null.
- **Testes:** matriz completa de cargos; avatar/fallback; Discord indisponível nega com erro adequado; `/api/me` retorna permissões.

### T4 — Migrações de schema, índices e RLS

- **Files:** `supabase/migrations/0001_schema.sql`, `src/lib/supabase/database.types.ts`.
- **Interfaces:** tabelas `images` e `storage_objects` com campos/constraints/índices/status da seção 8; RLS habilitada sem policies para `anon`/`authenticated`.
- **Testes:** aplicar migração em Supabase local; constraints de status/bucket; `anon`/`authenticated` não leem tabelas.

### T5 — Funções SQL, uso do teto e RPC endurecida

- **Files:** `supabase/migrations/0002_functions.sql`.
- **Interfaces:**
  - `public.reserve_upload(...) returns public.images`;
  - `public.finalize_upload(...) returns public.images`;
  - `public.storage_usage_bytes() returns bigint`;
  - `public.begin_archive(p_image_id uuid, p_actor text)` / `complete_archive(p_image_id uuid)`;
  - `public.begin_restore(p_image_id uuid)` / `complete_restore(p_image_id uuid, p_thumb_size_bytes bigint)`;
  - `public.get_random_image()` com retorno fixo e hardening (`SECURITY DEFINER SET search_path = ''`, `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE TO anon`).
- **Testes:** concorrência no teto; reserva convertida em ledger sem dupla contagem; `anon` executa RPC e não seleciona tabela; `authenticated` não executa funções internas.

### T6 — Buckets, políticas e CORS

- **Files:** `scripts/setup-buckets.ts`, `src/lib/storage/buckets.ts`, `src/lib/env.ts`.
- **Interfaces:** constantes/validação dos quatro buckets; criação/ajuste de `upperbase-staging`, `upperbase-thumbnails`, `upperarchive`; não recriar/renomear `upperbase`.
- **Testes de integração:** limites 1 MiB/MIME; escrita anônima negada; leitura pública de `upperbase` e thumbnails; staging/archive privados; CORS do domínio.

### T7 — HTTP: erros, CSRF e respostas

- **Files:** `src/lib/http/errors.ts`, `src/lib/http/csrf.ts`, helpers de resposta.
- **Interfaces:** `assertSameOrigin(request)`; mapa de códigos da seção 10 para HTTP/JSON; `requireEligibleUser` retornando 401/403.
- **Testes:** `POST`/`DELETE` cross-origin → 403; mesma origem passa; cookies SameSite; códigos de erro consistentes.

### T8 — Título, validação de imagem, miniatura e ZIP

- **Files:** `src/lib/images/title.ts`, `validation.ts`, `thumbnail.ts`, `zip.ts`.
- **Interfaces:**
  - `sanitizeTitle(raw: string): string` (NFC, controle, trim, `/` e `\` → `_`, pontos/espaços finais, 120 chars com extensão, fallback `imagem`);
  - `detectImage(buffer): { mime, ext }`; `validateImage(buffer)` com `sharp`;
  - `makeThumbnail(buffer): Promise<{ buffer; width; height; sizeBytes }>` (WebP ≤512 px, q~72);
  - `uniqueZipName(title, usedNames)` case-insensitive.
- **Testes:** formatos válidos/inválidos; assinatura vs extensão; sanitização técnica; nomes duplicados/acentos; limites de 1 MiB; sem testes de “título malicioso” nem de limites anti-bomba.

### T9 — Upload: reserva, URL assinada e cancelamento

- **Files:** `src/lib/uploads/service.ts`, `src/app/api/uploads/route.ts`, `src/app/api/uploads/[id]/cancel/route.ts`.
- **Interfaces:** `POST /api/uploads` valida payload (`zod`), chama `reserve_upload`, gera URL assinada para `upperbase-staging`; `POST /api/uploads/[id]/cancel` só aceita `pending`.
- **Testes:** limite de 1 MiB aceito e 1 MiB + 1 byte rejeitado; falta de cargo; teto cheio; URL assinada temporária; cancelar `finalizing` → `INVALID_STATE`.

### T10 — Upload: finalização idempotente e reconciliável

- **Files:** `src/app/api/uploads/[id]/complete/route.ts`, `src/lib/uploads/service.ts`, `src/lib/storage/ledger.ts`.
- **Interfaces:** `completeUpload(imageId)` com estados `pending → finalizing → available/rejected`; download staging, `sharp`, thumbnail, cópia server-side `.copy()` para `upperbase`, upload thumb, ledger/transação, limpeza staging.
- **Testes:** sucesso; duas chamadas simultâneas não duplicam; chamada em `available` retorna sucesso; falha após cópia é compensada; simulação de timeout deixa `finalizing` e deixa a reconciliação resolver; staging removido.

### T11 — Exclusão, arquivo, restauração e purga

- **Files:** `src/lib/archive/service.ts`, `src/app/api/images/[id]/route.ts`, `src/app/api/archive/route.ts`, `src/app/api/archive/[id]/route.ts`, `src/app/api/archive/[id]/restore/route.ts`.
- **Interfaces:** `archiveImage(id, actor)` (dono ou admin); `listArchive(cursor)` admin; `restoreImage(id)` admin; `purgeArchivedImage(id)` admin; transições `archiving → archived`, `restoring → available`, `archived → deleting`.
- **Testes:** dono arquiva própria; UpperClutch não arquiva de outro; Jorge arquiva qualquer uma/legado; movimentação server-side e ledger; `upperarchive` privado; restauração regenera thumb/checa espaço; purge libera bytes; falhas parciais reconciliáveis.

### T12 — Limpeza preguiçosa, reconciliação e cron GET

- **Files:** `src/lib/cleanup/service.ts`, `src/app/api/cron/cleanup/route.ts`, `vercel.json`.
- **Interfaces:** `runLazyCleanup()` chamado no início de `POST /api/uploads`; `runFullCleanup()` no `GET /api/cron/cleanup` protegido por `CRON_SECRET`; `vercel.json` com `crons` diário.
- **Testes:** GET com Bearer válido; sem/errado → 401; POST não é rota do cron; remove pending expirado, rejected, finalizing antigo, archiving/restoring travados, órfãos, staging sem reserva; preserva ativos; **não esvazia `upperbase-thumbnails`**; reconcilia ledger com listagem real; não toca legados/available.

### T13 — API de galeria

- **Files:** `src/lib/gallery/queries.ts`, `src/app/api/images/route.ts`.
- **Interfaces:** `listAvailableImages({ cursor, limit })` com cursor por `(finalized_at, id)`; retorno inclui `title`, `uploaderName`, `isLegacy`, `isOwner`, `canDelete`, URLs e dimensões.
- **Testes:** paginação sem repetição; só `available`; `canDelete` correto para dono/admin/outro; legado `uploaderName=null`.

### T14 — UI: shell, cabeçalho, avatar/badge, grade e lightbox

- **Files:** `src/app/page.tsx`, `src/app/layout.tsx`, `src/components/Header/*`, `src/components/Gallery/*`, `src/components/Lightbox/*`.
- **Interfaces:** `AppHeader({ user })` com avatar + badge e link `/arquivo` só admin; `GalleryGrid`, `Lightbox` com teclado/foco/Esc.
- **Regras visuais:** minimalista/neutro próximo ao iCloud Photos; badge único (se ambos, Jorge); cores provisórias azul/amarelo.
- **Testes:** ambos os cargos → só badge Jorge; único → ele; avatar/fallback; grade exibe título e “Enviado por”; legado “Acervo antigo”; lightbox acessível; botão excluir conforme `canDelete`.

### T15 — UI: modal de upload, download/ZIP e exclusão

- **Files:** `src/components/UploadModal/*`, `src/lib/images/zip.ts`, integração na home.
- **Interfaces:** fila sequencial com estado por arquivo; `downloadSelected(images)` via `client-zip`; confirmação de exclusão/arquivamento.
- **Testes:** seleção/drag-and-drop; 1 MiB; erro por item; ZIP com títulos únicos; confirmação avisa que vai para archive; atualização da grade ao concluir/excluir.

### T16 — UI: menu de arquivo (admin)

- **Files:** `src/app/arquivo/page.tsx`, `src/components/ArchivePage/*`, `src/components/Header/*`.
- **Interfaces:** lista paginada de `GET /api/archive`; prévias assinadas; ações restaurar e excluir permanentemente com confirmações distintas.
- **Testes:** UpperClutch não vê link nem acessa página/API; Jorge lista, restaura e purga; estados vazio/erro/carregando.

### T17 — Indexador do `upperbase`

- **Files:** `scripts/index-upperbase.ts`, `src/lib/storage/ledger.ts`, teste de integração correspondente.
- **Interfaces:** script local com service role, paginação/listagem do bucket em lotes, `legacy_key` para idempotência, validação por `sharp`, geração de miniatura, ledger para todos os objetos e relatório final.
- **Testes:** processa lotes/retoma; reexecução não duplica; válidos indexados; inválidos como `legacy_unindexed` e intactos; nenhum original movido/copiado; URLs inalteradas.

### T18 — Contrato do bot, E2E e deploy

- **Files:** documentação do contrato (ex.: `docs/bot-contract.md`), `tests/e2e/*`, `.env.example`, `vercel.json`, configuração de deploy.
- **Interfaces:** exemplo de chamada RPC; respostas/erros; checklist de envs e buckets.
- **Testes:** E2E de login, avatar/badge, upload, galeria, ZIP, exclusão/arquivo/restauração/purga, teto e legado; build de produção; validação manual do OAuth/cargos/avatar com Discord real.
- **Conclusão:** Firebase/S3/Express desativados após validação, `upperbase` preservado, segredos/histórico limpos.

---

## 18. Referências verificadas

- [Supabase Pricing](https://supabase.com/pricing)
- [Supabase Storage — Buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals)
- [Supabase Storage — Criando buckets e restrições de upload](https://supabase.com/docs/guides/storage/buckets/creating-buckets)
- [Supabase Storage — Controle de acesso](https://supabase.com/docs/guides/storage/security/access-control)
- [Supabase JavaScript — createSignedUploadUrl](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl)
- [Vercel Functions — limitações de corpo de requisição](https://vercel.com/docs/functions/limitations)
- [Vercel Hobby Plan](https://vercel.com/docs/plans/hobby)
- [Vercel Cron Jobs — visão geral (GET)](https://vercel.com/docs/schedules/cron-jobs)
- [Vercel Cron Jobs — limites por plano](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
- [Discord Link Previews — formatos de imagem suportados](https://docs.discord.com/developers/link-previews/overview)
- [Supabase Storage — Image Transformations](https://supabase.com/docs/guides/storage/serving/image-transformations)

