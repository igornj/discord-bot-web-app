# Plano de Design — Upper Moments

> Documento separado do `PLANO_IMPLEMENTACAO.md` (seção 1.1 e 7.1). Define a identidade visual, o sistema de cores claro/escuro, a função de dark mode e as regras de aplicação na interface existente. **Ainda não implementado.**

## 1. Objetivo e princípios

O Upper Moments é um álbum de fotos privado de um servidor/grupo do Discord. O design deve fazer as fotos parecerem o conteúdo principal e todo o resto parecer uma moldura discreta.

Princípios:

1. **Fotos primeiro.** A grade de imagens é o herói. Cabeçalho, filtros, contadores e botões ficam pequenos, calmos e nunca competem com as miniaturas.
2. **Minimalismo próximo ao iCloud Photos.** Fundo neutro, superfícies brancas (ou cinza-escuro no dark), tipografia de sistema, cantos arredondados consistentes, sombras leves, muito respiro. Sem gradientes decorativos, sem cartões dentro de cartões, sem excesso de bordas.
3. **Um único acento cromático: o vermelho do ícone.** O logo é um rosto em preto e branco dentro de um aro vermelho. Esse vermelho vira a cor secundária da marca e aparece só onde indica ação/estado (seleção, foco, progresso, item ativo), funcionando como o "aro" ao redor das fotos selecionadas.
4. **Legibilidade acima da fidelidade literal da cor.** O vermelho puro do ícone é ótimo para preenchimentos, anéis e ícones grandes, mas não passa em contraste para texto pequeno em alguns fundos. Para texto/ícones pequenos usamos derivados acessíveis do mesmo matiz (mais escuro no claro, mais claro no escuro).
5. **Neutro é a base, vermelho é o acento.** Botões primários continuam em tinta (quase preto no claro, quase branco no escuro). Vermelho nunca é a cor dominante da página.
6. **Movimento discreto.** Transições curtas (120–180 ms) só como resposta à ação. Nada de animação automática além do estado de carregamento.

Fora do escopo: regras de negócio, APIs, textos/copy existentes (incluindo o aviso do modal de upload), novos recursos, fontes web, álbuns, edição de imagem.

---

## 2. Conceito visual — "o aro vermelho"

O elemento memorável e próprio do Upper Moments é **o aro vermelho do logo aplicado à seleção e ao foco**:

- Miniatura selecionada no modo de seleção → anel interno vermelho de 3 px + selo redondo vermelho com check branco (substitui o azul `#0a66ff` atual).
- Foco de teclado → contorno vermelho acessível (substitui o azul `#0a66ff`).
- Indicador ativo da barra de seleção e preenchimento de progresso do upload → vermelho.
- O ícone oficial do site (`public/images/favicon.png`, rosto preto e branco dentro de um aro vermelho) é a referência do acento. Nesta fase, a marca exibida no cabeçalho e no login continua sendo o bloco atual "UM"; a troca pelo ícone fica para depois (ver seção 14).

O restante da interface permanece neutro. Assim o vermelho é reconhecível como marca sem cansar nem parecer alerta de erro.

### Por que não usar o vermelho do ícone para tudo

- **Erro/perigo** também é vermelho por convenção. Se toda ação primária fosse vermelha, "Enviar imagens", "Restaurar" e "Excluir permanentemente" ficariam indistinguíveis.
- **Contraste:** `#F20B0B` sobre branco tem 4,35:1 e sobre `#F5F5F7` tem 3,99:1 — não atinge 4,5:1 para texto pequeno.
- **Risco de parecer alerta:** uma página inteira em vermelho brigaria com o clima calmo de álbum de fotos.

Solução: **tinta** para ações primárias; **vermelho do ícone** para o aro/estado/acento; **vermelho profundo** (`#B42318`) para ações destrutivas; e **variantes acessíveis do vermelho** apenas para texto/ícones pequenos.

---

## 3. Sistema de cores

### 3.1 Vermelho do ícone (amostrado)

O `public/images/favicon.png` (32×32) tem pixels de anel vermelho entre `#F00606` e `#F50C0C`, com moda em `#F30808` / `#F50C0C`. Adotamos como token canônico:

```css
--color-brand-red: #F20B0B; /* vermelho do ícone — igual nos dois temas */
```

É o valor de referência da marca. As variações abaixo são derivadas do mesmo matiz apenas para contraste.

