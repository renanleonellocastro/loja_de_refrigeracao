# Guia de operação

Como colocar a Refrigeração Castro no ar e mantê-la funcionando: servidor, deploy, rollback, variáveis de ambiente, migrações, backups e restauração, troca de segredos, email, compressão e monitoramento. A produção roda na Oracle Cloud gratuita, numa VM ARM na conta do Eduardo, com entrada pelo Cloudflare Tunnel; a homologação roda numa VM da conta da Aline, só pela Tailscale (ADR 0012, revisão de 17/10/2026). Os scripts valem para qualquer servidor Ubuntu com Docker.

O roteiro da chamada com o Eduardo, em que as contas são criadas, está em [CHAMADA_EDUARDO.md](CHAMADA_EDUARDO.md). Valores ainda desconhecidos aparecem entre `<sinais de menor e maior>`.

## 1. Visão geral

```mermaid
flowchart LR
  Navegador -->|HTTPS| Cloudflare
  Cloudflare -->|túnel de saída| cloudflared
  cloudflared -->|HTTP interno| Caddy
  Caddy -->|/api, /health, /ready| API
  Caddy -->|demais caminhos| Site
  API --> PostgreSQL
  Worker --> PostgreSQL
  Worker -->|SMTP| Brevo
  API --> Arquivos[(Volume de fotos)]
  Cron[cron do servidor] -->|backup diário| R2[(Cloudflare R2)]
  Cron -->|sinais| Healthchecks[Healthchecks.io]
```

| Serviço | Imagem | O que faz |
|---|---|---|
| `cloudflared` | `cloudflare/cloudflared` | só na produção: abre um túnel de saída até a Cloudflare, que cuida do HTTPS público; nenhuma porta fica aberta na VM |
| `caddy` | `caddy:2-alpine` | no servidor, HTTP interno em `127.0.0.1:8080` com `infra/caddy/Caddyfile.tunnel`; fora do túnel, HTTPS automático com Let's Encrypt (`infra/caddy/Caddyfile`). Comprime com zstd e gzip e encaminha `/api/*`, `/health` e `/ready` para a API e o resto para o site |
| `api` | `infra/docker/api.Dockerfile` | API REST em `:3001`; aplica as migrações pendentes ao iniciar |
| `worker` | mesma imagem da API, comando `node dist/worker.js` | envia os emails do outbox, gera as variantes AVIF e WebP das fotos enviadas, vence orçamentos a cada hora e roda as tarefas de retenção de dados uma vez por dia (seção 4.5) |
| `web` | `infra/docker/web.Dockerfile` | site Nuxt renderizado no servidor em `:3000` |
| `postgres` | `postgres:17-alpine` | banco de dados, volume `postgres-data` |

As fotos de produtos e serviços ficam no volume `storage`, montado em `/data/storage` na API e no worker, ou em um serviço S3 compatível (seção 3.1).

## 2. Servidor e deploy

### 2.1 Como o servidor é montado

| Arquivo | Papel |
|---|---|
| `infra/compose.production.yaml` | a stack: PostgreSQL, API, worker, site e Caddy |
| `infra/compose.tunnel.yaml` | camada dos servidores: Caddy só em `127.0.0.1:${CASTRO_HTTP_PORT}` com o `Caddyfile.tunnel`, e o `cloudflared` no perfil `tunnel` (produção) |
| `infra/caddy/Caddyfile.tunnel` | HTTP interno; confia no cabeçalho `Cf-Connecting-Ip` da Cloudflare para que a API veja o IP real do visitante nos limites de tentativas |
| `infra/server/bootstrap.sh` | prepara um Ubuntu do zero com um comando (seção 2.2) |
| `infra/server/deploy.sh` | publica uma versão, com backup antes e volta automática se algo falhar (seção 2.5) |
| `infra/server/backup-cron.sh` | backup diário e teste de restauração mensal, com aviso ao Healthchecks.io (seção 5) |
| `infra/server/watch.sh` | a cada 5 minutos confere o `/ready` e os erros do log (seção 9) |
| `infra/server/secrets.sample.env` | modelo dos valores que só existem depois de criar as contas |
| `.github/workflows/deploy.yml` | deploy automático por tag: homologação e, depois de aprovar, produção (seção 2.3) |

| Ambiente | Onde | Endereço | Entrada |
|---|---|---|---|
| Produção | VM ARM da conta Oracle do Eduardo, máquina `loja` na Tailscale (`tag:loja`) | `https://refrigeracaocastro.com.br` | Cloudflare Tunnel |
| Homologação | VM ARM da conta Oracle da Aline, máquina `homologacao` (`tag:homologacao`) | `https://homologacao.<tailnet>.ts.net` | Tailscale Serve, só para quem está na tailnet |

No servidor tudo fica em `/opt/castro`, do usuário `deploy`: o repositório em `/opt/castro/loja_de_refrigeracao` (no commit da versão que roda), as configurações em `/opt/castro/loja_de_refrigeracao/infra/.env.production` (`chmod 600`, fora do git), as chaves do rclone em `/opt/castro/rclone.env`, os backups em `/opt/castro/backups` e os logs dos scripts em `/opt/castro/logs` (`deploys.log`, `backup.log`, `watch.log`, girados toda semana pelo logrotate). O fuso do servidor é `America/Sao_Paulo`.

