# Contexto do projeto enableIT

Este ficheiro é a fonte de verdade do enableIT: requisitos, regras de negócio, casos de uso, modelo de dados, API, dados de teste e ecrãs, **na versão atual da aplicação**. Vem do trabalho do módulo **CVDA** (PL01 a PL06) e dos dois enunciados do módulo **DEVPROJ SUP**. As regras antigas que foram substituídas já não estão aqui: a evolução de cada decisão, com as alternativas e o porquê, está em [`decisoes.md`](decisoes.md).

Grupo 2 · Support & Eng Stream · Academia Natixis: Inês Rodrigues, Inês Silva, João Costa, Pedro Raposo.

---

## 1. O que os enunciados pedem (DEVPROJ SUP)

### 1.1 Enunciado geral: «Projeto de Desenvolvimento de Solução»

- Dar continuidade ao trabalho do CVDA e concretizá-lo numa **solução funcional simples**. Não é preciso uma aplicação completa: basta o **fluxo principal a funcionar de ponta a ponta**.
- Pode usar-se IA generativa. O grupo **tem de compreender e explicar tudo o que entrega**, validar os resultados e **registar o uso de IA nas decisões principais**.
- **Coerência com o CVDA**: partir do trabalho anterior, simplificando o que for necessário e **justificando as alterações**.
- Gestão: metodologia leve, com **backlog reduzido e quadro simples, visível**.
- Partilha: pasta (ou repositório) **organizada**. A organização conta para a avaliação.
- Nível opcional: aplicação com backend e frontend (é o que fizemos). Não substitui o essencial: primeiro o fluxo funcional.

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

## 3. Âmbito: do CVDA ao enableIT

O enunciado do DEVPROJ pede que o colaborador peça uma chave e receba o código. O grupo decidiu manter a **hierarquia de aprovação** e o **técnico de suporte** do CVDA, porque são eles que dão sentido ao problema de partida (pedidos sem fluxo de aprovação e sem dono no suporte). O fluxo principal é:

```
Pedir  →  Pendente de aprovação  →  Aprovado  →  Em execução  →  Concluído
            (o responsável aprova)    (um técnico assume)   (o técnico entrega a chave
                                                              ou marca como instalado)
```

- **Aprovação (UC04):** cada pedido vai para o responsável do colaborador (`id_responsavel`); o pedido de um responsável vai para o superior dele. O responsável só aprova ou rejeita: **não vê chaves**.
- **Exceções à aprovação:** quem não tem responsável (o topo da hierarquia) e os técnicos fazem pedidos que **nascem «Aprovado»** e seguem logo para o Suporte IT. No caso do topo, não há ninguém acima para aprovar. No caso dos técnicos, são eles próprios o Suporte IT e o pedido é tratado por um colega.
- **Substitutos:** técnicos e administradores podem aprovar ou rejeitar qualquer pedido pendente, com o filtro «Todos os pendentes». A aplicação não regista ausências, por isso não é preciso confirmar que o responsável está ausente: a decisão fica registada com o nome de quem a tomou (RNF03), e o administrador pode sempre verificá-la nos registos de atividade. Assim, um pedido nunca fica parado só porque o responsável não está.
- **Ninguém trata dos seus próprios pedidos** (RNG02): nem para aprovar, nem para assumir, entregar ou rejeitar.
- **Execução (UC05, UC06):** um técnico assume o pedido aprovado e entrega a chave, escolhida automaticamente (a livre de número mais baixo). Se o software não usar chave, o técnico instala-o fora da aplicação e marca o pedido como instalado. **A aplicação não instala nada**: só regista que a instalação foi feita.
- **Administração:** o administrador consulta tudo, revoga chaves e, para testar, pode criar chaves novas.
- **Modelo de dados:** o modelo em estrela da PL04, com as alterações mínimas da secção 6.3.

### 3.1 Casos de uso: CVDA → enableIT

| CVDA (PL03) | No enableIT | Quem |
|---|---|---|
| UC01 Autenticar utilizador | Entrar com o email da empresa e a palavra-passe | Todos |
| UC02 Submeter pedido | **Pedir um programa**: com chave (ativação) ou sem chave (instalação) | Todos |
| UC03 Consultar estado do pedido | **As minhas chaves**: código, estado e histórico de cada pedido | Todos |
| UC04 Aprovar ou rejeitar pedido | **Aprovações**: o responsável (ou um técnico ou administrador, como substituto) aprova ou rejeita | Responsável, técnico, administrador |
| UC05 Atribuir e priorizar pedido | **Assumir pedido**: o técnico atribui a si próprio um pedido aprovado. A prioridade não se usa | Técnico, administrador |
| UC06 Atualizar estado do pedido | **Executar pedido**: entregar a chave, marcar como instalado ou rejeitar | Técnico que assumiu, administrador |
| UC07 Comentar pedido | Comentários no pedido | Opcional C (não feito) |
| UC08 Pesquisar pedidos | **Registos de atividade**, com filtros | Administrador |
| UC09 Gerir utilizadores e perfis | **Consultar utilizadores** e a ficha de cada um. Criar e editar: opcional B (não feito) | Administrador |
| UC10 Gerir software e licenças | **Consultar software e chaves**, e **criar chaves para testar**. Editar: opcional B (não feito) | Administrador |
| — (novo) | **UC11 Revogar chave** | Administrador |

---

## 4. Requisitos (PL02), com a adaptação ao enableIT