### 3.2 Tokens — tema claro

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `--color-bg` | `#F5F5F7` | Fundo da página | — |
| `--color-surface` | `#FFFFFF` | Modais, cartões, campos | — |
| `--color-surface-muted` | `#ECECEF` | Ícones de estado, badges neutros | — |
| `--color-surface-translucent` | `rgba(255,255,255,0.72)` | Cartões de estado, toolbar, glass | — |
| `--color-text` | `#1D1D1F` | Texto principal | 16,8:1 no branco · 15,5:1 no bg |
| `--color-text-secondary` | `#5E5E63` | Subtítulos, "Enviado por" | 6,45:1 no branco · 5,92:1 no bg |
| `--color-text-tertiary` | `#6F6F74` | Contadores, metadados, dicas | 5,00:1 no branco · 4,59:1 no bg |
| `--color-border` | `#D9D9DE` | Bordas de controles | — |
| `--color-border-soft` | `rgba(0,0,0,0.08)` | Divisores e bordas sutis | — |
| `--color-accent` | `#1D1D1F` | Botão primário, marca | 16,8:1 com branco |
| `--color-accent-hover` | `#000000` | Hover do primário | — |
| `--color-accent-contrast` | `#FFFFFF` | Texto/ícone sobre primário | 16,8:1 |
| `--color-secondary` | `#F20B0B` | **Vermelho do ícone**: anéis, selo, progresso, barras | não usar como texto pequeno |
| `--color-secondary-text` | `#C20D0D` | Texto/ícone pequeno em vermelho | 6,26:1 no branco · 5,74:1 no bg |
| `--color-secondary-soft` | `rgba(242,11,11,0.08)` | Fundo de toolbar ativa/dropzone | — |
| `--color-secondary-border` | `rgba(242,11,11,0.30)` | Borda de estado ativo | — |
| `--color-focus` | `#F20B0B` | Anel de foco | 4,35:1 no branco (≥3:1 UI) |
| `--color-selection-ring` | `#F20B0B` | Aro da miniatura selecionada | ≥3:1 |
| `--color-selection-tint` | `rgba(242,11,11,0.10)` | Véu sobre miniatura selecionada | — |
| `--color-danger` | `#B42318` | Preenchimento de ação destrutiva | 6,57:1 com branco |
| `--color-danger-text` | `#B42318` | Texto/ícone de erro | 6,57:1 no branco · 5,76:1 em `--color-danger-bg` |
| `--color-danger-hover` | `#8F1D13` | Hover do preenchimento destrutivo | — |
| `--color-danger-bg` | `#FDECEC` | Fundo de alerta/erro | — |
| `--color-warning` | `#9A6700` | Texto de aviso de armazenamento | 4,58:1 em `--color-warning-bg` |
| `--color-warning-bg` | `#FFF8E1` | Fundo de aviso | — |
| `--color-success` | `#1D7A3A` | Confirmação de upload | 5,39:1 no branco |
| `--color-success-bg` | `#EAF7EE` | Fundo de sucesso | — |
| `--color-header-bg` | `rgba(245,245,247,0.82)` | Cabeçalho sticky com blur | — |
| `--color-overlay` | `rgba(15,15,18,0.48)` | Fundo de modal | — |
| `--color-hover-tint` | `rgba(0,0,0,0.05)` | Hover discreto em botões fantasma | — |
| `--color-pressed-tint` | `rgba(0,0,0,0.08)` | Trilha de progresso, divisores | — |
| `--color-thumb-bg` | `#E9E9ED` | Fundo de miniatura/placeholder | — |
| `--color-skeleton-base` | `#E6E6EB` | Shimmer (base) | — |
| `--color-skeleton-highlight` | `#F2F2F5` | Shimmer (brilho) | — |

