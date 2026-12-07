# Contexto do projeto enableIT

Este ficheiro junta tudo o que o grupo decidiu antes de começar a programar. Vem do módulo **CVDA** (PL01 a PL06) e dos dois enunciados do módulo **DEVPROJ SUP**. É a fonte de verdade para requisitos, regras, casos de uso e modelo de dados. Se o código e este ficheiro discordarem, o ficheiro ganha. Se uma mudança for mesmo necessária, atualiza-se primeiro aqui e regista-se em `docs/decisoes.md`.

Grupo 2 · Support & Eng Stream · Academia Natixis: Inês Rodrigues, Inês Silva, João Costa, Pedro Raposo.

---

## 0. Alterações de 2026-12-02: prevalecem sobre o resto deste ficheiro

- **Perfis:** `Colaborador`, `Responsável` (quem tem pessoas a cargo: Rui, Sara, Helena, Responsável Teste), `Técnico`, `Administrador`.
- **Fluxo:** `Pendente de aprovação` → (responsável aprova, ou um técnico/admin como substituto) `Aprovado` → (um técnico assume) `Em execução` → (o técnico entrega a chave, escolhida automaticamente, ou marca como instalado) `Concluído`. O responsável só aprova ou rejeita; não vê chaves.
- **Sem responsável** ou **pedido de um técnico:** o pedido nasce `Aprovado` e vai direto para os técnicos. Nenhum técnico trata os seus próprios pedidos.
- **RNG05** só na entrega: um pedido «Em execução» mostra ao técnico um aviso com o n.º de chaves livres. Sem nenhuma, o aviso diz que não há chaves disponíveis e «Entregar chave» fica desativado: o técnico espera ou rejeita com um motivo. Se mesmo assim a entrega chegar ao backend sem chave livre (duas entregas ao mesmo tempo), o pedido fica `Rejeitado` com M03. Colaboradores e responsáveis não têm qualquer indicação sobre chaves livres.
- **Ficha do utilizador** (admin): cada pedido abre o seu histórico, como em «As minhas chaves».
- **Criar chave (admin, para testar):** `POST /api/admin/licencas` `{id_software, codigo, data_fim_validade}` → 201 com o id gerado pela sequência `seq_id_licenca` (L0100, L0101...). 409 se o software não usar chaves, se a validade já tiver passado ou se o código já existir. No ecrã: botão «Nova chave» em Administração · Chaves, com um modal (software, código gerado e editável, validade). (Pedido do Pedro, 2026-12-02; antecipa uma parte do Opcional B.)
- **Registos de atividade** em 5 colunas (Quando, Pedido, Colaborador, Estado e motivo, Feito por), para caber na página sem scroll horizontal.
- **2026-12-07:** título da aplicação «Gestão de Pedidos de Software» (separador do browser e ecrã de entrada; o logótipo continua «enableIT»); o ecrã de entrada diz «Faça aqui o seu pedido de software» e mostra os 3 passos de um pedido em vez da etiqueta do Power BI; «Sair» mostra «A sair…»; no histórico, a primeira linha é «Pedido feito por…» com o estado em que ficou; o vídeo de criar uma chave sai da lista (é só para testar).
- **RNG08:** a chave revogada fica `Revogada` (dim_licenca.estado) e nunca volta a ser entregue. A linha `Revogado` guarda a licença.
- **RNG09:** só se pede software `disponivel`. Software sem licença pede-se como `Instalação` e termina `Concluído` sem chave («Instalado»).
- **RNG04/RNG06:** «em curso» = Pendente, Aprovado ou Em execução. RNG04: nem pedido em curso nem chave ativa/instalado do mesmo software. RNG06: no máximo 3 pedidos em curso.
- **Ecrã «Entregas»** (técnicos e admins): «Por atribuir» (Aprovado, com «Assumir») e «Em execução» (com «Entregar chave»/«Marcar como instalado» e «Rejeitar»), com as chaves livres de cada programa.

## 1. O que os enunciados pedem (DEVPROJ SUP)

### 1.1 Enunciado geral: «Projeto de Desenvolvimento de Solução»

- Dar continuidade ao trabalho do CVDA e concretizá-lo numa **solução funcional simples**. Não é preciso uma aplicação completa: basta o **fluxo principal a funcionar de ponta a ponta**.
- Pode usar-se IA generativa. O grupo **tem de compreender e explicar tudo o que entrega**, validar os resultados e **registar o uso de IA nas decisões principais**.
- **Coerência com o CVDA**: partir do trabalho anterior, simplificando o que for necessário e **justificando as alterações**.
- Gestão: metodologia leve, com **backlog reduzido e quadro simples, visível**.
- Partilha: pasta (ou repositório) **organizada**. A organização conta para a avaliação.
- Nível opcional: aplicação com backend e frontend (é o que vamos fazer). Não substitui o essencial: primeiro o fluxo funcional.

**Entregáveis**

