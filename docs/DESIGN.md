# Identidade visual e design system

O sistema precisa parecer a Refrigeração Castro, não um painel genérico. A referência é a fachada da loja em Mogi Mirim: letreiro prateado em relevo sobre parede azul, com o mascote segurando a chave inglesa formando o "R" de Refrigeração.

## 1. Marca

### Logo

O arquivo atual (`assets/logo.png`) é uma foto do letreiro. O primeiro trabalho de design é redesenhá-lo em vetor (SVG), fiel ao original:

* **Logo completo horizontal**: mascote + "EFRIGERAÇÃO" sobre "CASTRO", como na fachada.
* **Símbolo**: só o mascote com a chave, para favicon, ícone do app instalado, avatar de redes e marcador do mapa.
* **Versões**: prata com relevo sobre azul (uso principal, cabeçalho e hero), azul sobre branco, branco chapado, monocromático para impressão de etiquetas.
* **Área de respiro** igual à altura da letra "C" de CASTRO; tamanho mínimo de 120 px de largura para o logo completo e 24 px para o símbolo.

Não existe arquivo original (Q1). O redesenho é gerado por código em `packages/brand/scripts/build-logo.mjs` (`pnpm --filter @rc/brand logo`): as letras vêm dos contornos da Montserrat (Black em CASTRO, ExtraBold em EFRIGERAÇÃO, licença OFL), o "R" é o glifo real enxertado no tronco do mascote, e o "A" é desenhado para que o mascote fique de pé sobre as pernas da letra. O script grava os SVGs em `apps/web/public/brand/`, as versões `currentColor` em `apps/web/app/assets/brand/` e os ícones PNG (favicon, Apple, PWA e maskable).

### Cores

Extraídas da foto da fachada e ajustadas para contraste AA.

| Token | Valor | Uso |
|---|---|---|
| `castro-blue-900` | `#0E2E52` | Fundo do rodapé, modo escuro |
| `castro-blue-700` | `#184E86` | **Cor principal**: cabeçalho, botões primários, links |
| `castro-blue-500` | `#2A6DB5` | Hover, destaques |
| `castro-blue-100` | `#DCE8F6` | Fundos suaves, seleção |
| `steel-300` | `#C8CCD2` | Prata do letreiro: bordas, ícones sobre azul, relevo do logo |
| `steel-600` | `#5B6470` | Texto secundário |
| `ink-900` | `#14181F` | Texto principal |
| `frost-400` | `#38BDF8` | Acento "gelo": foco, indicadores, detalhes de ilustração (frio) |
| `success-600` | `#15803D` | Concluído, disponível, retirado |
| `warning-500` | `#F59E0B` | Aguardando, estoque baixo |
| `danger-600` | `#DC2626` | Cancelado, erro, exclusão |

O amarelo `#fcba03` do protótipo é aposentado: não está na fachada. Cada estado de pedido, solicitação e orçamento tem cor e ícone fixos, usados em todo o sistema (badge de estado).

#### Papéis de cor (tema claro e escuro)

A paleta acima é a matéria prima; as telas usam só os papéis semânticos abaixo (variáveis `--rc-*`, classes como `bg-surface` e `text-text-muted`). O teste `contrast.test.ts` garante AA para cada par de texto e fundo nos dois temas.

| Papel | Claro | Escuro | Uso |
|---|---|---|---|
| `bg` | `#F7F8FA` | `#0B1626` | Fundo da página; no escuro um azul marinho menos saturado, mais calmo |
| `surface` | `#FFFFFF` | `#111F33` | Cards, listas agrupadas, barras |
| `surface-raised` | `#FFFFFF` | `#17263D` | Menus, folhas e diálogos |
| `surface-sunken` | `#F0F2F5` | `#0D1A2B` | Produto sem foto, fundo do controle segmentado, esqueletos |
| `border` | `#E4E7EB` | `#1F3049` | Linhas finas; poucas e leves |
| `primary` | `#184E86` | `#2A6DB5` | Botão principal. No escuro é um azul cheio com texto branco (5,3:1), não mais o azul claro que parecia desativado |
| `on-primary` | `#FFFFFF` | `#FFFFFF` | Texto sobre `primary` |
| `link` | `#184E86` | `#86ADDD` | Links e botões secundários |
| `badge` / `on-badge` | `#0369A1` / branco | `#7DD3FC` / `#0B1626` | Contador de notificações: informa sem alarmar |
| `sidebar` / `on-sidebar` | `#0E2E52` / branco | `#0D1A2B` / `#F6F7F9` | Barra lateral chapada, sem o degradê de altura inteira |