### 3.3 Tokens — tema escuro

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `--color-bg` | `#0F0F11` | Fundo da página | — |
| `--color-surface` | `#1C1C1E` | Modais, cartões, campos (não usar `#000`) | — |
| `--color-surface-muted` | `#2C2C2E` | Badges neutros, ícones de estado | — |
| `--color-surface-translucent` | `rgba(28,28,30,0.72)` | Cartões de estado, toolbar | — |
| `--color-text` | `#F5F5F7` | Texto principal | 15,6:1 na surface · 17,6:1 no bg |
| `--color-text-secondary` | `#A1A1A6` | Subtítulos, "Enviado por" | 6,61:1 na surface · 7,44:1 no bg |
| `--color-text-tertiary` | `#8E8E93` | Contadores, metadados | 5,22:1 na surface · 5,87:1 no bg |
| `--color-border` | `#3A3A3C` | Bordas de controles | — |
| `--color-border-soft` | `rgba(255,255,255,0.10)` | Divisores e bordas sutis | — |
| `--color-accent` | `#F5F5F7` | Botão primário | 17,3:1 com `#111113` |
| `--color-accent-hover` | `#FFFFFF` | Hover do primário | — |
| `--color-accent-contrast` | `#111113` | Texto sobre primário | 17,3:1 |
| `--color-secondary` | `#F20B0B` | **Mesmo vermelho do ícone** para anéis/ícones grandes | — |
| `--color-secondary-text` | `#FF6B6B` | Texto/ícone pequeno em vermelho | 6,13:1 na surface · 6,90:1 no bg |
| `--color-secondary-soft` | `rgba(242,11,11,0.14)` | Fundo de toolbar ativa/dropzone | — |
| `--color-secondary-border` | `rgba(255,107,107,0.35)` | Borda de estado ativo | — |
| `--color-focus` | `#FF6B6B` | Anel de foco | 6,13:1 na surface |
| `--color-selection-ring` | `#FF6B6B` | Aro da miniatura selecionada | ≥3:1 |
| `--color-selection-tint` | `rgba(242,11,11,0.18)` | Véu sobre miniatura selecionada | — |
| `--color-danger` | `#B42318` | Preenchimento destrutivo | 6,57:1 com branco |
| `--color-danger-text` | `#FF8A8A` | Texto/ícone de erro | 7,50:1 na surface · 8,44:1 no bg |
| `--color-danger-hover` | `#8F1D13` | Hover do destrutivo | — |
| `--color-danger-bg` | `rgba(180,35,24,0.18)` | Fundo de alerta/erro | — |
| `--color-warning` | `#FFD27A` | Texto de aviso | 11,95:1 na surface |
| `--color-warning-bg` | `rgba(255,210,122,0.12)` | Fundo de aviso | — |
| `--color-success` | `#6EE7A0` | Confirmação de upload | 11,02:1 na surface |
| `--color-success-bg` | `rgba(110,231,160,0.12)` | Fundo de sucesso | — |
| `--color-header-bg` | `rgba(15,15,17,0.78)` | Cabeçalho sticky com blur | — |
| `--color-overlay` | `rgba(0,0,0,0.62)` | Fundo de modal | — |
| `--color-hover-tint` | `rgba(255,255,255,0.08)` | Hover discreto | — |
| `--color-pressed-tint` | `rgba(255,255,255,0.12)` | Trilha de progresso, divisores | — |
| `--color-thumb-bg` | `#232326` | Fundo de miniatura/placeholder | — |
| `--color-skeleton-base` | `#2A2A2D` | Shimmer (base) | — |
| `--color-skeleton-highlight` | `#343438` | Shimmer (brilho) | — |

### 3.4 Sombras

| Token | Claro | Escuro |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05), 0 1px 1px rgba(0,0,0,0.03)` | `0 1px 2px rgba(0,0,0,0.5)` |
| `--shadow-md` | `0 8px 24px rgba(0,0,0,0.09), 0 2px 6px rgba(0,0,0,0.04)` | `0 8px 24px rgba(0,0,0,0.5), 0 2px 6px rgba(0,0,0,0.35)` |
| `--shadow-lg` | `0 24px 80px rgba(0,0,0,0.24)` | `0 24px 80px rgba(0,0,0,0.7)` |

### 3.5 Regras semânticas do vermelho

| Situação | Claro | Escuro |
|---|---|---|
| Aro de seleção, selo, progresso | `--color-secondary` `#F20B0B` | `--color-secondary` `#F20B0B` (aro) |
| Foco de teclado | `--color-focus` `#F20B0B` | `--color-focus` `#FF6B6B` |
| Texto/ícone pequeno em vermelho | `--color-secondary-text` `#C20D0D` | `--color-secondary-text` `#FF6B6B` |
| Fundo suave de seleção/dropzone | `--color-secondary-soft` | `--color-secondary-soft` |
| Excluir / erro | `--color-danger` / `--color-danger-text` | idem (preenchimento) + `#FF8A8A` (texto) |
| Ação primária | `--color-accent` (tinta preta) | `--color-accent` (tinta clara) |

Proibições:

- Não usar `--color-secondary` como cor de texto pequeno em fundo claro ou escuro (contraste < 4,5 em alguns casos). Usar `--color-secondary-text`.
- Não usar `--color-danger` como fundo de alerta nem como texto no escuro; usar `--color-danger-bg` / `--color-danger-text`.
- Não usar vermelho para indicar sucesso.
- Nunca depender só da cor: seleção tem aro **e** check; erro tem ícone **e** texto.

### 3.6 Badges de cargo (mantidos)

Os badges são identificadores, não ações; por isso ficam fora do vermelho. **Decisão confirmada:** manter azul para UpperClutch e amarelo para Jorge, com os mesmos valores do tema claro atual. No tema escuro, usam o mesmo matiz em versão adaptada:

| Badge | Tema | Fundo | Texto | Borda | Contraste |
|---|---|---|---|---|---|
| UpperClutch | Claro | `#EAF2FF` | `#1D4ED8` | `#C7DCFF` | 5,95:1 |
| UpperClutch | Escuro | `rgba(59,130,246,0.18)` | `#93C5FD` | `rgba(147,197,253,0.35)` | 9,44:1 sobre surface |
| Jorge | Claro | `#FFF2B8` | `#6B4F00` | `#F0D66E` | 6,80:1 |
| Jorge | Escuro | `rgba(245,183,0,0.16)` | `#FFD666` | `rgba(255,214,102,0.35)` | 12,20:1 sobre surface |