| Entregável | Descrição | Onde fica no repositório |
|---|---|---|
| Solução funcional | Fluxo principal de ponta a ponta | `backend/`, `frontend/`, `db/`, `compose*.yaml` |
| Dados de teste | Dados fictícios que demonstram o fluxo | `db/02_seed.sql` (secção 8) |
| Modelo de dados | Esquema simples dos dados | `docs/modelo-dados.md` + `db/01_schema.sql` |
| Documentação | Instruções breves de utilização | `README.md` + `docs/manual-utilizacao.md` |
| Registo de desenvolvimento | Organização do trabalho, decisões e uso de IA | `docs/backlog.md`, `docs/decisoes.md`, `docs/registo-ia.md`, quadro no GitHub Projects |
| Apresentação final | Demonstração, opções, dificuldades e melhorias (10–15 min) | `docs/apresentacao/` |

**Avaliação:** fluxo funcional 40% · dados e organização 15% · gestão do trabalho 10% · trabalho em equipa 10% · testes e validação 10% · apresentação e justificação 15%.

### 1.2 Enunciado do Grupo 2: «Key Controller — Gestão de Chaves de Licenças de Software»

**Objetivo:** um sistema que permita aos colaboradores obter chaves de licenças de software e à administração controlar a sua utilização.

**Produto funcional esperado (de ponta a ponta):**
1. Um colaborador **entra na aplicação com um email válido da empresa**.
2. O colaborador **pede uma chave para um software e recebe o respetivo código**.
3. As **regras de negócio** de atribuição de chaves (por exemplo, **o limite de chaves ativas**) são respeitadas.
4. O administrador **consulta utilizadores, chaves, softwares e registos de atividade**, e **revoga uma chave** quando necessário.

> «Mais importante do que ter muitas funcionalidades é ter um produto que funcione do início ao fim. Priorizem o essencial e deixem o resto para depois.»

---

## 2. De onde vimos: o CVDA

**Projeto CVDA:** «Sistema interno de pedidos de instalação e ativação de software».

**Problema (PL01):** os pedidos chegam por canais informais (email, telefone, Teams, presencialmente). Não há registo central, por isso há pedidos que se perdem ou duplicam. O colaborador não sabe o estado do pedido, não há fluxo de aprovação definido e o suporte não tem critérios de priorização.

**Objetivo (PL01):** registar os pedidos num só sítio, para os priorizar de forma organizada e em tempo real.

**Utilizadores (PL01/PL03):** colaborador, responsável de aprovação (superior direto), técnico de suporte e administrador do sistema. O Departamento de IT é stakeholder, não ator: compra e renova as licenças.

**Fora do âmbito (PL01):** notificações por email/Teams, app mobile, relatórios e estatísticas avançadas, instalação automática (o sistema não instala nada) e compra de licenças.

---

## 3. Decisão de âmbito: do CVDA ao Key Controller

O enunciado do DEVPROJ pede um fluxo mais curto do que o do CVDA: **o colaborador pede a chave e recebe-a logo**, se as regras o permitirem. No CVDA havia aprovação pelo responsável e um técnico que instalava. Decisão do grupo:

- **O fluxo principal segue o enunciado do DEVPROJ, com a hierarquia de aprovação do CVDA:** login com email da empresa → pedir chave → o responsável aprova → o sistema aplica as regras e entrega o código. O administrador consulta tudo e revoga. (Decisão de 2026-11-30, ver `docs/decisoes.md`.)
- **O modelo de dados é o modelo em estrela da PL04**, com as alterações mínimas da secção 6.3.
- **A aprovação pelo responsável (UC04, RNG01–RNG03) faz parte do fluxo principal.** Cada pedido vai para o responsável do colaborador (`id_responsavel`); o pedido de um responsável vai para o seu superior. Quem está no topo da hierarquia (sem responsável) recebe a chave logo. Técnicos e administradores podem aprovar ou rejeitar qualquer pedido pendente, como substitutos (por exemplo, se o responsável não estiver), numa página à parte.
- **A atribuição deixa de ser manual**: quando o pedido é aprovado, o sistema escolhe uma licença livre e entrega o código. Não há instalação, por isso os estados «Aprovado» e «Em execução» não se usam: a aprovação grava logo a linha «Concluído», com o aprovador como autor.

### 3.1 Casos de uso: CVDA → enableIT

| CVDA (PL03) | No enableIT | Fase |
|---|---|---|
| UC01 Autenticar utilizador | Entrar com email da empresa e palavra-passe | Principal |
| UC02 Submeter pedido | **Pedir chave** (um pedido de ativação) | Principal |
| UC03 Consultar estado do pedido | **As minhas chaves** (código, estado, histórico) | Principal |
| UC04 Aprovar ou rejeitar pedido | **Aprovações**: o responsável (ou um técnico/admin como substituto) aprova ou rejeita | Principal |
| UC05 Atribuir e priorizar pedido | Substituído pela atribuição automática da licença | — |
| UC06 Atualizar estado do pedido | Substituído pela atribuição automática | — |
| UC07 Comentar pedido | Comentários no pedido | Opcional C |
| UC08 Pesquisar pedidos | **Registos de atividade** (admin, com filtros) | Principal |
| UC09 Gerir utilizadores e perfis | **Consultar utilizadores** (a gestão completa é opcional) | Principal (consulta) / Opcional B |
| UC10 Gerir software e licenças | **Consultar software e chaves** (a gestão completa é opcional) | Principal (consulta) / Opcional B |
| — (novo) | **UC11 Revogar chave** | Principal |

---

## 4. Requisitos (PL02), com a adaptação ao enableIT

Os códigos mantêm-se iguais aos da PL02 para a rastreabilidade. As regras novas continuam a numeração (RNG06 em diante).