Regra: vermelho (`danger`) só para ações destrutivas e erros. Âmbar só como fundo suave (`warning-soft`) com texto `on-warning-soft`, nunca `#F59E0B` como cor de texto.

### Tipografia

* **Títulos**: Archivo (peso 800, largura expandida), que lembra as letras largas e pesadas do letreiro.
* **Texto e interface**: Inter (400, 500, 600), números tabulares em preços e tabelas.
* Fontes auto hospedadas, subconjunto latino, `font-display: swap`.
* Archivo 800 só no destaque (hero, 404) e no título da página; títulos de seção usam Inter 600, mais leve dentro dos cards.

#### Escala de tipos

Cada papel vira uma classe do Tailwind (`text-h1`, `text-h2`, `text-body`) com tamanho e entrelinha.

| Token | Tamanho / entrelinha | Peso | Uso |
|---|---|---|---|
| `text-display` | `clamp(2rem, 1.4rem + 2.4vw, 3rem)` / 1,05 | Archivo 800 | Hero da home, 404 |
| `text-h1` | `clamp(1.5rem, 1.3rem + 0.8vw, 1.875rem)` / 1,15 | Archivo 800 | Título da página (um por tela) |
| `text-h2` | 1,125rem / 1,4 | Inter 600 | Títulos de seção e de card |
| `text-body` | `clamp(1rem, 0.96rem + 0.18vw, 1.0625rem)` / 1,55 | Inter 400 | Texto corrido |
| `text-sm` | 0,875rem / 1,45 | Inter 400 ou 500 | Detalhes, ajuda, datas |
| `text-xs` | 0,75rem / 1,35 | Inter 600 | Selos, etiquetas |
| `text-nav` | 0,75rem / 1,2 | Inter 600 | Rótulos da barra inferior |

Todo preço usa a utilidade `rc-money` (números tabulares e sem quebra de linha), para "R$ 179,80" nunca partir em duas linhas.

### Elementos gráficos

* Superfícies com o azul da parede e um leve relevo prateado nos títulos de destaque (efeito do letreiro, só em hero e cabeçalho).
* Linhas de "ar frio" (curvas finas em `frost-400`) como detalhe decorativo de seções.
* Ícones de linha (Lucide), traço de 1,75 px, cantos arredondados.
* Fotos reais da loja, da equipe e de serviços sempre que possível (Q1); ilustrações apenas em estados vazios.

### Voz e tom

Próxima, direta e confiável, como o atendimento de balcão de uma loja de bairro que conhece o cliente pelo nome. Frases curtas, verbos no imperativo nos botões ("Pedir orçamento", "Agendar visita"), sem jargão técnico para o cliente. Erros dizem o que aconteceu e o que fazer. Exemplos:

* Vazio: "Nenhum pedido por aqui ainda. Que tal dar uma olhada nos produtos?"
* Sucesso: "Pronto! Recebemos sua solicitação. A gente responde em até 1 dia útil."
* Erro: "Não conseguimos salvar agora. Confira sua conexão e tente de novo."

### Guia de microcopy

Regras que valem para toda a interface:

* Fale com a pessoa, na segunda pessoa e no presente: "Seu pedido está pronto para retirada".
* Botões começam com verbo e dizem o que acontece: "Salvar alterações", "Excluir produto", nunca só "OK" ou "Sim".
* Erros explicam o que houve e o próximo passo, sem culpar a pessoa e sem código técnico.
* Datas em `dd/mm/aaaa`, horas em `14:20`, dinheiro como `R$ 1.234,56`.
* Um toque do ofício é bem vindo nos momentos leves (vazio, 404), nunca em erros que custam dinheiro ou tempo do cliente.