Os valores do tema claro permanecem exatamente `#1d4ed8` (UpperClutch) e `#6b4f00` (Jorge), então os testes atuais de `ROLE_BADGE_COLORS` continuam válidos; só é preciso permitir variação por tema no CSS.

---

## 4. Tipografia

Manter a pilha de sistema (sem fonte web), coerente com iCloud Photos e com o custo zero:

```css
--font-sans: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
```

Escala e papéis:

| Papel | Tamanho / peso | Detalhes |
|---|---|---|
| Título da página (`h1`) | 30 px / 700, 25 px no mobile | `letter-spacing: -0.035em`, `line-height: 1.15` |
| Subtítulo da página | 14 px / 400 | `--color-text-secondary`, máx. ~60 caracteres |
| Cabeçalho de data | 16 px / 650 | `letter-spacing: -0.01em` |
| Contagem de data/total | 12,5–13 px / 400 | `--color-text-tertiary`, `tabular-nums` |
| Título da foto no card | 13,5 px / 600 | 1 linha, `ellipsis`, `title` com texto completo |
| "Enviado por" / "Acervo antigo" | 12 px / 400 | `--color-text-secondary` |
| Botões e pills | 13–14 px / 600–650 | `border-radius: 999px` |
| Metadados no lightbox | 12 px / 400 | `tabular-nums` |
| Nome do usuário no cabeçalho | 13 px / 600 | oculto em telas ≤ 720 px |
| Badge de cargo | 11,5 px / 700 | `letter-spacing: 0.01em` |

Regras: sem CAIXA ALTA em labels; sem numerais decorativos; comprimento de linha do lightbox e descrições ≤ 80 caracteres; títulos longos não quebram layout (ellipsis no card, `overflow-wrap: anywhere` em modais/lightbox).

---

## 5. Espaçamento, formas e elevação

- Base 8 px; meios passos de 4 px permitidos.
- Largura máxima do conteúdo: 1320 px (galeria) / 1160 px (arquivo); padding lateral 24 px desktop, 14 px mobile.
- Cabeçalho: 64 px de altura desktop, 56–60 px mobile, sticky, blur leve.
- Raios: `8 px` (controles pequenos), `14 px` (miniaturas e cartões), `20 px` (painéis e modais), `999 px` (pills). Miniaturas usam o mesmo raio em todos os tamanhos.
- Grade: `repeat(auto-fill, minmax(190px, 1fr))`, gap `22px 18px`; mobile 2 colunas, gap `16px 10px`.
- Elevação: sombras só em miniaturas, modais e toolbar flutuante; evitar borda + sombra juntas no mesmo cartão.
- Sem cartões com sombra pesada na grade; a miniatura é o objeto.

---

## 6. Layout e wireframes

### 6.1 Home (galeria)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ [UM] Upper Moments        [Enviar imagens] [Arquivo?] [72/900 MB ▬▬]  [☾] (avatar) Jorge [Sair] │
├──────────────────────────────────────────────────────────────────────────────┤
│ Galeria                                                   68 imagens         │
│ Fotos dos rolês e membros do clan.                                           │
│                                                                              │
│ [Selecione várias imagens para baixar tudo em um ZIP.       [Selecionar]]   │
│                                                                              │
│ Hoje · 3 imagens                                                             │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐                                          │
│ │  foto   │ │  foto   │ │  foto   │                                          │
│ └─────────┘ └─────────┘ └─────────┘                                          │
│  praia.jpg    natal.png    gato.webp                                         │
│  Enviado por  Acervo       Enviado por                                       │
│  Ana          antigo       Ana                                               │
│                                                                              │
│ Ontem · 12 imagens                                                           │
│ ┌─────────┐ ┌─────────┐ ...                                                  │
│                                                                              │
│                          [ Carregar mais ]                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Ordem no cabeçalho à direita: botão de tema → avatar + badge → divider → sair. O botão de tema também aparece no login.
- O botão de upload é a única ação primária em tinta; "Arquivo" é link fantasma; o indicador de armazenamento é uma pill discreta (track + texto) que fica em estado de aviso/perigo quando necessário.
- Em telas pequenas: nome da marca e rótulos de botões somem, sobram ícones; o indicador de armazenamento some ≤ 900 px; avatar + badge continuam visíveis.

### 6.2 Estado de seleção

```text
[Selecionar] → [✓ 4 imagens selecionadas] [Limpar seleção]      [Baixar selecionadas] [Concluir seleção]
Miniaturas selecionadas: aro vermelho interno de 3px + selo vermelho com ✓ no canto superior esquerdo.
```

### 6.3 Lightbox

- Overlay sempre escuro (`#0B0B0D` ~96%) nos dois temas — visualizador de fotos não muda de cor.
- Topo: contador "3 / 68" e botão fechar circular.
- Centro: imagem com sombra profunda, setas laterais circulares; no mobile, setas menores com fundo preto translúcido.
- Rodapé com gradiente escuro: título, "Enviado por …" (ou "Acervo antigo"), data, formato, dimensões, tamanho; ações "Baixar" (pill branca) e "Excluir" (vermelho suave).
- Foco visível com `--color-focus-dark` fixo (`#FF6B6B`), já que o fundo é sempre escuro.