Os códigos mantêm-se iguais aos da PL02, para a rastreabilidade. As regras novas continuam a numeração (RNG06 em diante).

### 4.1 Requisitos funcionais

| Código | Texto original (PL02) | No enableIT |
|---|---|---|
| RF01 | Os utilizadores autenticam-se com nome de utilizador e palavra-passe. | Autenticação com o **email da empresa** e palavra-passe. |
| RF02 | O colaborador submete um pedido de instalação ou ativação, escolhendo o software da lista e indicando justificação e urgência. | O colaborador escolhe o software da lista e escreve uma justificação. O pedido é de **ativação** (software com chave) ou de **instalação** (sem chave). A urgência não se usa. |
| RF03 | O colaborador consulta o estado e o histórico dos seus pedidos e recebe notificações na aplicação. | O colaborador vê as suas chaves (código e estado) e o histórico de cada pedido. Notificações: opcional D (não feito). |
| RF04 | O responsável aprova ou rejeita os pedidos da equipa, com motivo na rejeição. | Igual. Técnicos e administradores podem decidir como substitutos. Ao aprovar, o pedido segue para o Suporte IT. |
| RF05 | O suporte atribui o pedido a um técnico e define a prioridade. | Um técnico **assume** um pedido aprovado, que fica «Em execução» em nome dele. A prioridade não se usa (os pedidos aparecem do mais antigo para o mais recente). |
| RF06 | O técnico atualiza o estado e adiciona comentários. | O técnico que assumiu **conclui** o pedido (entrega a chave ou marca como instalado) ou **rejeita-o** com um motivo. Comentários livres: opcional C (não feito). |
| RF07 | O administrador gere utilizadores, perfis, permissões e software. | O administrador **consulta** utilizadores, software e chaves, **revoga** chaves e **cria chaves para testar**. A gestão completa é o opcional B (não feito). |
| RF08 | Listar e filtrar pedidos por estado, prioridade e técnico. | **Registos de atividade**: filtrar por colaborador, software, estado e datas. |

### 4.2 Requisitos não funcionais

| Código | Texto (PL02) | Como se cumpre |
|---|---|---|
| RNF01 | Só acessível na rede interna e exige autenticação em qualquer acesso. | No servidor, só se chega pela rede privada, atrás de um proxy. Todas as rotas da API, exceto o login e a saúde, exigem sessão. |
| RNF02 | Cada utilizador só vê e faz o que o seu perfil permite. | O backend verifica o perfil em cada rota (403 se não puder). O frontend esconde os menus e mostra «Sem permissão» a quem abre o endereço de uma página que não é para o seu perfil. |
| RNF03 | Registar todas as alterações a um pedido (quem, o quê e quando). | Cada ação cria **uma linha nova** na `fact_pedido`, com `id_autor` e `timestamp`. A própria base de dados recusa `UPDATE`, `DELETE` e `TRUNCATE` na tabela de factos. |
| RNF04 | Validar os campos obrigatórios antes de aceitar um pedido. | Software e justificação são obrigatórios. Valida-se no frontend (resposta rápida) e **sempre no backend**. |
| RNF05 | Interface simples, um pedido em poucos passos e sem formação. | Pedir são dois passos: escolher o programa e dizer para que é. |

### 4.3 Regras de negócio

**Pedido em curso** = pedido cujo estado atual é «Pendente de aprovação», «Aprovado» ou «Em execução».

| Código | Regra no enableIT |
|---|---|
| RNG01 | Todo o pedido passa pela aprovação do responsável do colaborador antes de ser executado. Exceções: quem não tem responsável (topo da hierarquia) e os técnicos fazem pedidos que nascem «Aprovado» e seguem para o Suporte IT. Um técnico ou administrador pode aprovar ou rejeitar como substituto. Um pedido só avança a partir do estado certo (não se aprova duas vezes, não se entrega sem estar assumido). |
| RNG02 | Ninguém trata dos seus próprios pedidos: nem aprovar, nem assumir, entregar ou rejeitar (também técnicos e administradores). O pedido de um responsável vai para o superior dele. Ninguém é o seu próprio responsável (a base de dados recusa). |
| RNG03 | Um pedido rejeitado tem sempre um motivo e fica fechado. Quem rejeita escolhe um motivo das categorias de rejeição (Sem justificação, Alternativa existente, Custo/licenças, Segurança). Os motivos «Regra automática» e «Revogação» não servem para rejeitar. |
| RNG04 | Não se pede um programa que já se tem (chave ativa ou programa instalado) nem um que já tem um pedido em curso. Em «Pedir chave», esses programas aparecem bloqueados, com a razão. Se o pedido chegar à API, é recusado com o motivo M02. |
| RNG05 | Só se entrega uma chave **Ativa, dentro da validade e livre**. Verifica-se na entrega, pelo técnico: num pedido em execução, um aviso diz quantas chaves livres há. Sem nenhuma, «Entregar chave» fica desativado e o técnico espera que fique uma livre ou rejeita o pedido com um motivo. Se a entrega chegar à API sem chave livre (por exemplo, dois técnicos a entregar a última chave ao mesmo tempo), o pedido fica «Rejeitado» com o motivo M03. Quem pede e quem aprova nunca sabem quantas chaves há. |
| RNG06 (nova) | Cada colaborador tem no máximo `MAX_PEDIDOS_EM_CURSO` pedidos em curso (por omissão **3**, configurável). O número de chaves ativas não tem limite. Acima do limite, o pedido é recusado com o motivo M01. |
| RNG07 (nova) | Só entra quem tem email da empresa: o email tem de terminar em `@EMPRESA_DOMINIO` (por omissão `empresa.pt`) e o utilizador tem de existir na `dim_utilizador`. |
| RNG08 (nova) | Revogar uma chave é só para administradores e exige um motivo da categoria «Revogação». A chave fica **«Revogada» para sempre** e nunca volta a ser entregue. A linha «Revogado» do pedido guarda a chave (`id_licenca`), para se saber qual foi. A linha e a marcação da chave gravam-se na mesma transação. |
| RNG09 (nova) | Só se pede software com `disponivel = sim`. O software sem licença (`requer_licenca = não`) pede-se como **instalação** e termina «Concluído» sem chave, com o rótulo «Instalado». Se o software não estiver disponível, o pedido é recusado com o motivo M04. |