### 4.1 Requisitos funcionais

| Código | Texto original (PL02) | No enableIT | Fase |
|---|---|---|---|
| RF01 | Os utilizadores autenticam-se com nome de utilizador e palavra-passe. | Autenticação com **email da empresa** e palavra-passe. | Principal |
| RF02 | O colaborador submete um pedido de instalação ou ativação, escolhendo o software da lista e indicando justificação e urgência. | O colaborador **pede uma chave**: escolhe o software da lista e escreve uma justificação curta. A urgência não se usa (a atribuição é imediata). | Principal |
| RF03 | O colaborador consulta o estado e o histórico dos seus pedidos e recebe notificações na aplicação. | O colaborador vê as suas chaves (código e estado) e o histórico de cada pedido. Notificações: opcional D. | Principal |
| RF04 | O responsável aprova ou rejeita os pedidos da equipa, com motivo na rejeição. | O responsável aprova ou rejeita os pedidos da equipa, com motivo na rejeição. Técnicos e administradores podem decidir qualquer pedido pendente, como substitutos. Ao aprovar, a chave é entregue automaticamente. | Principal |
| RF05 | O suporte atribui o pedido a um técnico e define a prioridade. | Substituído pela atribuição automática. | — |
| RF06 | O técnico atualiza o estado e adiciona comentários. | Comentários: opcional C. | Opcional |
| RF07 | O administrador gere utilizadores, perfis, permissões e software. | O administrador **consulta** utilizadores, software e chaves, e **revoga** chaves. A gestão completa (criar/editar) é opcional B. | Principal / Opcional |
| RF08 | Listar e filtrar pedidos por estado, prioridade e técnico. | **Registos de atividade**: filtrar por utilizador, software, estado e datas. | Principal |

### 4.2 Requisitos não funcionais

| Código | Texto (PL02) | Como se cumpre |
|---|---|---|
| RNF01 | Só acessível na rede interna e exige autenticação em qualquer acesso. | Servidor só acessível pela rede privada (Tailscale) atrás de um proxy. Todas as rotas da API, exceto o login e a saúde, exigem sessão. |
| RNF02 | Cada utilizador só vê e faz o que o seu perfil permite. | Verificação de perfil no backend em cada rota de administração. O frontend esconde os menus, mas **a regra vive no backend**. |
| RNF03 | Registar todas as alterações a um pedido (quem, o quê e quando). | Cada ação cria **uma linha nova** na `fact_pedido`, com `id_autor` e `timestamp`. Nunca se faz `UPDATE` nem `DELETE` na tabela de factos. |
| RNF04 | Validar os campos obrigatórios antes de aceitar um pedido. | Software e justificação são obrigatórios. Valida-se no frontend (feedback rápido) e **sempre no backend**. |
| RNF05 | Interface simples, um pedido em poucos passos e sem formação. | Pedir uma chave são dois passos: escolher o software e carregar em «Pedir chave». |

### 4.3 Regras de negócio

| Código | Regra | Fase |
|---|---|---|
| RNG01 | Todos os pedidos têm de ser aprovados pelo responsável do colaborador antes de serem executados. No enableIT: todo o pedido de software com `requer_aprovacao = sim` (nos dados de teste, todo o software com licença) fica «Pendente de aprovação» até ser aprovado pelo responsável. Se o colaborador não tiver responsável (topo da hierarquia), a chave é entregue logo. Um técnico ou administrador pode aprovar ou rejeitar como substituto. | Principal |
| RNG02 | Um responsável não pode aprovar os seus próprios pedidos; estes vão para o seu superior. No topo da hierarquia, vão para um aprovador designado. No enableIT: ninguém decide os seus próprios pedidos (nem técnicos nem administradores); o pedido de um responsável vai para o `id_responsavel` dele; no topo, a chave é entregue logo. | Principal |
| RNG03 | Um pedido rejeitado tem de ter motivo e fica fechado. | Principal: todo o pedido recusado tem motivo (`id_motivo_recusa`). Quem rejeita escolhe um motivo das categorias de rejeição (Sem justificação, Alternativa existente, Custo/licenças, Segurança); os da categoria «Regra automática» e «Revogação» não servem. |
| RNG04 | Um colaborador não pode ter mais do que um pedido em aberto **para o mesmo software**. No enableIT: «em aberto» = à espera de aprovação **ou** com a chave ativa. | Principal |
| RNG05 | Software com licença por utilizador só é entregue se existir uma licença disponível. No enableIT: só se entrega uma chave **Ativa, dentro da validade e livre**. | Principal |
| RNG06 (nova) | **Limite de pedidos à espera de aprovação por colaborador**: no máximo `MAX_PEDIDOS_PENDENTES` (valor por omissão: **3**, configurável) pedidos «Pendente de aprovação» ao mesmo tempo. O número de chaves ativas não tem limite. (Decisão de 2026-11-30.) | Principal |
| RNG07 (nova) | **Só entra quem tem email da empresa**: o email tem de terminar em `@EMPRESA_DOMINIO` (por omissão `empresa.pt`) e o utilizador tem de existir na `dim_utilizador`. | Principal |
| RNG08 (nova) | **Revogar uma chave** é só para administradores, exige um motivo da categoria «Revogação» e **liberta a licença**, que volta a ficar disponível. | Principal |
| RNG09 (nova) | Só se podem pedir chaves de software com `disponivel = sim` e `requer_licenca = sim`. Software sem licença aparece com a indicação «não precisa de chave». | Principal |