### 6.4 Login (`/login`)

- Remover os gradientes radiais e o cartão de vidro atuais; manter uma composição central limpa: fundo `--color-bg`, marca "UM" atual + "Upper Moments", subtítulo curto, botão de login e dica de acesso restrito.
- Botão de login: mantém o azul oficial do Discord (`#5865F2`, hover `#4752C4`, texto e ícone brancos) nos dois temas, como já está hoje. Contraste do texto branco: 4,61:1 na base e 6,42:1 no hover, dentro do AA.
- Botão de tema no canto superior direito da página.
- Mensagens de erro com `--color-danger-text`.

### 6.5 Arquivo (`/arquivo`, admin)

- Mesmo cabeçalho, sem botão de upload.
- Cabeçalho da página com pill de resumo do arquivo (bytes + quantidade).
- Grade de cartões `minmax(290px, 1fr)`; miniatura 4:3 com `--color-thumb-bg`; ações: "Restaurar" (primário tinta) e "Excluir permanentemente" (perigo).
- Modal de exclusão permanente: confirmação por digitação "EXCLUIR"; botão destrutivo preenchido em `--color-danger`.

### 6.6 Modal de upload

- Dropzone tracejado em `--color-border`; ao arrastar, borda `--color-secondary-border`, fundo `--color-secondary-soft`, ícone em `--color-secondary-text`.
- Fila: progresso em `--color-secondary`, concluído em `--color-success`, erro em `--color-danger-text`/`--color-danger-bg`.
- Não alterar os textos atuais do modal.

### 6.7 Demais telas

- `/sem-acesso` e `not-found`: fundo `--color-bg`, botões em tinta, links de retorno; sem cores fixas.
- Toasts: seguir o tema ativo (light/dark) com as cores de superfície/texto dos tokens.

---

## 7. Função de dark mode

### 7.1 Comportamento

- O botão alterna o tema efetivo entre claro e escuro a cada clique e grava a escolha explicitamente. Não há menu de três opções na interface.
- Na primeira visita (sem valor salvo), segue `prefers-color-scheme` do sistema.
- Enquanto a preferência for `system`, mudanças no SO refletem ao vivo via `matchMedia('(prefers-color-scheme: dark)')`.
- Persistência em `localStorage` com chave `upper-moments-theme`; mudanças em outra aba sincronizam via evento `storage`.
- Sem cookie/SSR de tema: a página é renderizada com tokens CSS e o script inline define o atributo antes da pintura, evitando flash (FOUC).
- Tema não afeta banco, APIs ou permissões.

### 7.2 Mecânica técnica (sem dependência nova)

1. `src/lib/theme/theme.ts`
   - tipos `ThemeMode = 'light' | 'dark'`, `ThemePreference = ThemeMode | 'system'`.
   - `THEME_STORAGE_KEY`, `getSystemTheme()`, `readStoredPreference()`, `resolveTheme(preference, systemTheme)`, `applyThemeToDocument(theme)`.
   - Funções puras testáveis; `readStoredPreference` tolera `localStorage` indisponível/valor inválido.
2. `src/components/ThemeScript.tsx`
   - Script inline mínimo em `<head>` (via `layout.tsx`) que lê a chave, resolve `system` com `matchMedia` e faz `document.documentElement.dataset.theme = theme` + `style.colorScheme = theme` antes do primeiro paint.
   - `<html lang="pt-BR" suppressHydrationWarning>`.
3. `src/components/ThemeProvider.tsx` (client)
   - Contexto com `{ preference, theme, setPreference, toggleTheme }`.
   - `useEffect` inicial aplica o tema salvo; assina `matchMedia` (quando `system`) e `storage`.
   - `toggleTheme()` alterna o tema efetivo e persiste `light`/`dark`.
   - Atualiza o `<meta name="theme-color">` em runtime para `#F5F5F7` (claro) ou `#0F0F11` (escuro), pois o usuário pode forçar o oposto do SO.
4. `GlobalStyles.ts`
   - Bloco `:root` (claro) e bloco `[data-theme='dark']` com os tokens das seções 3.2–3.4.
   - `color-scheme: light` / `dark` por tema para scrollbars e controles nativos.
   - Fallback sem JS: `@media (prefers-color-scheme: dark)` aplicando os tokens escuros em `:root:not([data-theme])` (cobre o caso de script bloqueado). Com JS, o atributo sempre vence.
5. `src/components/ThemeToggle.tsx` (client)
   - Botão circular de 34 px (mesmo padrão dos `IconButton` do cabeçalho), ícone sol/lua via CSS conforme `data-theme` (evita mismatch de hidratação) ou após `mounted`.
   - `aria-label`/`title` dinâmicos ("Ativar tema escuro" / "Ativar tema claro"), `aria-pressed`, foco visível.
   - Posição: cabeçalho à direita, antes do avatar; e no canto superior direito do login.
