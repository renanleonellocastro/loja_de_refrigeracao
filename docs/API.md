# API REST

A API é o produto: o site usa exatamente a mesma API pública que qualquer outro cliente usaria. A especificação OpenAPI 3.1 é gerada do código e publicada em `/api/v1/openapi.json`, com documentação navegável em `/api/docs`.

## 1. Convenções

| Tema | Regra |
|---|---|
| Base | `/api/v1`. Mudança incompatível cria `/api/v2`; campos novos não quebram clientes. |
| Recursos | Substantivos no plural em inglês (`/products`, `/orders`); sub recursos para composição (`/products/{id}/images`); ações de estado como sub recurso no singular (`POST /orders/{id}/cancellation`). |
| Recursos do usuário logado | Prefixo `/me` (`/me`, `/me/cart`, `/me/orders`). |
| Verbos | `GET` lê, `POST` cria ou dispara ação, `PATCH` altera parcialmente (JSON Merge Patch), `PUT` substitui coleções ordenadas, `DELETE` remove. |
| Formato | JSON, campos em `camelCase`, datas em ISO 8601 com fuso, dinheiro em centavos inteiros (`priceCents`), ids como inteiros. |
| Criação | `201 Created` com cabeçalho `Location` e o recurso no corpo. |
| Ação sem corpo de resposta | `204 No Content`. |
| Paginação | `?page=1&pageSize=20` (máximo 100) com resposta `{ "data": [...], "meta": { "page", "pageSize", "total" } }`; listas operacionais grandes aceitam `?cursor=`. |
| Filtros e ordenação | Parâmetros com o nome do campo (`?categoryId=2&condition=USED`), busca livre em `?q=`, ordenação em `?sort=-createdAt,name`. Parâmetros numéricos (ids, preços, página) aceitam só dígitos decimais: vazio (`?minPriceCents=`), `1e3` ou `0x1` respondem `422`. |
| Concorrência | Recursos editáveis por várias pessoas (produto, serviço na agenda) devolvem `ETag`; `PATCH` exige `If-Match` e responde `412` se o recurso mudou. |
| Idempotência | `POST /orders`, `POST /counter-sales`, `POST /service-requests`, `POST /quotes` e `POST /appointments/{id}/report` aceitam `Idempotency-Key`; repetir a chave devolve a mesma resposta, e a mesma chave em outro endereço ou com outros dados é recusada (`422`). |
| Erros | `application/problem+json` (RFC 9457) com `type`, `title`, `status`, `detail`, `instance`, `requestId` e, em validação, `errors: [{ "path", "message" }]` com mensagens em português. |
| Autenticação | `Authorization: Bearer <token de acesso>`. |
| Limites | Cabeçalhos `RateLimit` e `Retry-After` quando aplicável. |

### Códigos de estado usados

`200`, `201`, `204`, `304`, `400` (JSON inválido), `401` (sem autenticação), `403` (sem permissão), `404` (não existe ou não é visível para o usuário), `409` (conflito de estado ou de estoque), `412` (`If-Match` desatualizado), `413` (arquivo grande demais), `415` (tipo de arquivo não aceito), `422` (validação), `428` (`If-Match` ausente), `429` (limite de taxa), `500`.

Recurso de outro cliente responde `404`, não `403`, para não revelar existência.

### Exemplo de erro

```json
{
  "type": "https://refrigeracaocastro.com.br/problems/insufficient-stock",
  "title": "Estoque insuficiente",
  "status": 409,
  "detail": "Alguns itens não têm a quantidade pedida disponível.",
  "instance": "/api/v1/orders",
  "requestId": "01J9Z6V9F4QK3",
  "items": [{ "productId": 12, "requested": 3, "available": 1 }]
}
```

## 2. Catálogo de endpoints

### Autenticação e conta

| Método e caminho | Descrição | Acesso |
|---|---|---|
| `POST /auth/sessions` | Entrar | público |
| `POST /auth/sessions/refresh` | Renovar token | cookie de refresh |
| `DELETE /auth/sessions/current` | Sair | logado |
| `POST /auth/password-resets` | Pedir link de recuperação | público |
| `POST /auth/password-resets/{token}` | Definir nova senha | público com token |
| `POST /auth/invitations/{token}` | Aceitar convite e definir senha | público com token |
| `POST /auth/email-verifications/{token}` | Confirmar novo email | público com token |
| `GET /me` | Meu perfil | logado |
| `PATCH /me` | Editar perfil | logado |
| `PUT /me/password` | Trocar senha | logado |
| `GET /me/data-export` | Exportar meus dados (LGPD) | cliente |
| `DELETE /me` | Excluir minha conta | cliente |

### Usuários