---

## 5. Casos de uso do fluxo principal (descrição)

### UC01 · Entrar na aplicação (RF01, RNG07, RNF01)
1. [Utilizador] escreve o email e a palavra-passe e carrega em «Entrar».
2. [Sistema] confirma que o email é da empresa (RNG07).
3. [Sistema] confirma que o utilizador existe e que a palavra-passe está certa (hash bcrypt).
4. [Sistema] abre a sessão e mostra a página inicial do perfil: «Chaves» para colaboradores e técnicos, «Administração» para administradores.

Alternativas:
- **Email de outro domínio:** «Use o email da empresa (@empresa.pt).»
- **Email ou palavra-passe errados:** mensagem genérica «Email ou palavra-passe incorretos.», sem dizer qual dos dois falhou.

### UC02 · Pedir chave (RF02, RNF04, RNG01, RNG04, RNG05, RNG06, RNG09, RNF03)
1. [Colaborador] abre «Pedir chave».
2. [Sistema] mostra o software disponível; o que o colaborador já tem ou já pediu aparece bloqueado, com a razão (RNG04). **Não mostra quantas chaves estão livres** (é informação só para administradores); se não houver, o pedido é recusado com o RNG05.
3. [Colaborador] escolhe o software, escreve a justificação e carrega em «Pedir chave».
4. [Sistema] valida e aplica as regras **por esta ordem**: software pedível (RNG09) → sem pedido em aberto do mesmo software (RNG04) → abaixo do limite (RNG06) → existe licença livre (RNG05).
5. [Sistema] se o colaborador tem responsável e o software tem `requer_aprovacao = sim` (RNG01), grava uma linha «Pendente de aprovação» com o `id_responsavel` e mostra «Pedido enviado para aprovação de <responsável>». Se não (topo da hierarquia), escolhe logo a licença livre com o `id_licenca` mais baixo, grava uma linha «Concluído» e mostra **o código da chave**, com um botão «Copiar».

Alternativa: se uma regra falhar, o sistema **não entrega chave**, grava uma linha com o estado «Rejeitado» e o motivo automático (M01–M04), e mostra a mensagem dessa regra. Assim o administrador vê também as tentativas recusadas nos registos de atividade.

### UC04 · Aprovar ou rejeitar pedido (RF04, RNG01, RNG02, RNG03, RNF03)
1. [Responsável] abre «Aprovações» e vê os pedidos à espera da sua decisão: colaborador, software, justificação e data.
2. [Técnico/Administrador] vê os mesmos pedidos e, com o filtro «Todos os pendentes», também os de qualquer outro responsável (substituto).
3. [Aprovador] carrega em «Aprovar». O sistema volta a aplicar RNG09 → RNG04 → RNG06 → RNG05 (sem contar o próprio pedido), escolhe a licença livre com o `id_licenca` mais baixo e grava uma linha «Concluído» com a licença e `id_autor` = aprovador. O colaborador passa a ver o código.
4. Ou carrega em «Rejeitar», escolhe o motivo (RNG03) e um comentário opcional. O sistema grava uma linha «Rejeitado» com o motivo e `id_autor` = aprovador.

Regras: ninguém decide os seus próprios pedidos (RNG02); só decide o `id_responsavel` do pedido, um técnico ou um administrador; um pedido que já não está pendente não se decide outra vez. Se ao aprovar uma regra falhar (por exemplo, já não há chaves livres), o pedido fica «Rejeitado» com o motivo automático.

### UC03 · As minhas chaves (RF03)
- Lista os pedidos do colaborador: software, código da chave (escondido, com «Mostrar» e «Copiar»), data e estado («À espera de aprovação», «Ativa», «Revogada», «Recusado»).
- Cada linha abre o histórico desse pedido, com todas as linhas da `fact_pedido`.
- Se a licença de uma chave ativa já passou a data de validade, aparece um aviso.

### UC08 · Registos de atividade (RF08, RNF03), só administradores
- Tabela com as linhas da `fact_pedido`, das mais recentes para as mais antigas: data e hora, pedido, colaborador, software, licença, estado, motivo, comentário e autor.
- Filtros: utilizador, software, estado, intervalo de datas.

### UC09/UC10 · Consultar utilizadores, software e chaves, só administradores
- **Utilizadores:** nome, email, departamento, perfil, responsável, n.º de chaves ativas. Cada nome abre a **ficha do utilizador**: os pedidos e as chaves dessa pessoa, com «Revogar» nas chaves ativas (UC11).
- **Software:** nome, fabricante, versão, requer licença, disponível, total de chaves, livres, em uso, expiradas.
- **Chaves (licenças):** id, software, código, estado da licença (Ativa/Expirada), validade, **em uso por** (nome) ou «livre». Cada chave em uso tem o botão «Revogar».

### UC11 · Revogar chave (RNG08, RNF03), só administradores
1. [Administrador] carrega em «Revogar» numa chave em uso.
2. [Sistema] pede o motivo (lista da categoria «Revogação») e um comentário opcional, e pede confirmação.
3. [Sistema] grava uma linha nova para o mesmo pedido, com o estado «Revogado», `id_licenca` vazio, o motivo e `id_autor` = administrador.
4. A licença volta a ficar livre e o colaborador vê a chave como «Revogada».