6. `layout.tsx`
   - Envolver com `ThemeProvider`; incluir `ThemeScript` no `<head>`; `viewport.themeColor` com duas entradas de mídia (`prefers-color-scheme: light` → `#F5F5F7`; `dark` → `#0F0F11`) além do ajuste em runtime.
7. `ToastProvider.tsx`
   - Passar a usar o tema atual (`useTheme().theme` do ThemeProvider) no `ToastContainer`, com overrides de CSS usando tokens para superfície/texto/borda.

### 7.3 Regras de consistência

- Nenhum componente pode usar cor fixa de tema (exceções apenas: Lightbox, overlay de modal, sombras e cores de marca do Discord/avatar/badges definidos em tokens fixos).
- Toda nova cor deve ser token semântico; proibido `#fff`, `#000`, `rgba(...)` direto em componentes, exceto os já listados como fixos do Lightbox/overlay.
- `themeColor` e `color-scheme` sempre acompanham o tema resolvido.

---

## 8. Aplicação por componente (arquivos exatos)

| Arquivo | O que muda |
|---|---|
| `src/styles/GlobalStyles.ts` | Tokens claro/escuro, `color-scheme`, fallback por mídia, `::selection` em `--color-secondary-soft`, foco em `--color-focus` |
| `src/lib/theme/theme.ts` (novo) | Lógica pura de preferência/resolução/persistência |
| `src/components/ThemeScript.tsx` (novo) | Script anti-FOUC |
| `src/components/ThemeProvider.tsx` (novo) | Estado, `matchMedia`, `storage`, meta theme-color |
| `src/components/ThemeToggle.tsx` (novo) | Botão de alternância |
| `src/app/layout.tsx` | Provider, script no head, `suppressHydrationWarning`, `themeColor` com mídias |
| `src/components/ToastProvider.tsx` | Tema do `ToastContainer` + overrides por token |
| `src/components/Header/index.tsx` | Fundo `--color-header-bg`; manter a marca "UM" atual; storage pill com tokens (`--color-danger-text`, `--color-warning`, trilhas com `--color-pressed-tint`); hover `--color-hover-tint`; botão primário com `--color-accent`/`--color-accent-hover`/`--color-accent-contrast`; incluir `ThemeToggle` |
| `src/components/Header/UserIdentity.tsx` | Avatar com `--color-surface-muted` e borda token; nenhuma cor fixa |
| `src/components/Header/RoleBadge.tsx` | Cores por tema via CSS (tokens `--badge-*` definidos em GlobalStyles) ou mapa revisado; atualizar `ROLE_BADGE_COLORS`/teste se necessário |
| `src/components/Gallery/GalleryClient.tsx` | `StateCard`/`ActionButton`/`InlineError` com tokens novos (`--color-surface-translucent`, `--color-danger-text`, `--color-danger-bg`, `--color-danger-hover`) |
| `src/components/Gallery/GalleryGrid.tsx` | Placeholder/shimmer tokens; substituir azul `#0a66ff` por `--color-selection-ring`/`--color-selection-tint`; selo com check; botão excluir com `--color-danger`; hover com `--color-hover-tint` |
| `src/components/Gallery/GalleryToolbar.tsx` | Estado ativo com `--color-secondary-soft`/`--color-secondary-border`; ícone/check em `--color-secondary-text`; barra com `--color-bg` e bordas token; avisos com tokens de perigo/aviso |
| `src/components/UploadModal/index.tsx` | Dropzone, progresso (`--color-secondary`), sucesso (`--color-success`), erro (`--color-danger-text`), track (`--color-pressed-tint`), botão concluir com tokens do primário; remover `#0a66ff`, `#1d7a3a`, `#eef4ff` etc. |
| `src/components/Lightbox/index.tsx` | Cores fixas do visualizador escuro em tokens `--lightbox-*`; foco `#FF6B6B`; botão excluir com vermelho suave; nada muda com o tema |
| `src/components/ArchivePage/index.tsx` | Tokens de superfície, borda, texto; pill de resumo com `--color-surface-translucent`; botões primário/perigo com tokens; input com foco `--color-focus`; preview `--color-thumb-bg` |
| `src/components/Modal.tsx` / `ConfirmDialog.tsx` | Backdrop `--color-overlay`; painel com tokens; hover do fechar com `--color-pressed-tint`; botão destrutivo `--color-danger` + `--color-danger-hover`; spinner com contraste do botão |
| `src/app/login/page.tsx` / `LoginForm.tsx` | Layout central limpo; manter a marca "UM"; botão de tema; CTA no azul oficial do Discord (`#5865F2`/`#4752C4`); erro com `--color-danger-text`; remover gradientes/glass |
| `src/app/sem-acesso/page.tsx` / `not-found.tsx` | Substituir `#fff`/`#000` por tokens; links e botões consistentes |
| `public/images/favicon.png` | Não alterar; permanece apenas como ícone da aba nesta fase |