Ordem das verificações ao pedir: RNG09 → RNG04 → RNG06. Quando uma falha, grava-se uma linha «Rejeitado» com o motivo automático, para o administrador ver também as tentativas recusadas.

**Validade das chaves:** uma chave expirada nunca é entregue. Se uma chave já entregue passa a data de validade, continua a ser do colaborador (o pedido continua «Concluído»), e «As minhas chaves» mostra o aviso «A licença desta chave já passou a validade». Renovar licenças é compra de licenças, que está fora do âmbito.

**Pedidos em execução sem chaves:** não têm limite de tempo. Ficam «Em execução» até o técnico entregar (quando houver uma chave livre) ou rejeitar, e contam para o limite do RNG06.

---

## 5. Casos de uso (descrição)

### UC01 · Entrar na aplicação (RF01, RNG07, RNF01, RNF02)
1. [Utilizador] escreve o email e a palavra-passe e carrega em «Entrar».
2. [Sistema] confirma que o email é da empresa (RNG07).
3. [Sistema] confirma que o utilizador existe e que a palavra-passe está certa (hash bcrypt).
4. [Sistema] abre a sessão e mostra **sempre** a página inicial do perfil: «Administração» para administradores, «As minhas chaves» para os outros.

Alternativas:
- **Email de outro domínio:** «Use o email da empresa (@empresa.pt).»
- **Email ou palavra-passe errados:** mensagem genérica «Email ou palavra-passe incorretos.», sem dizer qual dos dois falhou.
- **Endereço de uma página que não é para o perfil:** a página «Sem permissão», com uma ligação para a página inicial.

### UC02 · Pedir um programa (RF02, RNF04, RNG01, RNG04, RNG06, RNG09, RNF03)
1. [Utilizador] abre «Pedir chave».
2. [Sistema] mostra o software disponível. O que o utilizador já tem ou já pediu aparece bloqueado, com a razão (RNG04). **Não mostra quantas chaves estão livres.**
3. [Utilizador] escolhe o programa, escreve a justificação e carrega em «Pedir».
4. [Sistema] aplica RNG09 → RNG04 → RNG06.
5. [Sistema] grava a primeira linha do pedido, de tipo «Ativação» (com chave) ou «Instalação» (sem chave):
   - «Pendente de aprovação», com o `id_responsavel`, e mostra «Fica à espera da aprovação de &lt;responsável&gt;»;
   - ou, se o utilizador não tem responsável ou é técnico, «Aprovado», e mostra «Segue logo para o Suporte IT».

Alternativa: se uma regra falhar, o sistema grava uma linha «Rejeitado» com o motivo automático (M01, M02 ou M04) e mostra a mensagem da regra.

### UC04 · Aprovar ou rejeitar pedido (RF04, RNG01, RNG02, RNG03, RNF03)
1. [Responsável] abre «Aprovações» e vê os pedidos à espera da sua decisão: colaborador, software, justificação e data.
2. [Técnico ou administrador] vê os seus e, com o filtro «Todos os pendentes», os de qualquer responsável (substituto).
3. [Aprovador] carrega em «Aprovar». O sistema confirma que quem aprova pode decidir este pedido (RNG02) e que ele ainda está pendente (RNG01), e grava uma linha «Aprovado». O pedido segue para «Entregas». As regras do pedido (RNG09, RNG04, RNG06) já foram verificadas ao pedir; as chaves (RNG05) só se verificam na entrega.
4. Ou carrega em «Rejeitar», escolhe o motivo (RNG03) e um comentário opcional. O sistema grava uma linha «Rejeitado».

### UC05 · Assumir pedido (RF05, RNG01, RNG02)
1. [Técnico ou administrador] abre «Entregas» e vê os pedidos «Por assumir» (aprovados, do mais antigo para o mais recente), com as chaves livres de cada programa. Não vê os seus próprios pedidos.
2. Carrega em «Assumir». O sistema grava uma linha «Em execução» com o `id_tecnico`. Se dois técnicos assumirem ao mesmo tempo, só um consegue.

### UC06 · Executar pedido (RF06, RNG05, RNG03, RNF03)
1. [Técnico que assumiu, ou administrador] vê o pedido em «Em execução», com um aviso de quantas chaves livres há.
2. Software com chave: carrega em «Entregar chave». O sistema escolhe a chave livre de número mais baixo e grava uma linha «Concluído» com a chave. O colaborador passa a ver o código. Sem chaves livres, o botão está desativado (RNG05).
3. Software sem chave: instala-o fora da aplicação e carrega em «Marcar como instalado». O sistema grava uma linha «Concluído» sem chave.
4. Ou carrega em «Rejeitar», com um motivo de rejeição (RNG03). Um pedido ainda por assumir também pode ser rejeitado aqui.