| Situação | Como escrever | Exemplos |
|---|---|---|
| Sucesso | Confirme o que aconteceu e diga o que vem depois. Ofereça "Desfazer" quando a ação for reversível. | "Pronto! Recebemos sua solicitação. A gente responde em até 1 dia útil." · "Produto excluído." com o botão Desfazer |
| Erro | O que deu errado e o que fazer agora, em uma ou duas frases. | "Não conseguimos salvar agora. Confira sua conexão e tente de novo." · "Esse email já tem conta. Quer entrar ou recuperar a senha?" |
| Erro em campo | Diga como acertar, com um exemplo quando ajudar. | "Digite um email válido, como nome@exemplo.com." · "CPF incompleto: faltam 2 números." |
| Vazio | Explique por que está vazio e convide para a próxima ação. | "Nenhum pedido por aqui ainda. Que tal dar uma olhada nos produtos?" · "Nenhum agendamento. Quando você pedir uma visita, ela aparece aqui." |
| Confirmação de exclusão | O título é a pergunta com o objeto; o texto diz a consequência; o botão repete o verbo. | Título "Excluir este produto?", texto "Ele some do catálogo na hora. Pedidos antigos continuam com o histórico.", botões "Cancelar" e "Excluir produto" |
| Carregando | Diga o que está carregando; prefira esqueletos a telas em branco. | "Carregando pedidos…" · "Preparando as fotos…" · "Enviando fotos 64%" |
| Sem permissão | Sem tom de acusação, aponte quem pode ajudar; para quem já é da equipe, diga que a tela não faz parte do papel dela. | Visitante ou cliente: "Esta porta é só para a equipe. Se acha que deveria ter acesso, fale com o gerente da loja." Equipe: "Esta tela não faz parte do seu acesso. Se precisar dela, fale com o super usuário da loja." |
| Sem conexão | Diga o que verificar e que dá para tentar de novo. | "Parece que a internet caiu. Confira a rede sem fio ou os dados móveis." |
| Página não encontrada | Leve, com caminho de volta. | "Procuramos em todas as prateleiras e não achamos esta página." |

## 2. Design system

Tokens em `packages/design-tokens` (fonte única) geram as variáveis CSS do Tailwind CSS v4 e as cores dos emails. Componentes em `apps/web/app/components/base` (usados como `BaseButton`, `BaseTextField` e assim por diante), construídos com as classes semânticas geradas pelos tokens (`bg-surface`, `text-text-muted`, `bg-primary`, `ring-focus`) e sobre primitivas acessíveis da Reka UI onde o teclado e o leitor de tela pedem (diálogo, menu, combobox, abas, caixa de seleção e interruptor). Ícones da Lucide. Os componentes da marca ficam em `apps/web/app/components` (`AppLogo`, `WhatsAppButton`, `ThemeToggle`, `FrostLines`) e as ilustrações dos estados vazios e de erro em `components/illustration`.

### Guia vivo em `/design`

A documentação dos componentes é a página `/design` do próprio site, e não o Storybook. Ela mostra cada componente em todos os estados (padrão, foco, erro, desativado, carregando, vazio), nos dois temas, e traz a prévia da área logada para cada papel em `/design/area?papel=MANAGER`. A escolha tem três motivos:

* **Mais leve**: nenhuma ferramenta a mais para instalar, configurar e manter em dia com o Nuxt e o Tailwind.
* **Roda dentro do Nuxt**: os componentes aparecem com as mesmas fontes, tokens, rotas e importações automáticas da aplicação, sem adaptadores.
* **Testada de verdade**: a página é coberta pelos testes de componente, pelos E2E nos três dispositivos, pelo axe nos temas claro e escuro e pelas capturas visuais (`@visual`).

A página não é indexada (`robots: noindex`).

| Grupo | Componentes |
|---|---|
| Ações | Botão (primário, secundário, fantasma, perigo; tamanhos; carregando), botão de ícone, menu de ações |
| Formulários | Campo de texto, área de texto, senha com mostrar e força, select com busca, data e período, upload de fotos com prévia e câmera no celular, máscaras de CPF, CNPJ, telefone, CEP e dinheiro, mensagens de erro em linha, formulários longos em etapas no celular (`useFormSteps` e `FormStepNav`: passo atual, botão por etapa, foco no título da etapa e volta para a etapa do primeiro erro); assistentes em etapas em qualquer tela com `always` (Agendar visita e Pedir orçamento: tocar no serviço já avança, "Continuar" fica preso embaixo no celular) |
| Exibição | Card, card de produto, badge de estado, avatar, linha do tempo, galeria com zoom e gesto de deslizar, tabela responsiva (vira linhas agrupadas no celular), descrição em pares |
| Feedback | Toast com desfazer, alerta, diálogo de confirmação, esqueleto, estado vazio, barra de progresso |
| Navegação | Cabeçalho público, barra lateral, trilho, barra inferior, abas, controle segmentado, migalhas, paginação, busca global da equipe |
| Padrões de tela | Cabeçalho de página, busca com filtros, linhas agrupadas, indicadores, barra de ação fixa, esqueletos prontos, vazio com ícone, produto sem foto |
| Agenda | Visões de mês, semana, dia e lista; cartão de serviço colorido por técnico; arrastar e soltar no desktop |