Para não repetir o comando longo do Compose, os exemplos abaixo usam um atalho. No servidor, como `deploy`:

```
cd /opt/castro/loja_de_refrigeracao
source infra/server/lib.sh
compose ps            # equivale a docker compose -f infra/compose.production.yaml -f infra/compose.tunnel.yaml --env-file infra/.env.production [--profile tunnel] ps
```

### 2.2 Preparar um servidor (um comando)

A VM nasce pelo Terraform do repositório privado `infra_pessoal`, como a do sistema de tarefas (`contas/renan/tarefas`): Ubuntu 24.04 ARM, nenhuma porta de entrada aberta na rede da Oracle, Tailscale com a tag da máquina. O módulo da loja (`contas/eduardo/loja`, 4 núcleos e 24 GB) e o da homologação ainda precisam ser criados a partir dele. Com a VM no ar, entre pela Tailscale e rode, como root:

```
curl -fsSLo bootstrap.sh https://raw.githubusercontent.com/renanleonellocastro/loja_de_refrigeracao/main/infra/server/bootstrap.sh
less bootstrap.sh
sudo TS_AUTHKEY=<chave da Tailscale, só se a VM ainda não estiver na tailnet> bash bootstrap.sh --role production
```

Na homologação, troque por `--role staging`. O script pode ser rodado quantas vezes for preciso; cada passo só mexe no que falta:

1. pacotes, atualizações de segurança automáticas com reinício às 04:00 e fuso de São Paulo;
2. Docker Engine e Compose do repositório oficial, com rotação dos logs dos containers (driver `local`, 5 arquivos de 20 MB);
3. usuário `deploy`, no grupo `docker`, dono de `/opt/castro`;
4. clone do repositório e o `infra/.env.production` criado a partir do modelo, com `POSTGRES_PASSWORD` e `JWT_SECRET` gerados na hora (um arquivo que já existe é mantido);
5. Tailscale com Tailscale SSH (só com `TS_AUTHKEY`); na homologação, o Tailscale Serve publica o Caddy em HTTPS e o nome da máquina vira o `DOMAIN`;
6. firewall: tudo pela interface `tailscale0`, nada mais de fora além do SSH; com `LOCK_PUBLIC_SSH=1`, o SSH público também fecha (a rede da Oracle já o bloqueia);
7. cron com o backup às 03:30 e o `watch.sh` a cada 5 minutos, e o logrotate dos logs;
8. a stack, pelo `deploy.sh` com o `IMAGE_TAG`, assim que `DOMAIN`, `SMTP_URL`, `IMAGE_TAG` e, na produção, `CLOUDFLARE_TUNNEL_TOKEN` estiverem preenchidos. Enquanto faltar algo, o script diz o que falta e para aqui sem erro.

Para preencher os valores das contas, copie `infra/server/secrets.sample.env` para um arquivo privado fora do repositório, preencha e rode de novo com `--env-file`:

```
sudo bash bootstrap.sh --env-file /home/ubuntu/castro-segredos.env
shred -u /home/ubuntu/castro-segredos.env
```

Cada linha preenchida substitui a mesma variável no `infra/.env.production`; linhas vazias e valores ainda em `<sinais>` são ignorados; as linhas `RCLONE_CONFIG_*` vão para `/opt/castro/rclone.env`. Sem `--role`, o servidor mantém o papel que já tem.

`make bootstrap-test` roda o script duas vezes num container Ubuntu 24.04 descartável e confere usuário, permissões, segredos gerados, firewall, cron, logrotate, a mesclagem do `--env-file` e que a segunda execução não muda nada. O workflow `Preparação do servidor` faz o mesmo em amd64 e arm64 nos pull requests que mexem em `infra/server/`.

### 2.3 Deploy automático por tag

```mermaid
flowchart LR
  Tag[git push da tag v1.2.0] --> Imagens[Imagens Docker: amd64 e arm64 no GHCR]
  Imagens --> Plano{DEPLOY_ENABLED?}
  Plano -->|não| Resumo[só escreve o que falta]
  Plano -->|sim| Homolog[homologacao: deploy.sh v1.2.0]
  Homolog --> Aprovar[aprovação manual no ambiente production]
  Aprovar --> Producao[loja: deploy.sh v1.2.0]
  Producao --> Conferir[GET https://refrigeracaocastro.com.br/ready]
```

1. Crie a tag no `main` verde: `git tag v1.2.0 && git push origin v1.2.0`.
2. O workflow `Imagens Docker` publica as imagens (seção 2.6). Quando termina com sucesso, o workflow `Deploy` começa sozinho.
3. O job `Homologação` entra na tailnet como `tag:ci` e roda, por Tailscale SSH como `deploy`, `infra/server/deploy.sh v1.2.0` na máquina `homologacao`.
4. O job `Produção` espera a aprovação de um revisor do ambiente `production` (Actions, a execução, Review deployments). Antes de aprovar, confira a versão em `https://homologacao.<tailnet>.ts.net`.
5. Aprovado, roda o mesmo na máquina `loja` e confere o `/ready` público.

Pela aba Actions, `Deploy`, Run workflow, dá para publicar qualquer versão já existente no GHCR. `skip_staging` pula a homologação e serve só para voltar uma versão com urgência; a aprovação da produção continua obrigatória.

### 2.4 Ligar o deploy automático