---

## 6. Modelo de dados (PL04, modelo em estrela)

### 6.1 Ideia principal

- **`fact_pedido`, 1 linha = 1 alteração de um pedido.** Cada vez que um pedido é criado ou muda, entra uma linha nova com os dados do pedido depois da alteração. O `id_pedido` repete-se em todas as linhas do mesmo pedido.
- **Estado atual de um pedido** = a sua linha mais recente (maior `timestamp`; em empate, maior `id_registo`). Todas as linhas juntas são o **histórico**.
- **Uma licença está em uso** se a linha mais recente de algum pedido tiver esse `id_licenca` e o estado «Concluído». Isto não se guarda: calcula-se.
- **Chave ativa de um colaborador** = pedido dele cuja linha mais recente tem o estado «Concluído» e um `id_licenca`.
- Uma só `dim_utilizador`, ligada à tabela de factos várias vezes: colaborador, responsável, técnico e autor.

### 6.2 Tabelas

Os nomes dos campos são **exatamente** os da PL04. As linhas marcadas com ★ são acrescentos do enableIT (secção 6.3).

**dim_utilizador**

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_utilizador | VARCHAR(10) PK | não | Código interno (ex.: U001) |
| nome | VARCHAR(100) | não | Nome completo |
| email | VARCHAR(150) UNIQUE | não | Email da empresa (ex.: ana.silva@empresa.pt), guardado em minúsculas |
| departamento | VARCHAR(80) | não | Ex.: Contabilidade |
| perfil | VARCHAR(20) CHECK | não | `Colaborador`, `Técnico` ou `Administrador`. Ser responsável resulta da hierarquia, não do perfil |
| id_responsavel | VARCHAR(10) FK → dim_utilizador | sim | Responsável atual. Só o topo da hierarquia (aprovador designado) fica vazio |
| ★ palavra_passe_hash | VARCHAR(100) | não | Hash bcrypt da palavra-passe (nunca a palavra-passe em claro) |

**dim_software**

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_software | VARCHAR(10) PK | não | Ex.: SW003 |
| nome | VARCHAR(100) | não | Ex.: Power BI Pro |
| descricao | TEXT | sim | Para que serve |
| fabricante | VARCHAR(80) | não | Ex.: Microsoft |
| versao | VARCHAR(30) | sim | Ex.: 2.137 |
| requer_licenca | BOOLEAN | não | Precisa de chave por utilizador? |
| disponivel | BOOLEAN | não | Aparece na lista para novos pedidos? |
| ★ requer_aprovacao | BOOLEAN DEFAULT false | não | Se sim, o pedido precisa de aprovação do responsável (RNG01) |

**dim_licenca** (uma linha por chave)

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_licenca | VARCHAR(10) PK | não | Ex.: L0042 |
| id_software | VARCHAR(10) FK → dim_software | não | Programa da licença |
| codigo | VARCHAR(100) UNIQUE | não | **A chave** dada pelo fabricante (fictícia nos dados de teste) |
| estado | VARCHAR(10) CHECK | não | Validade: `Ativa` ou `Expirada`. Se está ocupada vê-se nos pedidos |
| data_fim_validade | DATE | não | Até quando a licença é válida |

**dim_data** (uma linha por dia)

| Campo | Tipo | Descrição |
|---|---|---|
| data | DATE PK | Dia |
| dia_semana | VARCHAR(15) | Ex.: quinta-feira |
| mes | SMALLINT | 1–12 |
| trimestre | VARCHAR(2) | T1–T4 |
| ano | SMALLINT | Ex.: 2026 |

Preenche-se com `generate_series` de 2025-01-01 a 2030-12-31, com os nomes dos dias em português.

**dim_motivo_recusa**

| Campo | Tipo | Descrição |
|---|---|---|
| id_motivo_recusa | VARCHAR(10) PK | Ex.: M03 |
| motivo | VARCHAR(150) | Texto do motivo |
| categoria | VARCHAR(40) | Ex.: Regra automática, Revogação, Segurança, Custo/licenças, Sem justificação, Alternativa existente |

**fact_pedido** (tabela de factos)

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_registo | BIGSERIAL PK | não | Identificador de cada linha |
| id_pedido | INTEGER | não | N.º do pedido; repete-se em todas as linhas do pedido. Pedidos novos tiram o número da sequência `seq_id_pedido` (começa em 1100) |
| timestamp | TIMESTAMPTZ DEFAULT now() | não | Data e hora exata da alteração |
| data | DATE FK → dim_data | não | Parte da data do `timestamp`; é a ligação à `dim_data` |
| id_colaborador | FK → dim_utilizador | não | Dono do pedido |
| id_responsavel | FK → dim_utilizador | sim | Responsável do colaborador na altura do pedido |
| id_tecnico | FK → dim_utilizador | sim | Não se usa no fluxo principal |
| id_software | FK → dim_software | não | Programa pedido |
| id_licenca | FK → dim_licenca | sim | Chave entregue; vazio se recusado ou revogado |
| id_motivo_recusa | FK → dim_motivo_recusa | sim | Motivo da recusa ou da revogação |
| ★ id_autor | FK → dim_utilizador | não | **Quem fez esta alteração** (o colaborador ao pedir, o aprovador ao aprovar ou rejeitar, o administrador ao revogar) |
| tipo | VARCHAR(12) CHECK | não | `Instalação` ou `Ativação`. Pedir chave = `Ativação` |
| comentario | TEXT | sim | Na criação, a justificação; na revogação, detalhes do motivo |
| urgencia | VARCHAR(5) CHECK | sim | `baixa`, `média`, `alta`. Não se usa no fluxo principal |
| prioridade | VARCHAR(5) CHECK | sim | `baixa`, `média`, `alta`. Não se usa no fluxo principal |
| estado | VARCHAR(25) CHECK | não | `Pendente de aprovação`, `Aprovado`, `Rejeitado`, `Em execução`, `Concluído`, ★`Revogado` |