### Componentes de padrão de tela

Peças para montar telas mais leves: menos caixas, um título por página e a ação principal sempre ao alcance. Todas aparecem em `/design`, na seção "Padrões de tela".

| Componente | Para que serve |
|---|---|
| `BasePageHeader` | Topo da tela: voltar, título (`h1`), estado, descrição, uma ação principal e um menu com as demais. Substitui os cabeçalhos montados à mão nas telas de detalhe |
| `BaseFilterBar` | Busca na largura toda e os filtros da lista. No celular os filtros (e a ordenação) ficam numa folha atrás do botão "Filtros", que mostra quantos estão ativos; do tablet em diante ficam numa linha. Listas sem busca por texto (auditoria) usam `searchable` falso e ficam só com o botão; o slot `action` põe a ação principal da lista na linha da busca |
| `BaseListGroup` e `BaseListRow` | Linhas agrupadas numa superfície só, separadas por linhas finas: ícone ou foto, título, uma linha de detalhe, valor ou selo à direita e seta quando a linha é um link. Com `wrap`, nomes longos (produtos no balcão) quebram em até duas linhas e a linha de detalhe aparece inteira (data da visita no celular). O slot `body` traz linhas extras sob o detalhe, o slot `expanded` faz a linha abrir como um `details` (auditoria), `ordered` numera a lista (categorias) e `list-label` dá nome à lista para leitores de tela. Substituem os cards de chave e valor |
| `BaseStatTile` | Indicador compacto: valor de 24 px sobre rótulo de 13 px. Zero fica apagado; valor acima de zero ganha a cor do tom |
| `BaseStickyBar` | Ação principal presa embaixo no celular, acima da barra inferior (total e "Confirmar venda", "Finalizar atendimento", "Continuar"). Do tablet em diante fica no fim do conteúdo |
| `BaseSegmented` | Uma escolha entre poucas visões do mesmo conteúdo ("Em análise · Para retirada · Todos"). É um grupo de rádio, então as setas trocam a escolha |
| `ProductsPlaceholder` | Produto sem foto: fundo suave com o ícone da categoria num círculo e, quando cabe, o aviso "Sem foto ainda", nos dois temas. Nunca imita uma foto; nada de foto de banco de imagens no lugar da foto real. O `CatalogProductImage` usa sozinho quando falta a foto, e a foto enviada pela equipe entra no lugar na hora |

Mudanças nos componentes que já existiam:

* `BaseButton`: principal chapado; secundário com fundo transparente e borda `border`; carregando mantém a largura e o nome acessível.
* `BaseCard`: sem sombra e sem linha sob o cabeçalho; a linha volta com `divided`. Título em Inter 600 (`text-h2`).
* `BaseEmptyState`: aceita `icon` no lugar da ilustração e o slot `next` para o próximo item ("Próxima visita: domingo, 20/12"). Sempre ofereça uma próxima ação.
* `BaseSkeleton`: presets `list`, `detail` e `stats`.
* `BaseResponsiveTable`: no celular cada registro vira uma linha agrupada. A primeira coluna é o título; as colunas com `phone: 'trailing'` ficam à direita, as com `phone: 'hidden'` somem e as demais dividem uma linha de detalhe. Com `linked`, o link do título cobre a linha toda e aparece a seta.
* `LayoutNotificationBell`: contador pequeno na cor `badge`, até "9+", afastado para o sino continuar visível.

## 3. Layouts responsivos

| | Celular (até 767 px) | Tablet (768 a 1023 px) | Desktop (1024 px ou mais) |
|---|---|---|---|
| Site público | Cabeçalho compacto com menu em gaveta, botão flutuante de WhatsApp, catálogo em 2 colunas | Catálogo em 3 colunas | Cabeçalho completo, catálogo em 4 colunas com filtros laterais |
| Área do cliente | Barra inferior: Início, Produtos, Pedidos, Carrinho e Mais (Agendamentos, Orçamentos, Perfil); no celular, Pedidos troca entre pedidos, agendamentos e orçamentos | Trilho lateral com ícones | Barra lateral com rótulos |
| Área da equipe | Barra inferior com as 4 ações do papel e menu "Mais"; formulários em tela cheia | Trilho lateral; listas e detalhe lado a lado | Barra lateral, painel em grade, listas com detalhe lateral |
| Agenda | Lista do dia com deslizar entre dias | Semana | Mês, semana e dia |
| Tabelas | Cards empilhados | Tabela com colunas prioritárias | Tabela completa |
| Toasts | No topo, sobre o cabeçalho, para nunca cobrir a barra inferior nem os botões do formulário | Canto inferior direito | Canto inferior direito |