Enquanto a variável `DEPLOY_ENABLED` do repositório não for `true`, o workflow `Deploy` não faz nada além de escrever no resumo o que falta. Para ligar, depois que os dois servidores existirem e tiverem passado pelo `bootstrap.sh`:

1. **Política da Tailscale** (`infra_pessoal/rede/tailscale/policy.hujson`): crie as tags `tag:loja` e `tag:ci` em `tagOwners`, deixe `tag:ci` chegar à porta 22 de `tag:loja` e `tag:homologacao` e acrescente a regra de SSH:

   ```
   {"action": "accept", "src": ["tag:ci"], "dst": ["tag:loja", "tag:homologacao"], "users": ["deploy"]}
   ```

2. **Cliente OAuth da Tailscale**: no painel da Tailscale, Settings, OAuth clients, crie um cliente com o escopo `auth_keys` (escrita) e a tag `tag:ci`.
3. **Segredos do repositório** (Settings, Secrets and variables, Actions, Secrets):

   | Segredo | Valor |
   |---|---|
   | `TS_OAUTH_CLIENT_ID` | Client ID do cliente OAuth |
   | `TS_OAUTH_SECRET` | Client secret do cliente OAuth |

   Nenhuma chave SSH fica no GitHub: quem autoriza o acesso é a política da Tailscale.
4. **Variáveis do repositório** (mesma tela, Variables), só se os nomes forem outros:

   | Variável | Padrão |
   |---|---|
   | `STAGING_HOST` | `homologacao` |
   | `PRODUCTION_HOST` | `loja` |
   | `PRODUCTION_URL` | `https://refrigeracaocastro.com.br` |

5. **Ambientes** (Settings, Environments): `staging` sem proteção e `production` com o Renan como revisor obrigatório e deploy só a partir do `main`. Os dois já foram criados.
6. **Pacotes do GHCR públicos**: depois da primeira tag, em Package settings de `refrigeracao-castro-api` e `refrigeracao-castro-web`, mude a visibilidade para pública; os servidores baixam as imagens sem login.
7. Crie a variável `DEPLOY_ENABLED` com o valor `true` e rode o `Deploy` à mão com a tag mais recente.

Para desligar de novo, mude `DEPLOY_ENABLED` para `false`.

### 2.5 Deploy e rollback à mão

No servidor, como `deploy`:

```
/opt/castro/loja_de_refrigeracao/infra/server/deploy.sh v1.2.0
```

O script:

1. faz um backup da stack que está rodando (seção 5), para poder desfazer uma migração;
2. muda o repositório para a tag (Compose, Caddyfile e scripts daquela versão) e grava `IMAGE_TAG=v1.2.0`;
3. baixa as imagens, recria o que mudou (o Caddy sempre, para ler o Caddyfile novo), espera todos os containers ficarem saudáveis e o `/ready` responder;
4. se qualquer passo falhar, volta sozinho para a versão anterior, registra em `/opt/castro/logs/deploys.log` e termina com erro.

**Rollback** é o mesmo comando com a versão anterior, por exemplo `deploy.sh v1.1.0`, ou o workflow `Deploy` com essa tag. As migrações já aplicadas continuam no banco; quando elas só acrescentam tabelas ou colunas, a versão anterior funciona com o esquema novo. Se não funcionar, restaure o backup que o `deploy.sh` fez antes da versão nova (seção 5, Restaurar na produção). O histórico fica em `/opt/castro/logs/deploys.log`, uma linha por tentativa: `ok`, `failed`, `rolled-back` ou `rollback-failed`.

Fora dos servidores (uma máquina qualquer com Docker, sem túnel), o caminho continua o de sempre: `cp infra/env.production.sample infra/.env.production`, preencher e `docker compose -f infra/compose.production.yaml --env-file infra/.env.production up -d`, com o Caddy pedindo o certificado Let's Encrypt e as portas 80 e 443 abertas. Sem `IMAGE_TAG`, as imagens são construídas no próprio servidor com `up -d --build`.

### 2.6 Imagens publicadas no GHCR

O workflow `.github/workflows/images.yml` constrói as duas imagens de produção para `linux/amd64` e `linux/arm64` (a VM Ampere da Oracle é arm64) e as publica no GitHub Container Registry a cada tag de versão `v*`:

| Imagem | Usada por |
|---|---|
| `ghcr.io/renanleonellocastro/refrigeracao-castro-api` | `api` e `worker` (o worker é a mesma imagem com o comando `node dist/worker.js`) |
| `ghcr.io/renanleonellocastro/refrigeracao-castro-web` | `web` |

Cada imagem recebe duas tags: a da versão (`v1.2.0`) e a do commit (`sha-1a2b3c4`). Não há `latest`: o servidor sempre diz qual versão roda. Pull requests que mexem em `infra/docker/` ou no workflow, e a execução manual pela aba Actions, constroem as duas plataformas sem publicar nada.

Para publicar uma versão, crie e envie a tag (seção 2.3): `git tag v1.2.0 && git push origin v1.2.0`.