Restrições e índices: `UNIQUE (id_pedido, timestamp)` (como diz a PL04) e índices em `(id_pedido, timestamp DESC)`, `id_colaborador` e `id_licenca`.

**Vista `v_pedido_atual`**: a linha mais recente de cada pedido, com `SELECT DISTINCT ON (id_pedido) ... ORDER BY id_pedido, timestamp DESC, id_registo DESC`. As regras e os ecrãs leem desta vista, para não repetir a lógica.

**Rótulos nos ecrãs:** `Pendente de aprovação` → «À espera de aprovação» · `Concluído` com licença → «Ativa» · `Revogado` → «Revogada» · `Rejeitado` → «Recusado».

### 6.3 O que mudou em relação à PL04 (e porquê)

| # | Mudança | Porquê |
|---|---|---|
| M1 | `fact_pedido.id_autor` | RNF03 pede «quem alterou». A PL04 só guardava colaborador, responsável e técnico, e o administrador que revoga não cabia em nenhum. No pitch já tínhamos prometido guardar o autor de cada linha. |
| M2 | Estado `Revogado` | O enunciado pede a revogação de chaves (UC11). |
| M3 | Coluna `fact_pedido.data` (FK para `dim_data`) | Na PL04, o `timestamp` ligava à `dim_data` «pela parte da data». Numa base de dados real a FK precisa de uma coluna do tipo DATE. |
| M4 | `dim_utilizador.palavra_passe_hash` | Para a autenticação (RF01). O professor pediu hash seguro e não cifragem. |
| M5 | `dim_software.requer_aprovacao` | Diz que software precisa de aprovação (RNG01). Nos dados de teste é todo o software com licença. |
| M6 | Recusas automáticas gravadas na `fact_pedido` | Na PL03 um pedido inválido não era gravado. Agora fica registado com o motivo, para o administrador ver as tentativas recusadas nos registos de atividade. |
| M7 | Motivos com a categoria «Revogação» | A revogação reaproveita a `dim_motivo_recusa` em vez de criar uma tabela nova. |

---

## 7. API (contrato)

Prefixo `/api`. Tudo em JSON. A sessão vai num cookie `sessao` (JWT, httpOnly, SameSite=Strict). Documentação automática em `/api/docs`.

| Método e rota | Quem | Faz |
|---|---|---|
| `GET /api/saude` | todos | Diz se a API e a base de dados respondem |
| `POST /api/auth/login` | todos | `{email, palavra_passe}` → abre a sessão (UC01) |
| `POST /api/auth/logout` | autenticado | Fecha a sessão |
| `GET /api/auth/eu` | autenticado | Dados do utilizador da sessão |
| `GET /api/software` | autenticado | Software disponível, **sem** o n.º de chaves livres (UC02, passo 2) |
| `POST /api/pedidos` | autenticado | `{id_software, justificacao}` → pede a chave (UC02). 201 com `{id_pedido, estado, codigo, aprovador}` (código só se a chave for entregue logo), ou 409 com o motivo |
| `GET /api/aprovacoes?todos=` | responsável, técnico, admin | Pedidos pendentes para mim; `todos=true` (só técnico/admin) mostra todos os pendentes (UC04) |
| `GET /api/aprovacoes/motivos` | autenticado | Motivos de rejeição (RNG03) |
| `POST /api/aprovacoes/{id_pedido}/aprovar` | aprovador | Aprova e entrega a chave (UC04) |
| `POST /api/aprovacoes/{id_pedido}/rejeitar` | aprovador | `{id_motivo_recusa, comentario?}` → rejeita (UC04, RNG03) |
| `GET /api/pedidos/meus` | autenticado | As minhas chaves (UC03) |
| `GET /api/pedidos/{id_pedido}/historico` | dono ou admin | Linhas do pedido (UC03) |
| `GET /api/admin/utilizadores` | admin | UC09 |
| `GET /api/admin/utilizadores/{id_utilizador}` | admin | Ficha do utilizador: dados e pedidos (com o código das chaves ativas) |
| `GET /api/admin/software` | admin | UC10 |
| `GET /api/admin/licencas` | admin | UC10 (com «em uso por») |
| `GET /api/admin/registos` | admin | UC08, filtros `?id_utilizador=&id_software=&estado=&desde=&ate=` |
| `GET /api/admin/motivos?categoria=Revogação` | admin | Lista de motivos de revogação |
| `POST /api/admin/pedidos/{id_pedido}/revogar` | admin | `{id_motivo_recusa, comentario?}` → UC11 |

