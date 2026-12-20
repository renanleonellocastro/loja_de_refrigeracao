# Roteiro da chamada com o Eduardo

Uma chamada de uns 30 minutos, com tela compartilhada, para criar as contas da loja no nome do Eduardo. Nada é instalado nem configurado na chamada: só criamos as contas e copiamos alguns códigos. Todo o resto (servidor, deploy, backups e alertas) é automático e o Renan faz depois, pelo [guia de operação](OPERACAO.md).

O que ainda não sabemos aparece entre `<sinais>`. Confirme ou preencha antes da chamada.

## Antes da chamada (Renan, 10 minutos, sozinho)

* [ ] Conferir em registro.br que `refrigeracaocastro.com.br` está livre. Se não estiver, combinar outro nome: `<domínio final>`.
* [ ] Combinar com o Eduardo qual email a loja vai usar em todas as contas: `<email da loja>`. Se ainda não existir, criar um Gmail da loja antes da chamada.
* [ ] Pedir para o Eduardo ter em mãos: celular (para os códigos de confirmação), cartão de crédito (a Oracle e a Cloudflare pedem para confirmar a identidade; nada é cobrado no uso gratuito) e o CPF ou o CNPJ da loja (para o domínio).
* [ ] Escolher a região da Oracle: `<região da Oracle>`. Ela não muda depois. São Paulo costuma não ter máquinas ARM livres (ADR 0012 e `infra_pessoal/docs/DECISOES.md`).
* [ ] Copiar `infra/server/secrets.sample.env` para um arquivo só seu, fora do repositório, e deixar aberto para colar os códigos:

  ```
  cp infra/server/secrets.sample.env ~/castro-segredos.env
  chmod 600 ~/castro-segredos.env
  ```

* [ ] Abrir o cofre de senhas para guardar as senhas que o Eduardo criar (ou combinar que ele guarda as dele).

## Na chamada

### 1. Oracle Cloud: o servidor (10 minutos)

Começamos por ela porque a liberação da conta pode demorar um pouco.

1. Entrar em `signup.cloud.oracle.com` e criar a conta com o `<email da loja>`, nome e endereço do Eduardo.
2. Em "Home Region", escolher `<região da Oracle>`.
3. Confirmar o celular e o cartão. Aparece uma cobrança de teste pequena, que volta logo.
4. Ligar a verificação em dois passos (o app Oracle Mobile Authenticator ou outro app de códigos).
5. Criar o acesso do Renan, para ele não precisar da senha do Eduardo: menu, Identity & Security, Domains, Default, Users, Create user, com o email do Renan, e depois Groups, Administrators, Add user to group.
6. Menu, Billing & Cost Management, Upgrade and Manage Payment, "Upgrade to Pay As You Go". Os recursos gratuitos continuam gratuitos; isso só evita que a Oracle desligue a máquina por pouco uso. A aprovação pode levar alguns minutos ou horas; seguimos sem esperar.
7. Billing & Cost Management, Budgets, Create Budget: valor `1`, alerta em 100% para o `<email da loja>` e para o email do Renan. Se algum dia aparecer qualquer cobrança, os dois ficam sabendo.

Nada para colar no arquivo. O Renan confere se recebeu o convite por email.

### 2. registro.br: o domínio (5 minutos)

1. Entrar em `registro.br` com o CPF do Eduardo (ou criar a conta) e buscar `<domínio final>`.
2. Contratar por 1 ano e pagar (Pix ou boleto). Valor: `<preço do domínio>`, perto de R$ 40 por ano.
3. Ainda não mexer no DNS. Deixe a aba aberta: no passo 3 trocamos os servidores DNS.

### 3. Cloudflare: endereço seguro, túnel e backup (10 minutos)