Custos no plano gratuito do GitHub: o repositório é público, então os minutos do Actions em runners padrão não são cobrados. O arm64 é construído por emulação (QEMU) no runner amd64; a primeira construção leva bem mais que a amd64, as seguintes reaproveitam o cache do Actions (limite de 10 GB por repositório, o mais antigo sai primeiro). No GHCR, pacotes públicos não têm limite de armazenamento nem de transferência; um pacote privado entra na cota gratuita da conta (500 MB de armazenamento e 1 GB de transferência por mês fora do Actions), que poucas versões das duas imagens em duas plataformas já ocupam. Na primeira publicação o GHCR cria os pacotes como privados: em Package settings de cada um, mude a visibilidade para pública (as imagens não têm segredos; a configuração vem do `.env.production`) ou, se ficarem privadas, apague versões antigas e faça `docker login ghcr.io` no servidor com um token que só lê pacotes.

## 3. Variáveis de ambiente

O modelo de desenvolvimento é `infra/env.sample`; o de produção é `infra/env.production.sample`, do qual o Compose monta as variáveis de cada serviço.

| Variável | Onde | Descrição |
|---|---|---|
| `DOMAIN` | produção | domínio público, por exemplo `refrigeracaocastro.com.br`; vira `APP_ORIGIN` da API e `NUXT_PUBLIC_API_BASE` do site |
| `ACME_EMAIL` | produção | email para os avisos do Let's Encrypt; atrás do túnel não é usado, mas precisa estar preenchido |
| `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD` | produção | credenciais do banco; o Compose monta o `DATABASE_URL` com elas |
| `NODE_ENV` | API e worker | `production` em produção; nesse modo a API recusa o `JWT_SECRET` e o `DATABASE_URL` de desenvolvimento e liga cookies seguros |
| `TZ` | todos | `America/Sao_Paulo` |
| `HOST`, `PORT` | API | interface e porta, padrão `0.0.0.0:3001` |
| `LOG_LEVEL` | API | `info` em produção; `debug` só para investigar |
| `APP_ORIGIN` | API | origem do site, usada em CORS e nos links dos emails |
| `DATABASE_URL` | API e worker | conexão com o PostgreSQL |
| `JWT_SECRET` | API | segredo dos tokens de acesso, com pelo menos 32 caracteres (seção 6) |
| `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_DAYS` | API | validade do token de acesso (padrão 900 segundos) e da sessão (padrão 30 dias) |
| `COOKIE_SECURE`, `TRUST_PROXY` | API | ligados por padrão em produção; só mude se não houver HTTPS na frente |
| `SMTP_URL` | worker | servidor de envio de emails (seção 7) |
| `MAIL_FROM` | worker | remetente dos emails |
| `STORAGE_DRIVER` | API e worker | `local` (padrão, pasta `STORAGE_PATH`) ou `s3` (seção 3.1) |
| `STORAGE_PATH` | API e worker | pasta das fotos; `/data/storage` nas imagens |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | API e worker | só com `STORAGE_DRIVER=s3` (seção 3.1) |
| `SIGN_UP_LIMIT_PER_HOUR` | API | cadastros de cliente por IP por hora, padrão 10; só a stack de testes E2E aumenta |
| `PASSWORD_RESETS_PER_15_MINUTES` | API | pedidos de link de recuperação de senha por IP a cada 15 minutos, padrão 5; só a stack de testes E2E aumenta |
| `NUXT_PUBLIC_API_BASE` | site | endereço público da API, lido quando o container inicia |
| `CASTRO_ROLE` | servidor | `production` (sobe o `cloudflared`) ou `staging`; gravado pelo `bootstrap.sh` |
| `CASTRO_HTTP_PORT` | servidor | porta do Caddy em `127.0.0.1`, padrão `8080` |
| `CLOUDFLARE_TUNNEL_TOKEN` | servidor de produção | token do túnel da conta Cloudflare da loja |
| `HEALTHCHECKS_BACKUP_URL`, `HEALTHCHECKS_READY_URL`, `HEALTHCHECKS_ERRORS_URL` | servidor | URLs de ping do Healthchecks.io (seção 9.2); vazias desligam cada aviso |

### 3.1 Fotos em disco ou em S3 compatível

A API grava a foto enviada (já validada pelos bytes, girada e sem EXIF) como `<chave>/original.webp` e agenda no outbox a geração das variantes. O worker escreve `<chave>/<largura>.avif` e `<chave>/<largura>.webp` nas larguras 320, 640, 960 e 1440 (nunca maiores que a foto). Enquanto o worker não termina, a rota `/api/v1/media` responde com o original, sem cache; depois, com a variante e cache de um ano (ADR 0010). O site usa `<picture>`: AVIF para quem aceita, WebP para os demais.

Com `STORAGE_DRIVER=local` (padrão) as fotos ficam em `STORAGE_PATH`. Com `STORAGE_DRIVER=s3` vão para um bucket de qualquer serviço compatível com a API S3:

| Variável | Uso |
|---|---|
| `S3_BUCKET` | nome do bucket, obrigatório; crie antes, privado (a API serve as fotos) |
| `S3_REGION` | região do serviço; padrão `us-east-1`. No Cloudflare R2 use `auto` |
| `S3_ENDPOINT` | vazio na AWS; endereço do serviço nos demais |
| `S3_FORCE_PATH_STYLE` | `true` põe o bucket no caminho da URL; quando vazio, liga sozinho se houver `S3_ENDPOINT` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | chave de acesso com leitura, escrita, listagem e remoção no bucket; as duas juntas ou nenhuma (aí vale a cadeia padrão do SDK, como o papel da instância) |