Erros: 400 dados inválidos · 401 sem sessão · 403 perfil sem permissão · 404 não existe · 409 regra de negócio violada (com `{codigo_regra, mensagem}`).

**Concorrência ao pedir e ao aprovar:** tudo numa só transação. Primeiro tranca a linha do colaborador e depois a do software (`SELECT ... FOR NO KEY UPDATE`), sempre por esta ordem. Assim, dois pedidos da mesma pessoa não passam o limite, um pedido não é aprovado duas vezes e duas pessoas nunca recebem a mesma chave (a escolha da chave corre depois do trancamento e já vê a chave entregue pelo anterior). Usa-se `NO KEY UPDATE` e não `UPDATE` para não bloquear as chaves estrangeiras da `fact_pedido` (evita deadlocks). (Decisão de 2026-11-30: substitui o `FOR UPDATE SKIP LOCKED` na licença, que em *read committed* podia entregar a mesma chave a duas pessoas.)

---

## 8. Dados de teste (fictícios)

Domínio da empresa: **empresa.pt**. Palavra-passe de todos os utilizadores de teste: **`Demo1234!`**. O hash é gerado no próprio seed com `pgcrypto`: `crypt('Demo1234!', gen_salt('bf'))`, compatível com bcrypt.

**Utilizadores**

| id | Nome | Email | Departamento | Perfil | Responsável |
|---|---|---|---|---|---|
| U001 | Ana Silva | ana.silva@empresa.pt | Contabilidade | Colaborador | U010 |
| U002 | Bruno Lopes | bruno.lopes@empresa.pt | Contabilidade | Colaborador | U010 |
| U003 | Carla Mendes | carla.mendes@empresa.pt | Marketing | Colaborador | U011 |
| U004 | Diogo Ferreira | diogo.ferreira@empresa.pt | Marketing | Colaborador | U011 |
| U010 | Rui Costa | rui.costa@empresa.pt | Contabilidade | Colaborador (responsável da equipa) | U020 |
| U011 | Sara Nunes | sara.nunes@empresa.pt | Marketing | Colaborador (responsável da equipa) | U020 |
| U020 | Helena Reis | helena.reis@empresa.pt | Direção | Colaborador (aprovadora designada, topo) | — |
| U030 | Pedro Santos | pedro.santos@empresa.pt | Suporte IT | Técnico | U020 |
| U040 | Marta Pinto | marta.pinto@empresa.pt | Suporte IT | Administrador | U020 |
| U102 | Responsável Teste | responsavel@empresa.pt | Testes | Colaborador (topo, conta de teste) | — |
| U101 | Admin Teste | admin@empresa.pt | Testes | Administrador (conta de teste) | U102 |
| U103 | Colaborador Teste | colaborador@empresa.pt | Testes | Colaborador (conta de teste) | U102 |
| U104 | Técnico Teste | tecnico@empresa.pt | Testes | Técnico (conta de teste) | U102 |

**Software**

| id | Nome | Fabricante | Versão | Requer licença | Disponível |
|---|---|---|---|---|---|
| SW001 | SAP GUI | SAP | 7.70 | sim | sim |
| SW002 | Adobe Acrobat Pro | Adobe | 2025 | sim | sim |
| SW003 | Power BI Pro | Microsoft | 2.137 | sim | sim |
| SW004 | Visual Studio Professional | Microsoft | 2022 | sim | sim |
| SW005 | PyCharm Professional | JetBrains | 2025.3 | sim | sim |
| SW006 | Notepad++ | Don Ho | 8.8 | **não** | sim |
| SW007 | AutoCAD | Autodesk | 2026 | sim | **não** |

Todo o software com licença tem `requer_aprovacao = sim`.

**Licenças** (códigos fictícios no formato `XXXXX-XXXXX-XXXXX-XXXXX`)
- SAP GUI: L0010 e L0011, **ambas em uso** (Rui e Bruno). Serve para demonstrar «sem chaves disponíveis».
- Adobe Acrobat Pro: L0020 em uso (Ana), L0021 livre, L0022 **Expirada** (validade 2025-12-31).
- Power BI Pro: L0040 a L0044. A **L0042 está em uso pela Ana, no pedido 1024** (o exemplo de todo o CVDA).
- Visual Studio: L0030 em uso (Diogo), L0031 a L0033 livres.
- PyCharm: L0050 livre (foi revogada à Carla) e L0051 livre.
- Validade das licenças ativas: 2027-12-31.

**Motivos**
- Regra automática: M01 «Limite de pedidos à espera de aprovação atingido», M02 «Já tem uma chave ativa para este software», M03 «Sem chaves disponíveis para este software», M04 «Software indisponível ou sem chave».
- Revogação: M10 «Colaborador saiu da empresa», M11 «Já não precisa do software», M12 «Uso indevido da chave», M13 «Chave comprometida».
- Rejeição pelo aprovador (RNG03): M20 «Sem justificação suficiente» (Sem justificação), M21 «Já existe alternativa aprovada» (Alternativa existente), M22 «Custo elevado» (Custo/licenças), M23 «Risco de segurança» (Segurança).

