# Manual do usuário

Guia curto dos principais fluxos do sistema da Refrigeração Castro, separado por papel. As imagens são do sistema real com os dados de exemplo do ambiente de desenvolvimento. No celular o menu da equipe fica na barra inferior (o botão Mais abre o restante); no computador ele fica na lateral esquerda.

* [Cliente](#cliente)
* [Colaborador (técnico)](#colaborador-técnico)
* [Gerente](#gerente)
* [Super usuário](#super-usuário)
* [Dúvidas comuns](#dúvidas-comuns)

## Cliente

### Criar a conta

Em **Entrar**, toque em **Criar conta**. Informe nome, email, telefone e uma senha forte e aceite a política de privacidade; CPF e endereço são opcionais: toque em **Adicionar endereço agora** para preencher, e ele se completa sozinho pelo CEP. Você entra na hora e recebe um email de boas vindas. Se a loja cadastrou você no balcão, chega um convite por email para definir a senha.

<img src="assets/manual/cliente-criar-conta.webp" alt="Tela de criar conta no celular" width="300">

### Comprar para retirar na loja

1. Em **Produtos**, busque pelo nome ou filtre por categoria, marca, condição (novo ou usado revisado) e preço.
2. Abra o produto para ver fotos, descrição e disponibilidade e toque em **Adicionar ao carrinho**. Toque numa foto para abrir em tela cheia: afaste dois dedos ou toque duas vezes para ampliar e arraste para ver os detalhes. No computador, a roda do mouse, os botões de mais e menos e as teclas `+`, `-`, `0` e as setas fazem o mesmo.
3. No **Carrinho**, ajuste as quantidades, deixe um recado para a loja se quiser e toque em **Confirmar pedido**, tudo na mesma tela. Se ainda não entrou, toque em **Entrar e fechar pedido** e volte direto para o carrinho. O estoque fica reservado para você.
4. Acompanhe em **Pedidos**: o pedido começa **Em análise**, passa para **Aguardando retirada** quando a loja separa e para **Retirado** no balcão. Você recebe um email a cada mudança e pode cancelar enquanto ele estiver em análise.

![Página do produto](assets/manual/cliente-produto.webp)

![Carrinho com o resumo do pedido](assets/manual/cliente-carrinho.webp)

### Pedir uma visita técnica

Em **Agendar visita** (ou no botão da página inicial) são quatro passos: toque no serviço e o formulário já avança; diga qual é o aparelho e descreva o problema, com fotos se puder; marque as datas e períodos (manhã ou tarde) que ficam bons, entre os dias em que a loja abre pelo horário de **Configurações**, fora dos feriados da lista da loja; confira tudo e envie. O que você preencher fica guardado neste aparelho, inclusive as fotos escolhidas: se a página recarregar, o formulário volta de onde parou, com as fotos. O rascunho some quando você envia ou quando toca em **Descartar rascunho** no aviso do alto do formulário, que recomeça tudo do zero. O pedido de orçamento guarda o rascunho e as fotos do mesmo jeito. A visita vai para o endereço do seu cadastro, que aparece na revisão; para mandar o técnico a outro lugar, toque em **Trocar endereço**. A loja pode responder pela conversa da solicitação, aprova e marca o técnico; tudo aparece em **Agendamentos**, de onde também dá para cancelar até a véspera.

<img src="assets/manual/cliente-agendar.webp" alt="Formulário de agendamento no celular" width="300">

![Meus agendamentos](assets/manual/cliente-agendamentos.webp)

### Pedir um orçamento

Em **Orçamento**, o formulário segue os mesmos passos do agendamento: toque no tipo de serviço, descreva o que precisa (fotos ajudam), confira e peça. Quando a loja responde, o orçamento mostra o valor, o que está incluído e a validade. Dentro da validade você pode **aceitar**, escolhendo as datas da visita, ou **recusar**. Orçamentos não respondidos a tempo vencem sozinhos.

![Orçamento respondido, com valor, validade e os botões de aceitar e recusar](assets/manual/cliente-orcamento.webp)

### Minha conta e privacidade

No celular, a barra inferior tem **Início**, **Produtos**, **Pedidos** e **Carrinho**; o botão **Mais** abre Agendamentos, Orçamentos e Perfil. Em **Pedidos**, os botões do topo trocam entre pedidos, agendamentos e orçamentos. Em **Notificações**, os avisos aparecem agrupados por dia (hoje, ontem e os dias anteriores) e tocar num aviso abre o pedido, a visita ou o orçamento.

Em **Perfil** você vê seus 3 últimos pedidos, serviços e orçamentos, cada um com link para a sua tela, e muda seus dados, endereço e senha. Um email novo só passa a valer depois de confirmado pelo link enviado a ele. Na aba de privacidade dá para baixar todos os seus dados e excluir a conta; os pedidos e serviços ficam anônimos no histórico da loja.

![Meus pedidos](assets/manual/cliente-pedidos.webp)

## Colaborador (técnico)

### O dia de trabalho

A tela **Hoje** mostra as visitas do dia em ordem, com cliente, endereço e horário. Em **Agenda** você vê as suas visitas por mês, semana, dia ou lista.

<img src="assets/manual/colaborador-hoje.webp" alt="Visitas do dia no celular" width="300">

![Agenda do técnico](assets/manual/colaborador-agenda.webp)

### Atender e finalizar um serviço

Abra a visita para ver o problema com as fotos do cliente, o telefone e o botão de rota no mapa. Ao terminar, preencha **Finalizar serviço**: se encontrou defeito, o reparo feito e as peças trocadas, com fotos do serviço. A finalização vai para a aprovação da gerência; se ela devolver para ajuste, a visita volta para você com o motivo. Se o sinal cair na hora de enviar, o que você escreveu fica guardado no celular e a finalização é enviada sozinha quando a internet voltar, sem duplicar; deixe a página aberta até aparecer a confirmação.

<img src="assets/manual/colaborador-atendimento.webp" alt="Atendimento com o formulário de finalização" width="300">

### Venda no balcão

Em **Balcão**, escolha o cliente (se ele ainda não tiver cadastro, peça para um gerente cadastrar), adicione os produtos e confirme. O estoque é baixado na hora e a venda entra no histórico do cliente.

![Venda no balcão](assets/manual/colaborador-balcao.webp)

### Clientes

Em **Clientes** você busca qualquer cliente por nome, email, telefone ou CPF e vê os dados de contato.

## Gerente

O gerente faz tudo o que o colaborador faz e cuida da operação da loja. O **Painel** reúne pedidos em análise, prontos para retirada, solicitações novas, orçamentos a responder, finalizações a aprovar, a agenda de hoje e os produtos com estoque baixo. Num dia sem visitas, a agenda mostra a próxima visita marcada, com o técnico.

![Painel do gerente](assets/telas/painel.webp)

### Pedidos

Em **Pedidos**, filtre por situação, abra o pedido, imprima a etiqueta de separação e marque **Pronto para retirada** e depois **Retirado**. Cancelamentos pedem um motivo, que vai para o cliente.

Quando um cliente pedir por telefone ou WhatsApp, toque em **Novo pedido**: escolha o cliente (ou cadastre na hora), adicione os produtos e toque em **Fechar pedido**. Os itens ficam reservados, o cliente recebe o email do pedido e o pedido entra na fila **Em análise** como qualquer pedido do site; ele paga na retirada.

![Fila de pedidos](assets/manual/gerente-pedidos.webp)

### Solicitações de visita e agenda

1. Em **Solicitações**, a lista abre em **Abertas** (tudo o que ainda não foi concluído, recusado ou cancelado) e as outras abas mostram quantas solicitações há em cada estado (e em **Todas**), já contando a busca por número ou cliente. Abra uma solicitação nova, converse com o cliente se faltar alguma informação e **aprove** ou **recuse** com o motivo.
2. Na solicitação aprovada, marque o técnico e o horário. A **Agenda** mostra todos os técnicos com cores diferentes e impede horários sobrepostos; dá para remarcar arrastando ou pela visita. O formulário de agendamento e o de remarcação salvam sozinhos neste aparelho enquanto você preenche: se a janela fechar ou a página recarregar, o que foi digitado volta ao abrir de novo. **Cancelar** descarta o rascunho.
   Quando um técnico é excluído, as visitas que ele ainda tinha ficam na agenda como **Sem técnico** e a gerência recebe um aviso. Elas aparecem num alerta no alto da **Agenda**; abra cada uma, toque em **Remarcar** e escolha outro técnico.
3. Em **Aprovações**, revise as finalizações dos técnicos e aprove com o valor cobrado ou devolva para ajuste.
4. Em **Configurações**, o cartão **Feriados e dias fechados** lista os dias de hoje em diante em que a loja não abre. Toque em **Novo feriado**, escolha o dia e, se quiser, um nome (como Natal); pelo menu de cada feriado dá para alterar ou excluir. Nesses dias o calendário da visita não oferece data e o sistema recusa pedidos de visita, inclusive os feitos pela API. O sistema já vem com os feriados nacionais fixos dos próximos dois anos; os feriados da cidade, os móveis (Carnaval, Sexta-feira Santa, Corpus Christi) e as folgas da loja precisam ser incluídos à mão.

![Solicitações de visita](assets/manual/gerente-solicitacoes.webp)

![Detalhe de uma solicitação](assets/manual/gerente-solicitacao.webp)

![Agenda da equipe](assets/manual/gerente-agenda.webp)

### Orçamentos

Em **Orçamentos**, abra os pedidos novos e responda com o valor, a validade em dias, o que está incluído e observações. O cliente é avisado por email e na central de notificações.

![Orçamentos](assets/manual/gerente-orcamentos.webp)

### Produtos e estoque

Em **Produtos**, cadastre e edite produtos com preço, condição e categoria, adicione fotos do produto (a primeira vira capa e dá para reordenar). Enquanto um produto não tem foto, o site mostra o ícone da categoria com o aviso "Sem foto ainda" e a lista de produtos da equipe marca o produto com **Sem foto**, para ficar fácil ver quais ainda precisam de uma; a primeira foto enviada já aparece no catálogo, sem outro passo. Use fotos reais do produto da loja, tiradas no celular mesmo e registre entradas, ajustes e perdas de estoque. Produtos abaixo do mínimo aparecem no painel. Quando uma movimentação ou um pedido deixa um produto abaixo do mínimo, gerentes e super usuários recebem um aviso na central de notificações e por email, uma vez só; o aviso volta a ser enviado se o estoque for reposto e cair de novo.

No celular, o formulário do produto aparece em três etapas: **Identificação**, **Preço e estoque** e **Descrição**. No cadastro, toque em **Continuar** para avançar e em **Cadastrar produto** na última etapa. Na edição, toque no nome da etapa para abrir qualquer uma e salve de onde estiver. Se algum campo precisar de correção, o formulário volta para a etapa dele.

Se outra pessoa salvar o mesmo produto enquanto você edita, o sistema não sobrescreve nada: ele mostra cada campo diferente entre a versão salva agora e a sua edição, dizendo quem mudou. Toque em **Manter minhas alterações** para juntar as duas (os campos que você mudou ficam com o seu valor, o resto vem da versão salva) e depois salve, ou em **Usar a versão salva** para descartar a sua edição.

![Gerenciar produtos](assets/manual/gerente-produtos.webp)

### Clientes

O gerente também cadastra clientes, que recebem um convite por email. O detalhe do cliente mostra os 5 últimos pedidos e as 5 últimas solicitações de serviço, cada um com link para a sua tela.

![Detalhe do cliente com os últimos pedidos e solicitações](assets/manual/gerente-cliente.webp)

## Super usuário

O super usuário faz tudo o que o gerente faz e ainda administra a equipe e a loja.

### Equipe

Em **Colaboradores** e **Gerentes**, cadastre as pessoas com CPF; elas recebem um convite por email para definir a senha. No detalhe dá para editar os dados ou excluir (os dados pessoais são apagados e o histórico fica anônimo; as visitas marcadas de um colaborador excluído ficam na agenda como sem técnico, para passar a outra pessoa). O detalhe do colaborador mostra os 5 últimos atendimentos.

![Lista de colaboradores](assets/manual/admin-colaboradores.webp)

![Detalhe do colaborador com os últimos atendimentos](assets/manual/admin-colaborador.webp)

### Configurações, categorias e tipos de serviço

* **Configurações:** dados da loja (endereço, telefones, WhatsApp, horários) usados no site, e o estoque mínimo padrão. A lista de feriados, no fim da tela, é mantida também pelos gerentes (veja a seção do gerente).
* **Categorias:** crie, renomeie, reordene e exclua categorias; ao excluir uma categoria com produtos, escolha para onde eles vão.
* **Tipos de serviço:** os serviços oferecidos no site, no agendamento e no orçamento. Cadastre e altere nome, descrição e duração estimada (de 15 a 1440 minutos); desative um serviço para tirá-lo do site sem perder o histórico e ative de novo quando quiser. Ao excluir um serviço que já foi usado em solicitações ou orçamentos, ele fica apenas desativado.

![Configurações da loja](assets/manual/admin-configuracoes.webp)

![Categorias](assets/manual/admin-categorias.webp)

### Auditoria

Em **Auditoria**, consulte quem fez cada ação administrativa (cadastros, edições, exclusões, mudanças de preço e estoque), quando e o que mudou. Os pedidos aparecem com o mesmo número que o cliente vê (RC-000001). Ao abrir um registro, cada dado alterado aparece com o nome e o valor de antes e de depois, como preço em reais e datas por extenso; o registro completo, como o sistema guarda, fica em **Ver detalhes técnicos**.

![Trilha de auditoria](assets/manual/admin-auditoria.webp)

## Dúvidas comuns

* **Esqueci a senha:** em Entrar, toque em **Esqueci minha senha** e siga o link enviado por email.
* **Não recebi o email:** confira o spam. A loja pode reenviar o convite pelo cadastro da pessoa.
* **Notificações:** o sino no topo mostra os avisos de pedidos, agendamentos e orçamentos; os mesmos avisos também chegam por email.
* **Tema escuro:** o botão de tema no topo alterna entre claro, escuro e o tema do aparelho.