Exemplos de `S3_ENDPOINT`:

* Oracle Object Storage: `https://<namespace>.compat.objectstorage.<região>.oraclecloud.com`, com chave de "Customer Secret Keys" e a região do bucket em `S3_REGION`.
* Cloudflare R2: `https://<id da conta>.r2.cloudflarestorage.com`, `S3_REGION=auto`.
* MinIO ou SeaweedFS local: `http://localhost:9000`.

Para migrar de `local` para `s3`, copie o conteúdo do volume `storage` para o bucket mantendo os caminhos (por exemplo `rclone copy /data/storage remoto:bucket`) e só então troque a variável. Com S3 o backup das fotos é o do próprio serviço (versionamento ou replicação do bucket); o `tar` do volume da seção 5 deixa de ser necessário.

## 4. Banco de dados

### 4.1 Migrações

As migrações SQL ficam em `apps/api/drizzle` e são aplicadas pela própria API ao iniciar, em ordem e uma única vez. Para criar uma nova durante o desenvolvimento, altere `apps/api/src/infra/db/schema.ts` e rode `pnpm --filter @rc/api db:generate`. Migrações nunca são editadas depois de publicadas.

### 4.2 Dados de exemplo só em desenvolvimento

`pnpm --filter @rc/api seed` cria categorias, produtos com fotos, tipos de serviço, as contas de exemplo com a senha conhecida `Castro-Dev-2026` e clientes com pedidos, orçamentos e solicitações de serviço em todos os estados. O seed dos testes E2E carrega só a parte básica, sem esse movimento. O script se recusa a rodar com `NODE_ENV=production` e a imagem de produção nem traz o código fonte necessário para executá-lo. Nunca aponte o seed para o banco de produção.

### 4.3 Primeiro super usuário

Em produção o banco começa vazio. Crie o super usuário direto no banco e use a recuperação de senha do site para definir a senha:

```
docker compose -f infra/compose.production.yaml --env-file infra/.env.production exec postgres \
  psql -U castro -d castro -c "INSERT INTO users (role, name, email, cpf, search_text, email_verified_at) VALUES ('ADMIN', 'Eduardo Castro', 'eduardo@refrigeracaocastro.com.br', '00000000000', 'eduardo castro', now());"
```

Troque nome, email e CPF pelos reais. Depois acesse `/esqueci-minha-senha` com esse email; o restante da equipe é cadastrado pela tela de Colaboradores e Gerentes, com convite por email.

### 4.4 Trilha de auditoria somente de inserção

A tabela `audit_logs` aceita só `INSERT` e `SELECT`: um gatilho no banco (migração `0005_audit_logs_append_only.sql`) recusa qualquer `UPDATE` ou `DELETE`, inclusive feito à mão pelo `psql`. A exclusão de conta pela LGPD anonimiza o usuário e mantém as entradas da auditoria, que passam a apontar para a conta anonimizada. A API e as migrações usam o mesmo usuário do banco (`POSTGRES_USER`), dono das tabelas; por isso não há `REVOKE` separado, e o `TRUNCATE` continua possível para esse dono (os testes o usam para limpar o banco). Nunca rode `TRUNCATE` ou `DROP` em `audit_logs` na produção.

### 4.5 Retenção de dados (LGPD)

O worker roda as tarefas de retenção ao iniciar e depois uma vez por dia, com os prazos de `docs/SEGURANCA.md` seção 6:

| O que | Quando sai | Como |
| --- | --- | --- |
| Sessões de login | 30 dias depois de expirarem ou de serem encerradas | linhas apagadas de `sessions` |
| Fotos de serviços | 5 anos depois de o serviço chegar a um estado final (concluído, recusado ou cancelado) | linhas de `media` do serviço e do relatório da visita apagadas; o arquivo sai do `storage` quando nenhuma outra foto usa a mesma chave |

O código fica em `apps/api/src/modules/retention`. Os dados do serviço (pedido, relatório, valores) continuam no banco para o histórico e as obrigações fiscais. A trilha de auditoria (seção 4.4) nunca é apagada por essas tarefas. Uma falha aparece no log do worker como `data retention failed` e a tarefa tenta de novo no dia seguinte.

## 5. Backups e restauração

### O que o backup guarda

`infra/backup/backup.sh` (ou `make backup`) cria uma pasta datada, por exemplo `backups/20261107_033000/`, com:

| Arquivo | Conteúdo |
|---|---|
| `db.dump` | `pg_dump` no formato custom (já compactado) |
| `counts.tsv` | linhas de cada tabela, contadas no mesmo snapshot do dump |
| `storage.tar.gz` | as fotos do volume `storage` (fica de fora com `BACKUP_STORAGE=none`, quando as fotos estão em S3) |
| `SHA256SUMS` | somas de verificação dos arquivos acima |

O dump e a contagem saem da mesma transação `REPEATABLE READ` (o `psql` exporta o snapshot e roda o `pg_dump` com ele), então batem mesmo com o site recebendo pedidos durante o backup. Depois o script apaga as pastas locais mais velhas que `BACKUP_RETENTION_DAYS` dias e, só se houver destino configurado, copia a pasta nova para fora do servidor.

Configuração, por variáveis de ambiente ou pelas linhas `BACKUP_*` do `infra/.env.production` (o ambiente tem prioridade; escreva os valores sem aspas):