Observação: o logo (`favicon.png`) é a referência da cor e continua sendo o ícone da aba; o vermelho do ícone aparece nos estados selecionados/foco — não é aplicado como filtro em imagens nem substitui a marca "UM" agora.

---

## 9. Movimento

- Hover de botões/pills: 140 ms ease; foco: 120 ms.
- Modal: fade do backdrop 160 ms + subida/scale leve 180 ms (já existente).
- Lightbox: fade 150 ms; sem zoom/spring.
- Shimmer do placeholder: apenas quando a miniatura ainda não carregou; respeitar `prefers-reduced-motion` (regra global já existente).
- Nada de animação de entrada em cascata nos cards.

---

## 10. Acessibilidade e legibilidade

- Texto normal: contraste ≥ 4,5:1 (verificado na seção 3). Texto grande e elementos não textuais (aros, foco, ícones): ≥ 3:1.
- Foco de teclado sempre visível (2 px, `outline-offset: 2px`), usando `--color-focus`; nunca remover sem substituto.
- Estados não dependem só de cor: seleção tem aro + check; erro tem ícone + mensagem; sucesso tem ícone + texto; link ativo tem cor + indicador.
- `prefers-reduced-motion` respeitado.
- ThemeToggle com `aria-label`, `aria-pressed` e operável por teclado; tooltip indica a ação.
- Contraste das imagens sobre os fundos: miniaturas ficam sobre `--color-thumb-bg` neutro; no dark, evitar molduras brancas que ofusquem.
- Verificar também o tema escuro com `prefers-color-scheme` real e com o SO em alto contraste.

---

## 11. Fases e tarefas executáveis

### D1 — Tokens e infraestrutura de tema
- **Arquivos:** `src/styles/GlobalStyles.ts`, `src/lib/theme/theme.ts`, `src/components/ThemeScript.tsx`, `src/components/ThemeProvider.tsx`, `src/app/layout.tsx`.
- **Entregável:** tokens claro/escuro ativos; `data-theme` definido antes do paint; `color-scheme` e `theme-color` corretos; fallback por mídia.
- **Aceite:** alternar `data-theme` no DevTools muda toda a UI sem flash; funções puras com testes.

### D2 — Botão de tema e cabeçalho
- **Arquivos:** `src/components/ThemeToggle.tsx`, `src/components/Header/index.tsx`, `src/components/Header/UserIdentity.tsx`, `src/components/Header/RoleBadge.tsx`, `src/components/ToastProvider.tsx`.
- **Entregável:** botão no canto direito do cabeçalho e do login; marca "UM" preservada; storage pill e ações com tokens; badges com pares claro/escuro; toasts seguem o tema.
- **Aceite:** preferência persiste após recarregar; sistema como padrão; toasts legíveis nos dois temas.

### D3 — Galeria e seleção com aro vermelho
- **Arquivos:** `GalleryClient.tsx`, `GalleryGrid.tsx`, `GalleryToolbar.tsx`.
- **Entregável:** estados vazio/carregando/erro com tokens; seleção com aro e selo vermelhos; barra de seleção com acento; nenhum `#0a66ff` restante.
- **Aceite:** seleção visível sobre fotos claras e escuras; foco por teclado visível; contraste conforme seção 10.

### D4 — Modais, upload, lightbox e arquivo
- **Arquivos:** `Modal.tsx`, `ConfirmDialog.tsx`, `UploadModal/index.tsx`, `Lightbox/index.tsx`, `ArchivePage/index.tsx`.
- **Entregável:** dropzone/progresso com vermelho secundário; botões destrutivos em `--color-danger`; lightbox sempre escuro; arquivo tokenizado.
- **Aceite:** nenhum `rgba/rgba` fixo restante fora das exceções; ambos os temas consistentes.

### D5 — Login, sem-acesso e 404
- **Arquivos:** `src/app/login/page.tsx`, `LoginForm.tsx`, `src/app/sem-acesso/page.tsx`, `src/app/not-found.tsx`.
- **Entregável:** login minimalista com a marca "UM", CTA azul oficial do Discord e toggle de tema; demais páginas com tokens.
- **Aceite:** visual limpo nos dois temas; erro legível; navegação por teclado.

### D6 — Testes e revisão visual
- **Arquivos:** `tests/unit/theme.test.ts` (novo), `tests/unit/ui.test.tsx`, `tests/e2e/smoke.spec.ts` (complemento).
- **Entregável:** testes de `resolveTheme`, persistência e fallback; testes de UI para `ThemeToggle` (aria, alternância) e badge; screenshots manuais claro/escuro de home (vazia e com imagens), login, modal de upload, lightbox, arquivo.
- **Aceite:** suíte unitária passando; inspeção visual aprovada; contraste conferido.