### UC03 · As minhas chaves (RF03)
- Em cima, as chaves ativas, com o código escondido («Mostrar» e «Copiar»).
- Em baixo, todos os pedidos: software, data e estado («À espera de aprovação», «Aprovado», «Em execução», «Ativa», «Instalado», «Revogada», «Recusado»).
- «Histórico» abre todas as linhas do pedido. A primeira diz «Pedido feito por…», com a justificação e o estado em que ficou.
- Se a licença de uma chave ativa já passou a validade, aparece um aviso.

### UC08 · Registos de atividade (RF08, RNF03), só administradores
- Cada linha da `fact_pedido`, das mais recentes para as mais antigas, 50 por página.
- **Dados guardados** em cada linha: data e hora, pedido, colaborador, software, chave, estado, motivo, comentário e autor.
- **No ecrã**, para caber na página, aparecem em 5 colunas: «Quando» (data e hora), «Pedido» (software, número do pedido e chave), «Colaborador», «Estado e motivo» (estado, motivo e comentário) e «Feito por».
- Filtros: colaborador, software, estado (os 6 estados), desde e até.

### UC09/UC10 · Utilizadores, software e chaves, só administradores
- **Utilizadores:** nome, email, departamento, perfil, responsável e n.º de chaves ativas. Cada nome abre a **ficha do utilizador**: os dados, as chaves ativas (com «Revogar», UC11) e todos os pedidos, cada um com o seu histórico.
- **Software:** nome, fabricante, versão, se requer licença, se está disponível, e o total de chaves: livres, em uso, expiradas e revogadas.
- **Chaves:** número, software, código, estado (Ativa, Expirada ou Revogada), validade e **em uso por** (com ligação para a ficha) ou «livre». Cada chave em uso tem «Revogar».
- **Nova chave (para testar):** um modal onde se escolhe o software (só os que usam chave); o código vem gerado e pode mudar-se, a validade vem preenchida, e o número (L0100, L0101...) é dado pela base de dados. A chave nasce «Ativa» e livre. É recusada se o software não usar chaves, se a validade já tiver passado ou se o código já existir.

### UC11 · Revogar chave (RNG08, RNF03), só administradores
1. [Administrador] carrega em «Revogar» numa chave em uso (na ficha do utilizador ou na lista de chaves).
2. [Sistema] pede o motivo (categoria «Revogação») e um comentário opcional.
3. [Sistema] grava uma linha «Revogado» no mesmo pedido, **com a chave**, o motivo e o administrador como autor, e marca a chave como «Revogada», tudo na mesma transação.
4. O colaborador vê a chave como «Revogada». A chave nunca volta a ser entregue.

---

## 6. Modelo de dados (PL04, modelo em estrela)

### 6.1 Ideia principal

- **`fact_pedido`, 1 linha = 1 alteração de um pedido.** Cada vez que um pedido é criado ou muda, entra uma linha nova com os dados do pedido depois da alteração. O `id_pedido` repete-se em todas as linhas do mesmo pedido.
- **Estado atual de um pedido** = a sua linha mais recente (maior `timestamp`; em empate, maior `id_registo`). Todas as linhas juntas são o **histórico**.
- **Uma licença está em uso** se a linha mais recente de algum pedido tiver esse `id_licenca` e o estado «Concluído». Isto não se guarda: calcula-se.
- Uma só `dim_utilizador`, ligada à tabela de factos várias vezes: colaborador, responsável, técnico e autor.

**Estados de uma chave:**

| Estado | Guardado ou calculado | Significa |
|---|---|---|
| Ativa | Guardado (`dim_licenca.estado`) | A licença é válida e pode ser usada |
| Expirada | Guardado, ou calculado pela data de validade | Já passou a validade: nunca é entregue |
| Revogada | Guardado | Foi revogada por um administrador: nunca volta a ser entregue |
| Em uso | Calculado | Está num pedido cujo estado atual é «Concluído» |
| Livre | Calculado | Ativa, dentro da validade e sem pedido «Concluído» |

### 6.2 Tabelas

Os nomes dos campos são os da PL04. Os marcados com ★ são acrescentos do enableIT (secção 6.3).

**dim_utilizador**

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_utilizador | VARCHAR(10) PK | não | Código interno (ex.: U001) |
| nome | VARCHAR(100) | não | Nome completo |
| email | VARCHAR(150) UNIQUE | não | Email da empresa, guardado em minúsculas |
| departamento | VARCHAR(80) | não | Ex.: Contabilidade |
| perfil | VARCHAR(20) CHECK | não | `Colaborador`, ★`Responsável` (tem pessoas a cargo), `Técnico` ou `Administrador` |
| id_responsavel | VARCHAR(10) FK → dim_utilizador | sim | Responsável atual. Só o topo da hierarquia fica vazio. Nunca é o próprio utilizador (CHECK) |
| ★ palavra_passe_hash | VARCHAR(100) | não | Hash bcrypt da palavra-passe (nunca a palavra-passe em claro) |