| Variável | Padrão | Uso |
|---|---|---|
| `BACKUP_DIR` | `backups` na raiz do repositório | onde ficam as pastas; em produção, `/opt/castro/backups` |
| `BACKUP_RETENTION_DAYS` | `30` | dias de retenção local |
| `BACKUP_STORAGE` | `volume` | `none` quando `STORAGE_DRIVER=s3` (o bucket guarda as fotos, seção 3.1) |
| `BACKUP_RCLONE_REMOTE` | vazio | destino fora do servidor no formato do rclone, `remoto:bucket/pasta`; vazio desliga a cópia |
| `BACKUP_RCLONE_ENV_FILE` | vazio | arquivo com as variáveis `RCLONE_CONFIG_<REMOTO>_*` desse destino |
| `BACKUP_COMPOSE` | Compose de produção com `infra/.env.production` | comando do Compose da stack; o teste usa a stack descartável |

### Destino fora do servidor

A cópia usa a imagem oficial do rclone, sem instalar nada no servidor, e serve para qualquer destino que o rclone conheça. Na produção o destino é o Cloudflare R2 da conta da loja (ADR 0012): bucket `refrigeracao-castro-backups`, criado na chamada com o Eduardo, e um token R2 com Object Read & Write só nesse bucket. O jeito mais simples é preencher as linhas `BACKUP_RCLONE_REMOTE` e `RCLONE_CONFIG_OFFSITE_*` do `infra/server/secrets.sample.env` e rodar o `bootstrap.sh --env-file` (seção 2.2), que grava o `/opt/castro/rclone.env` com `chmod 600` e aponta o `BACKUP_RCLONE_ENV_FILE` para ele. À mão, o arquivo fica assim:

```
RCLONE_CONFIG_OFFSITE_TYPE=s3
RCLONE_CONFIG_OFFSITE_PROVIDER=Cloudflare
RCLONE_CONFIG_OFFSITE_ENDPOINT=https://<id da conta>.r2.cloudflarestorage.com
RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=...
RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=...
RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=true
```

e no `infra/.env.production`: `BACKUP_RCLONE_REMOTE=offsite:refrigeracao-castro-backups` e `BACKUP_RCLONE_ENV_FILE=/opt/castro/rclone.env`. Para Oracle Object Storage, troque `PROVIDER` por `Other` e o endpoint pelo da seção 3.1; para Backblaze B2 ou Google Drive, use o tipo do rclone correspondente. A chave deve enxergar só esse bucket. A retenção no destino (pelo menos 12 meses) é uma regra de ciclo de vida do próprio bucket.

### Agendar

O `bootstrap.sh` instala o agendamento em `/etc/cron.d/refrigeracao-castro`: todo dia às 03:30 (horário de São Paulo) o `infra/server/backup-cron.sh` roda o `backup.sh` como `deploy`, grava a saída em `/opt/castro/logs/backup.log` e avisa o check `loja-backup` do Healthchecks.io (seção 9.2), que manda email se o backup falhar ou não acontecer. No dia 1 de cada mês ele também roda o `restore-test.sh` sobre a pasta que acabou de criar. Além disso, o `deploy.sh` faz um backup antes de cada versão nova.

### Teste de restauração

`make restore-test BACKUP=backups/20261107_033000` (ou `infra/backup/restore-test.sh <pasta>`) nunca toca na stack:

1. confere o `SHA256SUMS`;
2. restaura o `db.dump` num PostgreSQL novo, num container próprio que é removido no fim;
3. compara as linhas de cada tabela com o `counts.tsv`;
4. sorteia uma foto da tabela `media` restaurada e confere que o `storage.tar.gz` tem o original dela e que ele é um WebP de verdade.

Qualquer diferença termina com erro. Rode no servidor uma vez por mês sobre o backup mais recente; backup que nunca foi restaurado não é backup.

`make backup-test` faz o ciclo completo numa stack descartável: constrói a imagem da API, sobe PostgreSQL e API com `infra/backup/compose.backup-test.yaml` sobre o Compose de produção, preenche banco e fotos com os dados de exemplo do seed de desenvolvimento, roda o `backup.sh` e o `restore-test.sh` e apaga tudo, inclusive os volumes. O workflow `.github/workflows/backup.yml` roda o mesmo toda segunda feira, sob demanda e em pull requests que mexem em `infra/backup/`.

### Restaurar na produção

No servidor, como `deploy`, com o atalho `compose` da seção 2.1:

1. Pare quem escreve no banco: `compose stop api worker`.
2. Restaure o dump, recriando os objetos:

   ```
   compose exec -T postgres pg_restore -U castro -d castro --clean --if-exists < /opt/castro/backups/20261107_033000/db.dump
   ```

3. Restaure as fotos, se preciso:

   ```
   compose run --rm --no-deps -T api tar -xzf - -C /data/storage < /opt/castro/backups/20261107_033000/storage.tar.gz
   ```

4. Suba de novo: `compose start api worker` e confira `curl -s http://127.0.0.1:8080/ready`.

Se o servidor inteiro se perdeu, crie outro com o `bootstrap.sh` (seção 2.2), copie a pasta mais recente do R2 de volta (`docker run --rm --env-file /opt/castro/rclone.env -v /opt/castro/backups:/backups rclone/rclone:1.75.2 copy offsite:refrigeracao-castro-backups/<pasta> /backups/<pasta>`), confira com `infra/backup/restore-test.sh /opt/castro/backups/<pasta>` e siga os passos acima.