1. Criar a conta em `dash.cloudflare.com` com o `<email da loja>` e ligar a verificação em dois passos (My Profile, Authentication).
2. **Domínio:** "Add a domain", digitar `<domínio final>`, escolher o plano **Free**. A Cloudflare mostra dois servidores de nome (nameservers).
3. Voltar ao registro.br, no domínio, "Alterar servidores DNS", colar os dois nomes e salvar. A troca pode levar algumas horas; não precisa esperar.
4. **Túnel:** no menu, Zero Trust (se pedir, escolher o plano Free, que pode pedir o cartão sem cobrar). Networks, Tunnels, Create a tunnel, tipo **Cloudflared**, nome `loja`.
5. Na tela de instalação, copiar só o código longo que vem depois de `--token` e colar no arquivo em `CLOUDFLARE_TUNNEL_TOKEN=`.
6. Avançar até "Public hostname" e adicionar: domínio `<domínio final>`, sem subdomínio, Service tipo **HTTP**, URL `caddy:80`. Salvar. Adicionar outro igual com o subdomínio `www`.
7. **Backup:** no menu, R2 Object Storage. Se pedir, cadastrar o cartão (10 GB grátis por mês; os backups da loja usam bem menos). Create bucket, nome `refrigeracao-castro-backups`.
8. Ainda em R2, "Manage API tokens", Create API token: permissão **Object Read & Write**, só no bucket `refrigeracao-castro-backups`. Ao criar, copiar para o arquivo:
   * Access Key ID em `RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=`;
   * Secret Access Key em `RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=`;
   * o endereço que termina em `.r2.cloudflarestorage.com` em `RCLONE_CONFIG_OFFSITE_ENDPOINT=`;
   * e preencher `BACKUP_RCLONE_REMOTE=offsite:refrigeracao-castro-backups`.

   A chave secreta só aparece uma vez. Se fechar a tela antes de copiar, crie outra.

### 4. Brevo: os emails da loja (5 minutos)

1. Criar a conta em `brevo.com` com o `<email da loja>`, plano gratuito. Ele pergunta dados da empresa: preencher com os da loja.
2. Senders, Domains and Dedicated IPs, Domains, adicionar `<domínio final>`. Se o domínio já estiver na Cloudflare, escolher a opção de autenticar pela Cloudflare (ele mesmo cria os registros). Se ainda não estiver, deixamos para o Renan terminar depois.
3. Senders, adicionar `nao-responda@<domínio final>` com o nome "Refrigeração Castro".
4. SMTP & API, aba SMTP, "Generate a new SMTP key", nome `loja-producao`. Copiar o login e a chave e montar no arquivo:

   ```
   SMTP_URL=smtp://<login>:<chave SMTP>@smtp-relay.brevo.com:587
   ```

   Se o login tiver `@`, troque o `@` do login por `%40`.

### 5. Fechamento (2 minutos)

* [ ] O Eduardo guardou as senhas das quatro contas (Oracle, registro.br, Cloudflare e Brevo) num lugar seguro.
* [ ] No arquivo estão preenchidos: `CLOUDFLARE_TUNNEL_TOKEN`, `SMTP_URL`, `BACKUP_RCLONE_REMOTE` e as três linhas `RCLONE_CONFIG_OFFSITE_*`.
* [ ] O Renan recebeu o convite da Oracle.

## Depois da chamada (Renan, sem o Eduardo)

Passo a passo completo no [guia de operação](OPERACAO.md). Em resumo:

1. Aceitar o convite da Oracle, ligar o MFA e criar a chave de API para o Terraform.
2. No `infra_pessoal`: criar o módulo `contas/eduardo/loja` a partir de `contas/renan/tarefas` (4 núcleos, 24 GB, disco `<tamanho do disco>`) e acrescentar `tag:loja` e `tag:ci` na política da Tailscale (seção 2.4 do guia). Subir a VM.
3. Na VM, pela Tailscale: rodar o `bootstrap.sh --role production` (seção 2.2) e depois `--env-file` com o arquivo da chamada. Apagar o arquivo.
4. Healthchecks.io e UptimeRobot (seção 9), colando as três URLs de ping.
5. Conferir no Brevo que o domínio está autenticado (SPF, DKIM e DMARC).
6. Homologação na VM da Aline com `--role staging`, quando a conta dela existir.
7. Ligar o deploy automático: cliente OAuth da Tailscale, segredos `TS_OAUTH_CLIENT_ID` e `TS_OAUTH_SECRET` e a variável `DEPLOY_ENABLED` (seção 2.4).
8. Primeira versão: `git tag <primeira versão>` e push; deixar os pacotes do GHCR públicos; aprovar a produção.
9. Criar o super usuário (seção 4.3) e passar pelo checklist da seção 10.