**dim_software**

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_software | VARCHAR(10) PK | não | Ex.: SW003 |
| nome | VARCHAR(100) | não | Ex.: Power BI Pro |
| descricao | TEXT | sim | Para que serve |
| fabricante | VARCHAR(80) | não | Ex.: Microsoft |
| versao | VARCHAR(30) | sim | Ex.: 2.137 |
| requer_licenca | BOOLEAN | não | Precisa de chave por utilizador? Se não, pede-se como instalação (RNG09) |
| disponivel | BOOLEAN | não | Aparece na lista para novos pedidos? |
| ★ requer_aprovacao | BOOLEAN DEFAULT false | não | Previsto para marcar o software que precisa de aprovação. **Não é usado pela aplicação**: o grupo decidiu que todos os pedidos seguem a hierarquia (RNG01). Fica no modelo para uma evolução futura |

**dim_licenca** (uma linha por chave)

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_licenca | VARCHAR(10) PK | não | Ex.: L0042. As chaves criadas na administração recebem o número da sequência ★`seq_id_licenca` (L0100, L0101...) |
| id_software | VARCHAR(10) FK → dim_software | não | Programa da licença |
| codigo | VARCHAR(100) UNIQUE | não | **A chave** dada pelo fabricante (fictícia nos dados de teste) |
| estado | VARCHAR(10) CHECK | não | `Ativa`, `Expirada` ou ★`Revogada`. Se está em uso vê-se nos pedidos |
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
| categoria | VARCHAR(40) | Regra automática, Revogação, Sem justificação, Alternativa existente, Custo/licenças ou Segurança |

**fact_pedido** (tabela de factos)

| Campo | Tipo | Nulo | Descrição |
|---|---|---|---|
| id_registo | BIGSERIAL PK | não | Identificador de cada linha |
| id_pedido | INTEGER | não | N.º do pedido; repete-se em todas as linhas. Pedidos novos tiram o número da sequência `seq_id_pedido` (começa em 1100) |
| timestamp | TIMESTAMPTZ DEFAULT now() | não | Data e hora exata da alteração |
| ★ data | DATE FK → dim_data | não | O dia do `timestamp` (hora de Lisboa); é a ligação à `dim_data`. Um CHECK garante que bate sempre com o `timestamp` |
| id_colaborador | FK → dim_utilizador | não | Dono do pedido |
| id_responsavel | FK → dim_utilizador | sim | Responsável do colaborador na altura do pedido |
| id_tecnico | FK → dim_utilizador | sim | Técnico que assumiu o pedido |
| id_software | FK → dim_software | não | Programa pedido |
| id_licenca | FK → dim_licenca | sim | Chave entregue. Fica também na linha da revogação, para se saber qual foi. Vazia enquanto não há chave e nas instalações |
| id_motivo_recusa | FK → dim_motivo_recusa | sim | Motivo da recusa ou da revogação |
| ★ id_autor | FK → dim_utilizador | não | **Quem fez esta alteração** (quem pede, aprova, assume, entrega, rejeita ou revoga) |
| tipo | VARCHAR(12) CHECK | não | `Ativação` (com chave) ou `Instalação` (sem chave) |
| comentario | TEXT | sim | Na primeira linha, a justificação; numa rejeição ou revogação, o comentário opcional |
| urgencia | VARCHAR(5) CHECK | sim | `baixa`, `média`, `alta`. Não se usa |
| prioridade | VARCHAR(5) CHECK | sim | `baixa`, `média`, `alta`. Não se usa |
| estado | VARCHAR(25) CHECK | não | `Pendente de aprovação`, `Aprovado`, `Em execução`, `Concluído`, `Rejeitado`, ★`Revogado` |

Restrições e índices: `UNIQUE (id_pedido, timestamp)` (como diz a PL04), `CHECK` da `data`, e índices em `(id_pedido, timestamp DESC)`, `id_colaborador` e `id_licenca`. Triggers recusam `UPDATE`, `DELETE` e `TRUNCATE` na `fact_pedido` (RNF03).

**Vista `v_pedido_atual`**: a linha mais recente de cada pedido (`SELECT DISTINCT ON (id_pedido) ... ORDER BY id_pedido, timestamp DESC, id_registo DESC`). As regras e os ecrãs leem desta vista, para não repetir a lógica.

**Rótulos nos ecrãs:** `Pendente de aprovação` → «À espera de aprovação» · `Concluído` com chave → «Ativa» · `Concluído` sem chave → «Instalado» · `Revogado` → «Revogada» · `Rejeitado` → «Recusado». «Aprovado» e «Em execução» aparecem com o mesmo nome.

### 6.3 O que mudou em relação à PL04 (e porquê)

| # | Mudança | Porquê |
|---|---|---|
| M1 | `fact_pedido.id_autor` | RNF03 pede «quem alterou». A PL04 só guardava colaborador, responsável e técnico, e o administrador que revoga não cabia em nenhum. |
| M2 | Estado `Revogado` | O enunciado pede a revogação de chaves (UC11). |
| M3 | Coluna `fact_pedido.data` (FK para `dim_data`) | Na PL04, o `timestamp` ligava à `dim_data` «pela parte da data». Numa base de dados real a FK precisa de uma coluna do tipo DATE. |
| M4 | `dim_utilizador.palavra_passe_hash` | Para a autenticação (RF01), com hash seguro e não cifragem. |
| M5 | `dim_software.requer_aprovacao` | Previsto para dizer que software precisa de aprovação. Ficou por usar (ver 6.2). |
| M6 | Recusas automáticas gravadas na `fact_pedido` | Na PL03 um pedido inválido não era gravado. Agora fica registado com o motivo, para o administrador ver as tentativas recusadas. |
| M7 | Motivos com a categoria «Revogação» | A revogação reaproveita a `dim_motivo_recusa` em vez de criar uma tabela nova. |
| M8 | Perfil `Responsável` e estado de chave `Revogada` | Para o menu «Aprovações» e para a chave revogada nunca voltar a ser entregue (RNG08). |
| M9 | Sequência `seq_id_licenca` | Para o número das chaves criadas na administração ser gerado pela base de dados, sem repetições. |