## 6. Trocar segredos

Todos ficam no `infra/.env.production` do servidor (ou no `/opt/castro/rclone.env`) e num cofre de senhas, nunca no git. Troque uma vez por ano, quando alguém com acesso sair e sempre que houver suspeita de vazamento. Em todos os casos, depois de editar o arquivo, recrie só quem usa o valor com `compose up -d <serviços>` (atalho da seção 2.1) e confira o `/ready`.

| Segredo | Onde nasce | Como trocar | Quem usa |
|---|---|---|---|
| `JWT_SECRET` | gerado pelo `bootstrap.sh` | seção 6.1 | `api` |
| `POSTGRES_PASSWORD` | gerado pelo `bootstrap.sh` | seção 6.2 | `postgres`, `api`, `worker` |
| `SMTP_URL` | Brevo, SMTP & API, aba SMTP | gere uma chave SMTP nova, troque no arquivo, recrie o `worker`, teste com "Esqueci minha senha" e só então apague a chave antiga no Brevo | `worker` |
| `CLOUDFLARE_TUNNEL_TOKEN` | Cloudflare Zero Trust, Networks, Tunnels, `loja` | no túnel, Refresh token (o antigo deixa de valer); cole o novo e recrie o `cloudflared` | `cloudflared` |
| `RCLONE_CONFIG_OFFSITE_*` | Cloudflare, R2, Manage API tokens | crie um token novo com Object Read & Write só no bucket, troque em `/opt/castro/rclone.env`, rode `infra/server/backup-cron.sh` e apague o token antigo | backup |
| `HEALTHCHECKS_*_URL` | Healthchecks.io, cada check, Settings | só se uma URL vazar: crie outra no check e troque no arquivo | `watch.sh`, backup |
| `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` | painel da Tailscale, OAuth clients | crie um cliente novo, troque os dois segredos no GitHub e revogue o antigo | workflow `Deploy` |

### 6.1 JWT_SECRET

O `JWT_SECRET` assina só os tokens de acesso, que valem 15 minutos. As sessões usam refresh tokens opacos guardados como hash no banco e não dependem dele. Para trocar:

1. Gere um segredo novo: `openssl rand -base64 48`.
2. Atualize `JWT_SECRET` no `infra/.env.production`.
3. Recrie a API: `compose up -d api`.

Quem estava logado recebe um `401` na próxima chamada e o site renova a sessão sozinho com o refresh token, sem pedir senha. Se houver suspeita de sessões roubadas, revogue todas no banco: `UPDATE sessions SET revoked_at = now() WHERE revoked_at IS NULL;` (todos precisarão entrar de novo).

### 6.2 POSTGRES_PASSWORD

O PostgreSQL só lê `POSTGRES_PASSWORD` na primeira vez que cria o volume; depois disso a senha vale o que estiver no banco. Por isso a troca tem duas partes:

1. Gere a nova: `openssl rand -hex 24` (só letras e números, porque ela entra no `DATABASE_URL`).
2. Mude no banco: `compose exec postgres psql -U castro -d castro -c "ALTER USER castro PASSWORD '<nova senha>';"`.
3. Atualize `POSTGRES_PASSWORD` no `infra/.env.production`.
4. Recrie quem conecta: `compose up -d api worker` e confira o `/ready`.

## 7. Email (SMTP)

O worker envia os emails (boas vindas, convites, recuperação de senha, pedidos, agendamentos, orçamentos) pelo servidor de `SMTP_URL`. Em desenvolvimento ele aponta para o Mailpit. Na produção o provedor é o Brevo gratuito (300 emails por dia), numa conta só da loja (ADR 0012).

1. Na conta Brevo da loja, Senders, Domains and Dedicated IPs, adicione `refrigeracaocastro.com.br`. Com o domínio na Cloudflare, o Brevo oferece criar sozinho os registros de SPF, DKIM e DMARC; sem isso, copie os registros para o DNS da Cloudflare. Sem eles os emails caem no spam.
2. Em SMTP & API, aba SMTP, gere uma chave SMTP e anote o login.
3. Preencha `SMTP_URL=smtp://<login>:<chave SMTP>@smtp-relay.brevo.com:587` (STARTTLS). Caracteres especiais precisam de codificação de URL (`@` do login vira `%40`). Outros provedores usam o mesmo formato, `smtps://...:465` para TLS direto.
4. Ajuste `MAIL_FROM` para um endereço do domínio verificado.
5. Recrie o worker (`compose up -d worker`) e teste com "Esqueci minha senha".

Falhas de envio não se perdem: ficam no outbox e são tentadas de novo com espera crescente, até 8 vezes (ADR 0009). Para ver o que está pendente: `SELECT topic, attempts, last_error FROM outbox WHERE processed_at IS NULL;`.

## 8. Compressão no proxy

O Caddy comprime as respostas com `encode zstd gzip` (`infra/caddy/Caddyfile`). Os arquivos do site já saem do build com versões gzip e brotli e o HTML renderizado é comprimido pelo próprio Nuxt; o Caddy não comprime de novo o que já chega com `Content-Encoding`. Assim as respostas JSON da API também saem compactadas. Se trocar o Caddy por outro proxy (nginx, Traefik), ligue gzip ou brotli para `application/json`, `text/html`, `text/css`, `application/javascript` e `image/svg+xml`.