Moldura da área logada:

* Enquanto a sessão é restaurada, as páginas da área mostram a moldura (barra lateral ou inferior, cabeçalho e blocos de esqueleto) em vez de uma tela em branco (`app/spa-loading-template.html`).
* Quem está logado vê o carrinho e o fechamento do pedido dentro da área, com a barra inferior; visitantes continuam no site público.
* Se a API não responde ao restaurar a sessão (sem sinal ou erro do servidor), aparece a página de erro com "Tentar de novo", nunca a tela de entrar. A sessão só termina quando a API a recusa.
* Títulos longos do cabeçalho quebram em até duas linhas no celular em vez de serem cortados.

Regras gerais: mobile first; contêiner máximo de 1280 px; espaçamento em múltiplos de 4 px; alvos de toque de 44 px; respeito a `prefers-reduced-motion` e às áreas seguras do iPhone.

### Espaçamento, raio e elevação

Os tokens de ritmo mudam com o dispositivo e ficam em variáveis CSS geradas pelo pacote de tokens:

| Variável | Celular | Tablet | Desktop | Uso |
|---|---|---|---|---|
| `--rc-page-x` | 16 px | 24 px | 32 px | Margem lateral da página (`rc-container`) |
| `--rc-card-p` | 16 px | 16 px | 20 px | Respiro interno dos cards |
| `--rc-section-gap` | 24 px | 24 px | 32 px | Distância entre seções de uma tela |
| `--rc-row-min` | 56 px | 56 px | 56 px | Altura mínima de uma linha de lista |
| `--rc-bottom-nav-h` | 61 px | | | Altura da barra inferior, para a barra de ação fixa ficar logo acima |

Entre elementos de um bloco, use os passos 8, 12, 16, 24 e 32 px.

* **Raio**: `sm` 6 px, `md` 10 px (controles e botões), `lg` 12 px (cards), `xl` 20 px (folhas e diálogos), `full`.
* **Elevação**: card tem só borda, sem sombra. `shadow-md` só em menus e toasts; `shadow-lg` só em diálogos e folhas. Botão principal é chapado, sem brilho interno.
* **Toque**: botões pequenos ganham 40 px de altura em telas de toque (`pointer: coarse`); todo alvo continua com pelo menos 44 px de área.
* **Movimento**: 120, 200 e 320 ms com a curva `cubic-bezier(0.2, 0.8, 0.2, 1)`; cards e linhas encolhem um pouco ao toque (`active:scale`); esqueletos só aparecem depois de 300 ms, para carregamentos rápidos não piscarem.

## 4. Mapa de telas

### Público
Início · Produtos (catálogo) · Produto · Serviços · Orçamento e agendamento (chamada para entrar) · Sobre · Contato e localização · Política de privacidade · Entrar · Criar conta · Esqueci minha senha · Definir senha (convite e recuperação)

### Cliente
Carrinho (com o fechamento do pedido na mesma tela) · Meus pedidos · Pedido · Solicitar agendamento · Meus agendamentos · Agendamento (com conversa) · Solicitar orçamento · Meus orçamentos · Orçamento · Perfil · Privacidade · Notificações

### Colaborador
Hoje (agenda do dia) · Agenda · Serviço (com finalizar) · Venda no balcão · Clientes · Notificações · Perfil

### Gerente e Super usuário
Painel · Pedidos · Venda no balcão · Solicitações · Orçamentos · Agenda da equipe · Aprovações · Produtos · Produto (editar, fotos, estoque) · Clientes · Colaboradores · Notificações · Perfil

### Somente Super usuário
Gerentes · Categorias · Tipos de reparo · Configurações da loja · Auditoria

## 5. Emails

Templates responsivos com a marca (cabeçalho azul com o logo prateado, rodapé com endereço, telefone e WhatsApp), versão em texto puro, testados nos principais clientes de email. Um template por evento descrito nos casos de uso.