### 6.4 Porquê um modelo em estrela numa aplicação

O modelo em estrela é mais habitual em análise de dados do que em aplicações. Mantivemo-lo por 3 razões:
- **Continuidade com o CVDA:** foi o modelo discutido e aprovado na PL04.
- **Histórico completo:** como cada alteração é uma linha nova, nunca se perde o que aconteceu a um pedido (RNF03). Os registos de atividade e o histórico de cada pedido saem diretamente da tabela de factos.
- **Simplicidade:** o estado atual lê-se de uma vista, e as dimensões (utilizadores, software, chaves, motivos, datas) são tabelas pequenas e fáceis de explicar.

---

## 7. API (contrato)

Prefixo `/api`. Tudo em JSON. A sessão vai num cookie `sessao` (JWT, httpOnly, SameSite=Strict). Documentação automática em `/api/docs`.

| Método e rota | Quem | Faz |
|---|---|---|
| `GET /api/saude` | todos | Diz se a API e a base de dados respondem |
| `POST /api/auth/login` | todos | `{email, palavra_passe}` → abre a sessão (UC01) |
| `POST /api/auth/logout` | todos | Fecha a sessão (apaga o cookie) |
| `GET /api/auth/eu` | autenticado | Dados do utilizador da sessão, com `e_responsavel` |
| `GET /api/software` | autenticado | Software disponível, com `em_aberto` («tem» ou «pedido», RNG04). **Sem** chaves livres |
| `POST /api/pedidos` | autenticado | `{id_software, justificacao}` → 201 com `{id_pedido, estado, aprovador}`, ou 409 com o motivo (UC02) |
| `GET /api/pedidos/meus` | autenticado | Os pedidos do utilizador, com o código das chaves ativas (UC03) |
| `GET /api/pedidos/{id_pedido}/historico` | dono ou administrador | Todas as linhas do pedido (UC03) |
| `GET /api/aprovacoes?todos=` | autenticado | Pedidos pendentes para mim (vazia para quem não tem equipa); `todos=true` só para técnicos e administradores (UC04) |
| `GET /api/aprovacoes/motivos` | autenticado | Motivos de rejeição (RNG03) |
| `POST /api/aprovacoes/{id_pedido}/aprovar` | responsável do pedido, técnico, administrador | Pendente → Aprovado (UC04) |
| `POST /api/aprovacoes/{id_pedido}/rejeitar` | responsável do pedido, técnico, administrador | `{id_motivo_recusa, comentario?}` → Rejeitado (UC04) |
| `GET /api/entregas` | técnico, administrador | Pedidos «Aprovado» e «Em execução» (sem os próprios), com as chaves livres |
| `POST /api/entregas/{id_pedido}/assumir` | técnico, administrador | Aprovado → Em execução (UC05) |
| `POST /api/entregas/{id_pedido}/entregar` | quem assumiu, administrador | Em execução → Concluído, com a chave livre de número mais baixo ou sem chave (instalação) (UC06) |
| `POST /api/entregas/{id_pedido}/rejeitar` | técnico (quem assumiu, se já estiver em execução), administrador | `{id_motivo_recusa, comentario?}` → Rejeitado (UC06) |
| `GET /api/admin/utilizadores` | administrador | UC09 |
| `GET /api/admin/utilizadores/{id_utilizador}` | administrador | Ficha do utilizador: dados e pedidos |
| `GET /api/admin/software` | administrador | UC10, com os totais de chaves |
| `GET /api/admin/licencas` | administrador | UC10, com «em uso por» |
| `POST /api/admin/licencas` | administrador | `{id_software, codigo, data_fim_validade}` → 201 com a chave criada (para testar) |
| `GET /api/admin/registos` | administrador | UC08, filtros `?id_utilizador=&id_software=&estado=&desde=&ate=&pagina=` |
| `GET /api/admin/motivos?categoria=` | administrador | Motivos de uma categoria (ex.: «Revogação») |
| `POST /api/admin/pedidos/{id_pedido}/revogar` | administrador | `{id_motivo_recusa, comentario?}` → Revogado (UC11) |

Erros: 400 dados inválidos · 401 sem sessão · 403 perfil sem permissão · 404 não existe · 409 regra de negócio violada (com `{codigo_regra, mensagem}`).

**Concorrência:** cada ação corre numa só transação. Ao pedir, aprovar e entregar, o sistema tranca primeiro a linha do colaborador e depois a do software (`SELECT ... FOR NO KEY UPDATE`), sempre por esta ordem. Assim, dois pedidos da mesma pessoa não passam o limite, um pedido não é aprovado nem assumido duas vezes e duas pessoas nunca recebem a mesma chave. Ao revogar, tranca o pedido, por isso duas revogações ao mesmo tempo dão uma só. As chaves criadas ao mesmo tempo recebem números diferentes da sequência. Usa-se `NO KEY UPDATE` e não `UPDATE` para não bloquear as chaves estrangeiras da `fact_pedido` (evita deadlocks).