### Checklist de migração de cores fixas

Substituições obrigatórias (levantadas no código atual):

- `#0a66ff` / `rgba(10,102,255,...)` → `--color-focus` / `--color-selection-ring` / `--color-secondary-soft` / `--color-secondary-border` / `--color-secondary-text` conforme o caso.
- `#000` / `#000` hover → `--color-accent-hover` (não usar preto fixo no dark).
- `#fff` em botões → `--color-accent-contrast`; `#fff` em texto de perigo → `#FFFFFF` fixo apenas sobre `--color-danger` (ou token `--color-on-danger`).
- `rgba(255,255,255,0.6/0.7/0.72/0.86/0.95)` → `--color-surface-translucent` / `--color-surface`.
- `rgba(245,245,247,0.82/0.7)` → `--color-header-bg` / `--color-surface-translucent`.
- `#e9e9ed`, `#e6e6eb`, `#f2f2f5`, `#e2e2e7` → `--color-thumb-bg`, `--color-skeleton-*`, `--color-surface-muted`/`--color-pressed-tint`.
- `#1d7a3a` → `--color-success`.
- `rgba(198,40,40,*)`, `#a51f1f`, `#f9dada`, `#c62828` → `--color-danger*`.
- `rgba(154,103,0,*)`, `#d99a00`, `#9a6700` → `--color-warning*`.
- `rgba(0,0,0,0.05–0.08)` sobre superfícies → `--color-hover-tint`/`--color-pressed-tint`.
- `#f0f5ff`, `#eef4ff` → `--color-secondary-soft`.
- Radial gradients do login → remover.

---

## 12. Testes e critérios de aceite de design

- **Unitários:** `resolveTheme('system','dark') === 'dark'`; `'light'`/`'dark'` explícitos vencem o sistema; valor inválido no storage cai em `system`; `localStorage` indisponível não quebra.
- **UI:** `ThemeToggle` alterna `data-theme`, atualiza `aria-label`/`aria-pressed` e persiste; `ToastContainer` reflete o tema; `RoleBadge` mantém texto/atributos e as cores atuais no tema claro (`ROLE_BADGE_COLORS` inalterado: `#1d4ed8` e `#6b4f00`); o tema escuro é verificado visualmente.
- **E2E/manual:** abrir `/login` e `/` nos temas claro e escuro sem flash; preferência sobrevive a reload; sistema em dark inicia escuro; mudança no SO com preferência `system` acompanha; nenhum texto com contraste abaixo de 4,5:1; aro vermelho de seleção visível em fotos claras e escuras; lightbox inalterado pelo tema; modais/toasts legíveis.
- **Critérios de aceite:**
  - O vermelho `#F20B0B` (cor do ícone) aparece como acento em seleção, foco e progresso, sem ser a cor dominante.
  - Texto pequeno em vermelho usa `#C20D0D` (claro) ou `#FF6B6B` (escuro), nunca o vermelho puro.
  - Botões primários são tinta; ações destrutivas têm vermelho próprio e rótulo explícito.
  - Tema escuro cobre todas as telas, inclusive login, modais, toasts e estados de erro/vazio.
  - Nenhuma cor fixa de tema remanescente fora das exceções documentadas.
  - A marca "UM" atual é preservada no cabeçalho e no login; o `favicon.png` continua só como ícone da aba.
  - O botão de login mantém o azul oficial do Discord nos dois temas.
  - Nada de lógica de negócio, API ou copy alterada.

---

## 13. Fora de escopo

- Alterações em APIs, banco, upload, permissões ou cron.
- Novos textos, mudança do aviso atual do modal de upload, tradução ou reescrita de mensagens.
- Fontes web, bibliotecas de UI, ícones novos (manter `react-icons/fi` + `FaDiscord`).
- Álbuns, favoritos, filtros, edição de imagem, zoom, reconhecimento facial.
- Papel de parede, temas personalizados além de claro/escuro/sistema.

---

## 14. Decisões confirmadas

- **Badges de cargo:** mantidos como estão — UpperClutch azul (`#1D4ED8` sobre `#EAF2FF`) e Jorge amarelo (`#6B4F00` sobre `#FFF2B8`) no tema claro; no escuro, mesmo matiz em pares adaptados (seção 3.6). Os valores do tema claro não mudam e os testes atuais continuam válidos.
- **Botão "Entrar com Discord":** mantém o azul oficial do Discord (`#5865F2`, hover `#4752C4`, texto/ícone brancos) nos dois temas.
- **Toggle de tema:** alternância simples entre claro e escuro; preferência inicial segue o sistema enquanto o usuário não escolher; sem menu de três opções.
- **Logo/marca:** manter o bloco "UM" atual no cabeçalho e no login por enquanto. O `favicon.png` segue apenas como ícone da aba e como referência da cor vermelha. A troca pelo ícone como marca fica para uma fase futura.