| Método e caminho | Descrição | Acesso |
|---|---|---|
| `POST /customers` | Autocadastro de cliente | público |
| `POST /users` | Cadastro pela equipe com `role` (cliente com convite, colaborador, gerente) | gerente para cliente; super para equipe |
| `GET /users?role=&q=` | Listar e buscar | colaborador (clientes), gerente (clientes e colaboradores), super (todos) |
| `GET /users/{id}` | Detalhes com a atividade recente (`UserWithActivity`): para clientes, `recentOrders` e `recentServiceRequests` (5 mais recentes de cada, preenchidos só para quem gerencia pedidos e solicitações); para colaboradores, `recentAppointments` (5 atendimentos mais recentes por horário). Listas que não se aplicam vêm vazias | conforme matriz |
| `PATCH /users/{id}` | Editar | super |
| `DELETE /users/{id}` | Excluir com anonimização | super |
| `GET /addresses/lookup?cep=` | Consulta de CEP (ViaCEP com cache) | público, com limite de taxa |

### Catálogo e estoque

| Método e caminho | Descrição | Acesso |
|---|---|---|
| `GET /categories` | Listar com a quantidade de produtos não arquivados, por posição e nome | público |
| `POST /categories`, `PATCH /categories/{id}` | Cadastrar e renomear | super |
| `DELETE /categories/{id}?moveTo=` | Excluir; com produtos responde `409` (`category-in-use`) a menos que `moveTo` indique a categoria que recebe os produtos | super |
| `PUT /categories/order` | Reordenar (todas as categorias, uma vez cada) | super |
| `GET /products?q=&categoryId=&condition=&brand=&minPriceCents=&maxPriceCents=&available=&sort=&page=&pageSize=` | Catálogo; `sort` aceita `relevance`, `name`, `newest`, `priceAsc`, `priceDesc` (padrão: relevância com `q`, mais novos sem) | público |
| `GET /products/facets` | Contagens por marca, categoria, condição, disponibilidade e faixa de preço; cada faceta ignora o próprio filtro | público |
| `GET /products/{id}` | Detalhes por id ou slug, com `ETag` | público |
| `POST /products` | Cadastrar (estoque inicial vira uma entrada no histórico) | gerente |
| `PATCH /products/{id}` | Editar (com `If-Match`; o slug não muda) | gerente |
| `DELETE /products/{id}` | Excluir ou arquivar: `{ "result": "archived" }` quando já foi vendido, `{ "result": "deleted" }` caso contrário | super |
| `POST /products/{id}/unarchive` | Desarquivar | super |
| `POST /products/{id}/images` | Enviar fotos (multipart, até 10 por envio e 20 por produto) | gerente |
| `PUT /products/{id}/images/order` | Ordenar e escolher capa | gerente |
| `DELETE /products/{id}/images/{imageId}` | Remover foto (a próxima vira capa se a capa sair) | gerente |
| `GET /products/{id}/stock-movements` | Histórico de estoque | gerente |
| `POST /products/{id}/stock-movements` | Entrada, ajuste ou perda | gerente |

A busca do catálogo ignora acentos e maiúsculas (coluna `search_text` com nome, marca, modelo e categoria normalizados) e tolera erros de digitação com `word_similarity` do `pg_trgm`: cada palavra digitada precisa aparecer no produto, exatamente ou com semelhança mínima de 0,5. Produtos arquivados só aparecem para gerente e super usuário com `includeArchived=true`.

### Carrinho, pedidos e balcão

| Método e caminho | Descrição | Acesso |
|---|---|---|
| `GET /me/cart` | Ver carrinho | logado |
| `PUT /me/cart/items/{productId}` | Definir quantidade de um item | logado |
| `DELETE /me/cart/items/{productId}` | Remover item | logado |
| `POST /me/cart/merge` | Unir carrinho do visitante | logado |
| `POST /orders` | Fechar pedido do carrinho (ou em nome de cliente, para a equipe) | logado |
| `GET /me/orders` | Meus pedidos | logado |
| `GET /orders?status=&q=&from=&to=` | Fila de pedidos | gerente |
| `GET /orders/{id}` | Detalhes com linha do tempo | dono ou gerente |
| `POST /orders/{id}/ready-for-pickup` | Marcar pronto para retirada | gerente |
| `POST /orders/{id}/pickup` | Marcar retirado | gerente |
| `POST /orders/{id}/cancellation` | Cancelar com motivo | dono em análise, gerente |
| `GET /orders/{id}/label` | Etiqueta de separação (PDF) | gerente |
| `POST /counter-sales` | Venda no balcão | colaborador |

### Serviços