---

## 8. Dados de teste (fictícios)

Os dados são **fictícios e simplificados** para a demonstração: os nomes dos programas são reais, mas as chaves são inventadas (formato `XXXXX-XXXXX-XXXXX-XXXXX`) e o licenciamento real de cada programa não é modelado. Domínio da empresa: **empresa.pt**. Palavra-passe de todos os utilizadores: **`Demo1234!`**, com o hash gerado no próprio seed (`crypt('Demo1234!', gen_salt('bf'))`, compatível com bcrypt).

**Estas contas só servem para ambientes de teste e de demonstração.** A palavra-passe é pública (está neste ficheiro e no README), por isso a aplicação só pode estar acessível numa rede privada. Um uso real precisaria de utilizadores e palavras-passe próprios, sem os dados de teste.

**Utilizadores**

| id | Nome | Email | Departamento | Perfil | Responsável |
|---|---|---|---|---|---|
| U001 | Ana Silva | ana.silva@empresa.pt | Contabilidade | Colaborador | U010 |
| U002 | Bruno Lopes | bruno.lopes@empresa.pt | Contabilidade | Colaborador | U010 |
| U003 | Carla Mendes | carla.mendes@empresa.pt | Marketing | Colaborador | U011 |
| U004 | Diogo Ferreira | diogo.ferreira@empresa.pt | Marketing | Colaborador | U011 |
| U010 | Rui Costa | rui.costa@empresa.pt | Contabilidade | Responsável | U020 |
| U011 | Sara Nunes | sara.nunes@empresa.pt | Marketing | Responsável | U020 |
| U020 | Helena Reis | helena.reis@empresa.pt | Direção | Responsável (topo) | — |
| U030 | Pedro Santos | pedro.santos@empresa.pt | Suporte IT | Técnico | U020 |
| U040 | Marta Pinto | marta.pinto@empresa.pt | Suporte IT | Administrador | U020 |
| U102 | Responsável Teste | responsavel@empresa.pt | Testes | Responsável (topo) | — |
| U101 | Admin Teste | admin@empresa.pt | Testes | Administrador | U102 |
| U103 | Colaborador Teste | colaborador@empresa.pt | Testes | Colaborador | U102 |
| U104 | Técnico Teste | tecnico@empresa.pt | Testes | Técnico | U102 |

**Software**

| id | Nome | Fabricante | Versão | Requer licença | Disponível |
|---|---|---|---|---|---|
| SW001 | SAP GUI | SAP | 7.70 | sim | sim |
| SW002 | Adobe Acrobat Pro | Adobe | 2025 | sim | sim |
| SW003 | Power BI Pro | Microsoft | 2.137 | sim | sim |
| SW004 | Visual Studio Professional | Microsoft | 2022 | sim | sim |
| SW005 | PyCharm Professional | JetBrains | 2025.3 | sim | sim |
| SW006 | Notepad++ | Don Ho | 8.8 | **não** (instalação) | sim |
| SW007 | AutoCAD | Autodesk | 2026 | sim | **não** |

**Licenças** (validade das ativas: 2027-12-31)
- SAP GUI: L0010 e L0011, **ambas em uso** (Rui e Bruno). Serve para demonstrar «sem chaves disponíveis».
- Adobe Acrobat Pro: L0020 em uso (Ana), L0021 livre, L0022 **Expirada** (validade 2025-12-31).
- Power BI Pro: L0040 a L0044. A **L0042 está em uso pela Ana, no pedido 1024** (o exemplo de todo o CVDA); as outras 4 estão livres.
- Visual Studio: L0030 em uso (Diogo), L0031 a L0033 livres.
- PyCharm: L0050 **Revogada** (foi revogada à Carla e nunca volta a ser entregue) e L0051 livre.

**Motivos**
- Regra automática: M01 «Limite de pedidos em curso atingido» (RNG06), M02 «Já tem este software ou um pedido dele em curso» (RNG04), M03 «Sem chaves disponíveis para este software» (RNG05), M04 «Software indisponível» (RNG09).
- Revogação: M10 «Colaborador saiu da empresa», M11 «Já não precisa do software», M12 «Uso indevido da chave», M13 «Chave comprometida».
- Rejeição (RNG03): M20 «Sem justificação suficiente», M21 «Já existe alternativa aprovada», M22 «Custo elevado», M23 «Risco de segurança».

**Histórico inicial (`fact_pedido`, novembro de 2026)**: cada pedido passa pelo fluxo completo, com 4 linhas: «Pendente de aprovação» (autor: o colaborador), «Aprovado» (o responsável), «Em execução» e «Concluído» (o técnico, Pedro Santos).
- 1024 · Ana · Power BI · L0042 · aprovado pelo Rui
- 1025 · Rui · SAP GUI · L0010 · aprovado pela Helena (o pedido de um responsável vai para o superior)
- 1026 · Bruno · SAP GUI · L0011 · aprovado pelo Rui
- 1027 · Ana · Adobe Acrobat · L0020 · aprovado pelo Rui
- 1028 · Diogo · Visual Studio · L0030 · aprovado pela Sara
- 1029 · Carla · PyCharm · L0050 · aprovado pela Sara, depois **Revogado** pela Marta (M11), com a chave na linha da revogação (5 linhas)
- 1030 · Carla · SAP GUI · aprovado pela Sara, assumido pelo Pedro e **Rejeitado** na entrega por falta de chaves (M03)