**Histórico inicial (`fact_pedido`, novembro de 2026)**: cada pedido concluído tem duas linhas, «Pendente de aprovação» (autor: o colaborador) e «Concluído» (autor: o aprovador).
- 1024 · Ana · Power BI · L0042 · aprovado pelo Rui
- 1025 · Rui · SAP GUI · L0010 · aprovado pela Helena (o pedido de um responsável vai para o superior)
- 1026 · Bruno · SAP GUI · L0011 · aprovado pelo Rui
- 1027 · Ana · Adobe Acrobat · L0020 · aprovado pelo Rui
- 1028 · Diogo · Visual Studio · L0030 · aprovado pela Sara
- 1029 · Carla · PyCharm · L0050 · aprovado pela Sara → depois Revogado pela Marta (M11)
- 1030 · Carla · SAP GUI · Rejeitado (M03, recusa automática ao pedir)

**Guião de demonstração (é também o teste E2E)**
1. A Ana entra. Tem 2 chaves ativas (Power BI e Acrobat).
2. Pede o Visual Studio: o pedido fica **à espera de aprovação** do Rui (RNG01).
3. Volta a «Pedir chave»: o Visual Studio aparece bloqueado («Já pediu») e o Power BI e o Acrobat também («Já tem esta chave») (RNG04).
4. Tenta entrar com `ana@gmail.com` e é recusada: **email da empresa** (RNG07).
5. O Rui entra, abre «Aprovações» e aprova o Visual Studio da Ana. A Ana vê o código.
6. A Marta (admin) entra, vê nos registos de atividade a aprovação do Rui, abre a ficha da Ana e **revoga** o Acrobat (M11).
7. A Ana pede o PyCharm. O Rui não está: o Pedro Santos (técnico) abre «Aprovações», escolhe «Todos os pendentes» e aprova.
8. A Carla pede o SAP GUI e é recusada: **sem chaves disponíveis** (RNG05).
9. A Carla pede o Acrobat, o Power BI e o Visual Studio (3 pedidos à espera) e, ao pedir o PyCharm, é recusada: **limite de pedidos à espera** (RNG06).
10. A Helena (topo da hierarquia) pede o Power BI e recebe o código logo, sem aprovação.

---

## 9. Ecrãs (com base nos wireframes da PL05)

Os ecrãs não têm design elaborado: estrutura clara, cinzentos e uma cor de destaque. O texto da interface é em português de Portugal.

| Ecrã | Quem | Conteúdo |
|---|---|---|
| Entrar | todos | Email, palavra-passe, «Entrar», mensagens de erro |
| Pedir chave | autenticado | Tabela de software: nome, fabricante, versão, «Pedir chave» (ou «Não precisa de chave»), campo de justificação; resultado: «à espera de aprovação» ou o código com «Copiar». Não mostra as chaves livres |
| As minhas chaves | autenticado | Tabela: software, código (escondido, com «Mostrar» e «Copiar»), data, estado; histórico de cada pedido |
| Aprovações | responsáveis, técnicos, admins | Pedidos pendentes para mim, com «Aprovar» e «Rejeitar» (motivo e comentário). Técnicos e admins têm o filtro «Todos os pendentes» (UC04) |
| Administração · Utilizadores | admin | Tabela da secção 5 (UC09) |
| Administração · Software | admin | Tabela com totais (UC10) |
| Administração · Chaves | admin | Tabela com «em uso por» e «Revogar» (UC10, UC11) |
| Administração · Registos de atividade | admin | Tabela com filtros (UC08) |

Cabeçalho fixo com o nome do utilizador, o perfil e «Sair». O menu de administração só aparece a administradores; «Aprovações» só aparece a quem tem pessoas a seu cargo, a técnicos e a administradores.

---

## 10. Decisões já tomadas com IA (para começar o `docs/registo-ia.md`)

| Data | Decisão | Papel da IA | Validação do grupo |
|---|---|---|---|
| 2026-11 (CVDA) | Modelo em estrela com 1 linha por alteração | Proposta e revisão do modelo (Claude) | Discutido e aprovado pelo grupo na PL04 |
| 2026-11-30 | Seguir o fluxo do enunciado DEVPROJ e deixar a aprovação para a fase opcional | Comparação do CVDA com o enunciado (Claude) | Confirmado pelo Pedro; **por validar pelo resto do grupo** |
| 2026-11-30 | Stack: FastAPI + React (TypeScript) + PostgreSQL, com Docker Compose | Nenhum: sugerida pelo Pedro | **Por validar pelo resto do grupo** |
| 2026-11-30 | SQL explícito (psycopg) em vez de ORM | Recomendação para o código ficar fácil de explicar (Claude) | **Por validar pelo grupo** |
| 2026-11-30 | Plano de trabalho por fases | Rascunho com a IA | Revisto pelo Pedro |

---

## 11. Glossário

- **Chave / licença:** o código que ativa um programa. Uma linha da `dim_licenca`.
- **Chave ativa:** chave entregue a um colaborador e ainda não revogada.
- **Pedido em aberto:** pedido à espera de aprovação ou com a chave ativa (RNG04, RNG06).
- **Aprovador:** o `id_responsavel` do pedido; um técnico ou administrador pode substituí-lo.
- **Chave livre:** licença `Ativa`, dentro da validade e que não está em nenhum pedido ativo.
- **Pedido:** o conjunto das linhas da `fact_pedido` com o mesmo `id_pedido`.
- **Registo de atividade:** cada linha da `fact_pedido`, vista pelo administrador.