| Método e caminho | Descrição | Acesso |
|---|---|---|
| `GET /service-types` | Listar tipos | público |
| `GET /service-types/{id}` | Detalhes | público |
| `POST /service-types`, `PATCH /service-types/{id}`, `DELETE /service-types/{id}` | Gerenciar | super |
| `POST /service-requests` | Solicitar agendamento (JSON, com `Idempotency-Key`); datas de visita de amanhã até 60 dias, fora dos feriados de `/holidays` (422 `invalid-window`) | cliente; equipe em nome de cliente |
| `POST /service-requests/{id}/photos` | Enviar fotos do problema (multipart, até 6) | dono enquanto aberta, gerente |
| `GET /service-requests?status=&q=` | Solicitações visíveis: as suas (cliente), as atribuídas (colaborador), todas (gerente; `q` busca cliente ou número) | logado conforme matriz |
| `GET /service-requests/facets?q=` | Contagem por estado (todos os estados, mesmo com zero, e o total) das solicitações visíveis, com a mesma visibilidade e busca da listagem; ignora o filtro de estado | logado conforme matriz |
| `GET /service-requests/{id}` | Detalhes | dono, gerente, colaborador atribuído |
| `GET /service-requests/{id}/messages`, `POST /service-requests/{id}/messages` | Conversa | dono e gerente |
| `POST /service-requests/{id}/approval` | Aprovar | gerente |
| `POST /service-requests/{id}/rejection` | Recusar com motivo | gerente |
| `POST /service-requests/{id}/cancellation` | Cancelar | dono (até a véspera), gerente |
| `GET /appointments?from=&to=&employeeId=` | Agenda | colaborador (próprios), gerente |
| `POST /appointments` | Cadastrar serviço na agenda | gerente |
| `PATCH /appointments/{id}` | Alterar (com `If-Match`) | gerente |
| `DELETE /appointments/{id}` | Excluir da agenda | super |
| `POST /appointments/{id}/report` | Finalizar serviço (JSON, com `Idempotency-Key`; fotos em seguida em `/report/photos`) | colaborador atribuído |
| `POST /appointments/{id}/report/approval` | Aprovar finalização com `amountCents` | gerente |
| `POST /appointments/{id}/report/rework` | Devolver para ajuste | gerente |
| `GET /employees/availability?from=&to=` | Disponibilidade dos colaboradores | gerente |

### Orçamentos

| Método e caminho | Descrição | Acesso |
|---|---|---|
| `POST /quotes` | Solicitar (JSON, com `Idempotency-Key`) | cliente; gerente em nome de cliente (`customerId`) |
| `POST /quotes/{id}/photos` | Enviar fotos (multipart, até 6) | dono enquanto solicitado, gerente enquanto aberto |
| `GET /quotes?status=&q=` | Orçamentos visíveis: os seus (cliente), todos (gerente; `q` busca cliente ou número) | cliente, gerente |
| `GET /quotes/{id}` | Detalhes com fotos, valor, validade e `canAccept`, `canDecline`, `canCancel` de quem pergunta | dono, gerente |
| `GET /quotes/{id}/messages`, `POST /quotes/{id}/messages` | Conversa enquanto aberto | dono e gerente |
| `POST /quotes/{id}/answer` | Responder com `amountCents`, `validityDays` (1 a 90, contados em São Paulo), `included` e `notes` | gerente |
| `POST /quotes/{id}/acceptance` | Aceitar até o último dia da validade, com `windows` e `address` como em `POST /service-requests`; cria a solicitação de agendamento na mesma transação e devolve `serviceRequestId` | dono |
| `POST /quotes/{id}/decline` | Recusar com motivo opcional | dono |
| `POST /quotes/{id}/cancellation` | Cancelar com motivo opcional | dono enquanto solicitado, gerente enquanto aberto |

Orçamentos respondidos vencem sozinhos: o worker roda `expireQuotes` a cada hora e marca como vencidos os que passaram do último dia de validade no horário de São Paulo, avisando o cliente e a gerência.

### Painel, notificações e administração

| Método e caminho | Descrição | Acesso |
|---|---|---|
| `GET /dashboard` | Indicadores conforme o papel | colaborador, gerente |
| `GET /me/notifications?unread=` | Notificações | logado |
| `POST /me/notifications/{id}/read`, `POST /me/notifications/read-all` | Marcar como lidas | logado |
| `GET /store` | Dados públicos da loja (endereço, horários, contatos) | público |
| `GET /store/settings` | Configurações completas (inclui emails de aviso e estoque mínimo padrão) | super |
| `PATCH /store` | Configurar a loja | super |
| `GET /holidays` | Feriados de hoje em diante (`date` AAAA-MM-DD e `name` opcional), dias em que a loja fecha | público |
| `POST /holidays`, `PATCH /holidays/{id}`, `DELETE /holidays/{id}` | Manter a lista de feriados; dia repetido responde 409 `holiday-date-taken`; `name` nulo apaga o nome | gerente |
| `GET /audit-logs` | Auditoria | super |
| `GET /health`, `GET /ready` | Saúde do processo e das dependências | público (fora de `/api/v1`) |

## 3. Migração das rotas antigas

As rotas do protótipo (`/users/login`, `DELETE /users` com corpo, `PATCH /orders/:id` com estado livre etc.) não serão mantidas: não há clientes em produção que dependam delas. A tabela de correspondência fica no PR de remoção do legado.