**Guião de demonstração (é também o teste E2E)**
1. A Ana entra. Tem 2 chaves ativas (Power BI e Acrobat).
2. Pede o Visual Studio. O pedido fica **à espera da aprovação** do Rui (RNG01).
3. Em «Pedir chave», o Visual Studio aparece **bloqueado** («Já pediu»), tal como o Power BI («Já tem esta chave») (RNG04).
4. Tenta entrar com `ana@gmail.com` e é recusada: **tem de usar o email da empresa** (RNG07).
5. O Rui **aprova**. O pedido segue para o Suporte IT; o Rui não vê chaves.
6. O Pedro (técnico) abre «Entregas», **assume** o pedido e **entrega a chave**. A Ana entra a seguir, vai para «As minhas chaves» e vê o código; se abrir as «Entregas», vê «Sem permissão» (RNF02).
7. A Marta (administradora) vê a entrega nos registos, abre a **ficha da Ana** e **revoga** o Acrobat. A chave fica «Revogada» (RNG08).
8. A Carla pede o SAP GUI e a Sara aprova. O Pedro assume o pedido e vê o aviso **«Não há chaves disponíveis»**, com «Entregar chave» desativado. Rejeita o pedido com um motivo (RNG05).
9. A Carla faz 3 pedidos e, ao pedir o quarto, é recusada: **já tem 3 pedidos em curso** (RNG06).
10. A Helena, no topo da hierarquia, pede o Power BI e o pedido **vai logo para o Suporte IT** (RNG01).

---

## 9. Ecrãs

Estrutura clara, azul-tinta e uma cor de destaque (latão). O texto da interface é em português de Portugal. O título da aplicação é «Gestão de Pedidos de Software»; o logótipo é «enableIT».

| Ecrã | Quem | Conteúdo |
|---|---|---|
| Entrar | todos | Título, «Faça aqui o seu pedido de software» e os 3 passos de um pedido; email, palavra-passe, «Entrar» e mensagens de erro |
| As minhas chaves | todos | Chaves ativas (código escondido, «Mostrar» e «Copiar»); todos os pedidos, com o estado e o histórico |
| Pedir chave | todos | Escolher o programa (o que já tem ou já pediu aparece bloqueado, com a razão) e escrever a justificação; resultado: para quem vai o pedido. Não mostra chaves livres |
| Aprovações | responsáveis, técnicos, administradores | Pedidos à espera de decisão, com «Aprovar» e «Rejeitar» (motivo e comentário). Técnicos e administradores têm o filtro «Todos os pendentes» |
| Entregas | técnicos, administradores | «Por assumir» (com «Assumir» e «Rejeitar») e «Em execução» (com o aviso das chaves livres, «Entregar chave» ou «Marcar como instalado», e «Rejeitar») |
| Administração · Utilizadores | administradores | Tabela de utilizadores; cada nome abre a ficha (chaves com «Revogar», pedidos com histórico) |
| Administração · Software | administradores | Tabela com os totais de chaves |
| Administração · Chaves | administradores | Tabela com «em uso por» e «Revogar»; botão «Nova chave» (para testar) |
| Administração · Registos de atividade | administradores | Tabela de 5 colunas com filtros e paginação |
| Sem permissão | quem abre uma página que não é para o seu perfil | Mensagem e ligação para a página inicial |

Cabeçalho fixo com o nome do utilizador, o perfil e «Sair» (que mostra «A sair…» enquanto fecha a sessão). Menus por perfil: «As minhas chaves» e «Pedir chave» para todos; «Aprovações» para quem tem pessoas a cargo, técnicos e administradores; «Entregas» para técnicos e administradores; «Administração» só para administradores.

---

## 10. Decisões e uso de IA

As decisões com impacto, com as alternativas, o porquê, quem propôs e o estado de cada uma, estão em [`decisoes.md`](decisoes.md). O uso de IA está em [`registo-ia.md`](registo-ia.md).

---

## 11. Glossário

- **Chave / licença:** o código que ativa um programa. Uma linha da `dim_licenca`.
- **Chave ativa (de um colaborador):** chave entregue num pedido cujo estado atual é «Concluído». Deixa de o ser quando é revogada.
- **Chave livre:** licença «Ativa», dentro da validade e que não está em nenhum pedido «Concluído». Só estas são entregues.
- **Chave expirada:** licença cuja validade já passou. Nunca é entregue.
- **Chave revogada:** licença retirada por um administrador. Fica «Revogada» para sempre e nunca volta a ser entregue.
- **Pedido:** o conjunto das linhas da `fact_pedido` com o mesmo `id_pedido`.
- **Pedido em curso:** pedido no estado «Pendente de aprovação», «Aprovado» ou «Em execução» (RNG04, RNG06).
- **Programa instalado:** pedido de instalação (software sem chave) que terminou «Concluído».
- **Aprovador:** o responsável do pedido (`id_responsavel`); um técnico ou administrador pode substituí-lo.
- **Técnico do pedido:** quem assumiu o pedido (`id_tecnico`); só ele (ou um administrador) o conclui.
- **Registo de atividade:** cada linha da `fact_pedido`, vista pelo administrador.