## 9. Monitoramento e alertas

| Caminho | Responde | Uso |
|---|---|---|
| `GET /health` | `200 {"status":"ok"}` enquanto o processo da API está de pé | verificação de vida; healthcheck da imagem |
| `GET /ready` | `200 {"status":"ready"}` quando o banco responde, `503 {"status":"unavailable"}` quando não | verificação de prontidão; é o que os monitores olham |

Tudo gratuito, em três camadas, com alerta por email (e pelo app no celular, se quiser):

| O que | Ferramenta | Pega |
|---|---|---|
| Site público | UptimeRobot (plano Free: 50 monitores, a cada 5 minutos), até o Uptime Kuma da conta da Aline existir (ADR 0012) | domínio, Cloudflare, túnel ou servidor fora do ar |
| Servidor por dentro | Healthchecks.io (plano Hobbyist: 20 checks) com o `infra/server/watch.sh` | stack parada ou banco fora, mesmo com o túnel de pé; erros no log da API e do worker |
| Backup | Healthchecks.io com o `infra/server/backup-cron.sh` | backup que falhou ou não rodou, e o teste de restauração mensal |

### 9.1 UptimeRobot (site público)

1. Crie a conta em uptimerobot.com com o email que deve receber os alertas e confirme o email.
2. New monitor, tipo HTTP(s), nome `Loja: pronto`, URL `https://refrigeracaocastro.com.br/ready`, intervalo de 5 minutos. Em Advanced, escolha Keyword, palavra `ready`, alerta quando não existir.
3. New monitor, HTTP(s), nome `Loja: página inicial`, URL `https://refrigeracaocastro.com.br/`, 5 minutos.
4. Em Alert contacts, confirme o email e, se quiser, instale o app do UptimeRobot no celular para receber notificações.

Quando o Uptime Kuma existir, crie os mesmos dois monitores lá e apague estes.

### 9.2 Healthchecks.io (servidor e backup)

1. Crie a conta em healthchecks.io com o email dos alertas e um projeto `Refrigeração Castro`.
2. Crie três checks, em Add check, com o modo Simple:

   | Nome | Period | Grace | Variável |
   |---|---|---|---|
   | `loja-backup` | 1 day | 2 hours | `HEALTHCHECKS_BACKUP_URL` |
   | `loja-pronto` | 5 minutes | 10 minutes | `HEALTHCHECKS_READY_URL` |
   | `loja-erros` | 5 minutes | 10 minutes | `HEALTHCHECKS_ERRORS_URL` |

3. Copie a ping URL de cada um (`https://hc-ping.com/<uuid>`) para a variável correspondente no `infra/.env.production`, ou no arquivo de segredos do `bootstrap.sh --env-file`. Não precisa recriar nada: os scripts leem o arquivo a cada execução.
4. Em Integrations, deixe o email ligado; o app ou o Telegram são opcionais.
5. Teste: `infra/server/watch.sh` e `infra/server/backup-cron.sh` como `deploy`; os três checks ficam verdes.

O que cada alerta quer dizer:

* **`loja-pronto` atrasado:** o `/ready` local não respondeu por 10 minutos. Veja `compose ps` e `compose logs --tail 100 api postgres`; se a VM estiver fora, o UptimeRobot também avisa.
* **`loja-erros` falhou:** a API ou o worker registraram erros (nível 50 ou 60 do pino) nos últimos 5 minutos. O email traz as linhas, com o `reqId` para achar a requisição em `compose logs api | grep <reqId>`. O check volta sozinho para verde na primeira rodada sem erros.
* **`loja-backup` falhou ou atrasou:** o email traz a saída do backup; o log completo está em `/opt/castro/logs/backup.log`.

### 9.3 No servidor

* `compose ps` mostra o estado de saúde de cada container; `compose logs -f api worker` mostra os logs em JSON (pino), com `requestId` em cada linha para cruzar com os erros que o site mostra.
* Logs dos containers giram sozinhos (driver `local`, configurado pelo `bootstrap.sh`); os logs dos scripts em `/opt/castro/logs` giram toda semana e ficam 12 semanas.
* Acompanhe o espaço em disco (`df -h /` e `docker system df`): volume do banco, volume de fotos e pasta de backups. Imagens antigas saem com `docker image prune -a` depois de confirmar que a versão atual está boa.

## 10. Checklist antes de abrir para o público

* `JWT_SECRET` e `POSTGRES_PASSWORD` gerados pelo `bootstrap.sh` e copiados para um cofre de senhas.
* SPF, DKIM e DMARC válidos no Brevo e um email de teste recebido fora do spam.
* Backup diário rodando, `BACKUP_RCLONE_REMOTE` configurado, a cópia aparecendo no bucket do R2 e um `infra/backup/restore-test.sh` aprovado no servidor.
* UptimeRobot e os três checks do Healthchecks.io verdes.
* Deploy automático ligado (seção 2.4) e uma versão publicada por ele em homologação e produção.
* Varredura do ZAP rodada contra a homologação (`docs/TESTES.md` seção 8).
* Super usuário criado e dados da loja revisados em Configurações.
* `docs/SEGURANCA_CHECKLIST.md` revisado.
