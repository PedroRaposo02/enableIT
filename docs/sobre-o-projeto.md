# Sobre o projeto

Este documento explica o enableIT de ponta a ponta: de onde vem, o que faz, que regras segue e porque é que o construímos desta forma. Está escrito para ser lido de seguida, por alguém do grupo, por um colega ou por quem nos avalia.

## De onde vem

No módulo CVDA estudámos um problema real nas empresas: os pedidos de software chegam por todos os lados (email, telefone, Teams, ao balcão) e ninguém tem uma visão de conjunto. Há pedidos que se perdem, outros que aparecem em duplicado, e o colaborador nunca sabe em que ponto está o seu. Desenhámos então um sistema de pedidos de instalação e ativação de software, com aprovação pelo responsável e um técnico a tratar de cada pedido.

No DEVPROJ, o enunciado do nosso grupo («Key Controller») pede uma coisa mais curta e mais concreta: o colaborador pede uma chave de licença e recebe-a logo, desde que as regras o permitam. O administrador controla tudo e pode revogar chaves. O próprio enunciado insiste que é melhor ter um produto pequeno a funcionar do início ao fim do que muitas funcionalidades a meio.

## O que mudámos em relação ao CVDA, e porquê

Decidimos seguir o enunciado do DEVPROJ à risca e aproveitar do CVDA tudo o que encaixava.

- **A aprovação mantém-se.** Como no CVDA, cada pedido passa pelo responsável do colaborador. O pedido de um responsável vai para o superior dele, e quem está no topo da hierarquia recebe a chave logo. Chegámos a pensar em entregar a chave na hora, como o enunciado sugere, mas decidimos que os pedidos tinham de seguir a hierarquia da empresa.
- **Sem técnico a instalar.** No CVDA, um técnico pegava no pedido e instalava o software. Aqui não há instalação: quando o pedido é aprovado, o sistema escolhe sozinho uma chave livre e entrega o código. Os técnicos (e os administradores) passam a ter outro papel: podem aprovar ou rejeitar em substituição, quando o responsável não está. Por isso, estados como «Aprovado» e «Em execução» existem no modelo mas não se usam: a aprovação grava logo o pedido como concluído, com a chave.
- **O mesmo modelo de dados.** Mantivemos o modelo em estrela que desenhámos na PL04, com os mesmos nomes de tabelas e campos, e acrescentámos só o mínimo (a lista está em [modelo-dados.md](modelo-dados.md)).
- **Os mesmos códigos de requisitos.** As regras e os requisitos mantêm os códigos do CVDA (RF01, RNF03, RNG04, ...). As regras novas continuam a numeração a partir de RNG06. Assim, quem conhece o trabalho anterior encontra tudo no mesmo sítio.

## Como funciona, visto pelo utilizador

**A Ana, colaboradora da Contabilidade**, abre a aplicação e entra com `ana.silva@empresa.pt`. Vê logo «As minhas chaves»: já tem a do Power BI e a do Acrobat. Vai a «Pedir chave», escreve para que precisa do Visual Studio e carrega no botão. O ecrã diz-lhe que o pedido ficou à espera da aprovação do Rui, o responsável dela. Se voltar a «Pedir chave», o Visual Studio já aparece bloqueado, com «Já pediu: à espera de aprovação», e o mesmo acontece aos programas de que já tem chave. Assim nem chega a fazer um pedido que ia ser recusado.

**O Rui, responsável da equipa**, abre «Aprovações», vê o pedido da Ana com a justificação e carrega em «Aprovar». Nesse momento, o sistema entrega a chave e a Ana passa a ver o código em «As minhas chaves», com um botão para o copiar. Se o Rui não concordar, rejeita e escolhe um motivo (por exemplo, «Já existe alternativa aprovada»).

**O Pedro, técnico do Suporte IT**, entra em ação quando o Rui está de férias. Na mesma página, liga o filtro «Todos os pendentes» e decide o pedido em vez dele. Este filtro fica à parte de propósito, para os técnicos e administradores não terem a página cheia de pedidos que não lhes dizem respeito.

**A Marta, administradora**, entra diretamente na «Administração». Vê todos os utilizadores (com o responsável e quantas chaves cada um tem; o nome de cada um abre a **ficha da pessoa**, com as chaves e todos os pedidos dela), o software (com quantas chaves há, livres, em uso e expiradas), todas as chaves (e quem tem cada uma) e o registo de tudo o que aconteceu, incluindo as recusas, com filtros. Se a Ana já não precisar do Acrobat, a Marta abre a ficha da Ana (ou a página «Chaves»), carrega em «Revogar» na chave dela, escolhe o motivo e confirma. A chave volta logo a ficar livre para outra pessoa, e a Ana passa a vê-la como «Revogada».

## As regras

Quando alguém pede uma chave, o sistema verifica as regras sempre por esta ordem e para na primeira que falhar:

1. **O programa pode ser pedido?** Tem de estar disponível e de precisar de chave. O Notepad++, por exemplo, é gratuito e aparece com a indicação «não precisa de chave». (RNG09)
2. **Já tem um pedido deste programa em aberto?** Ninguém pode ter duas chaves do mesmo software, nem pedir outra vez o que já pediu. O ecrã «Pedir chave» já mostra esses programas bloqueados, com a razão; a API confirma na mesma. (RNG04)
3. **Já tem 3 pedidos à espera?** Cada pessoa pode ter as chaves de que precisar, mas só 3 pedidos à espera de aprovação de cada vez. Assim ninguém enche a lista do responsável com dez pedidos de uma vez. O número está numa configuração e pode mudar. (RNG06)
4. **Há uma chave livre?** Tem de existir uma chave ativa, dentro da validade e que ninguém esteja a usar. (RNG05)

Se tudo passar, o pedido **fica à espera da aprovação** do responsável (RNG01). Só quem está no topo da hierarquia, sem responsável, recebe a chave logo.

Quando o pedido é aprovado, o sistema **volta a verificar as mesmas regras**, porque entretanto as coisas podem ter mudado (por exemplo, as chaves livres podem ter acabado). Se continuar tudo bem, entrega a chave livre de número mais baixo.

Se uma regra falhar, ao pedir ou ao aprovar, não se entrega nada, mas **o pedido fica registado como recusado, com o motivo**. Assim, o administrador vê também as tentativas que não passaram. No CVDA isto não acontecia, e achámos que valia a pena.

Sobre quem aprova:

- **Aprova o responsável do colaborador.** O pedido de um responsável vai para o superior dele, como no CVDA. (RNG02)
- **Ninguém decide os seus próprios pedidos**, nem os técnicos nem os administradores. (RNG02)
- **Técnicos e administradores podem substituir o responsável** em qualquer pedido pendente. Não há um campo «ausente» nem prazos: se o responsável não estiver, quem está no suporte decide. É mais simples e cobre também os casos em que não há responsável.
- **Quem rejeita escolhe sempre um motivo de rejeição** (sem justificação suficiente, já existe alternativa, custo elevado, risco de segurança). O pedido fica fechado. (RNG03)

Há ainda regras fora do pedido de chave:

- **Só entra quem tem email da empresa** (`@empresa.pt`) e está registado no sistema. Se a palavra-passe estiver errada, a mensagem não diz se o erro foi no email ou na palavra-passe, para não dar pistas a quem esteja a tentar adivinhar. (RNG07)
- **Só o administrador revoga chaves**, e tem de escolher um motivo. A chave revogada fica livre outra vez. (RNG08)
- **O histórico nunca se altera** (RNF03). Cada mudança num pedido (criado, aprovado, recusado, revogado) é uma linha nova na tabela, com quem a fez e quando. Nunca se apaga nem se edita uma linha. Para ter a certeza, a própria base de dados recusa qualquer tentativa de alterar ou apagar o histórico.

## Porque é que está construído assim

### Três partes separadas

A aplicação tem três partes, cada uma no seu contentor Docker, tal como na arquitetura de 3 camadas da PL05:

- **frontend**: as páginas que o utilizador vê, em React com TypeScript. Um nginx serve estas páginas e passa para o backend tudo o que começa por `/api`.
- **backend**: a API, em Python com FastAPI. É aqui que vivem as regras.
- **db**: a base de dados, em PostgreSQL.

O frontend nunca fala diretamente com a base de dados. As permissões (quem pode ver o quê) também são verificadas no backend: o frontend esconde os menus que não interessam, mas quem decide é sempre o backend.

Dentro do backend, cada ficheiro tem uma só função. As **rotas** recebem os pedidos HTTP. Os **serviços** juntam os passos de cada caso de uso. As **regras** decidem, sem tocar na base de dados, o que as torna muito fáceis de testar. O **repositório** é o único ficheiro com SQL.

### SQL à vista, sem ORM

Escolhemos escrever o SQL à mão (com o psycopg) em vez de usar um ORM. Dá um pouco mais de trabalho, mas cada consulta fica visível e qualquer pessoa do grupo a consegue ler e explicar. Todas as consultas usam parâmetros (`%s`), nunca texto colado, o que evita injeção de SQL.

### O histórico como fonte da verdade

O modelo em estrela da PL04 guarda **uma linha por cada alteração** de um pedido. O estado atual de um pedido é simplesmente a sua linha mais recente. Há uma vista na base de dados (`v_pedido_atual`) que faz exatamente isso, e as regras e os ecrãs leem sempre dela.

Uma consequência interessante: a base de dados nunca guarda «esta chave está ocupada». Isso calcula-se a partir dos pedidos. Uma chave está em uso se o pedido mais recente que a tem estiver concluído. Quando a chave é revogada, entra uma linha nova sem chave, e ela fica livre sozinha.

### Ligações à base de dados

As ligações ao PostgreSQL ficam abertas num pequeno **pool** (entre 2 e 10) e cada pedido pede uma emprestada. Começámos por abrir uma ligação nova em cada pedido, que é o mais simples, mas o servidor onde a aplicação vai correr tem pouca memória livre, e abrir uma ligação nova chegou a demorar mais de 3 segundos. Com o pool, isso só acontece quando a aplicação arranca. A história completa está em [testes.md](testes.md).

### Dois pedidos ao mesmo tempo

E se dois pedidos da última chave do Power BI forem aprovados no mesmo segundo? Se a Ana carregar duas vezes seguidas no mesmo pedido? Se o Rui e o técnico aprovarem o mesmo pedido ao mesmo tempo? Tratámos disto com cuidado. Ao pedir e ao aprovar, o sistema faz duas coisas, sempre por esta ordem:

- **Tranca a linha do colaborador.** Tudo o que mexe nos pedidos da mesma pessoa espera pela vez. Não passa dois pedidos do mesmo programa, não passa o limite de 3 pedidos à espera, e um pedido nunca é decidido duas vezes.
- **Tranca a linha do software.** A escolha da chave de um programa também é feita um de cada vez, e cada um já vê a chave que o anterior entregou. Duas pessoas nunca recebem a mesma chave.

O trancamento usa `FOR NO KEY UPDATE`, não o `FOR UPDATE` mais conhecido. O `FOR UPDATE` também bloqueava a verificação das chaves estrangeiras quando se grava um pedido, e isso provocou um *deadlock* nos testes. Começámos por trancar a própria chave com `SKIP LOCKED`, mas percebemos que, no modo normal do PostgreSQL, isso podia deixar escapar uma chave já entregue por outra transação. Os dois problemas estão contados em [testes.md](testes.md).

Temos testes que fazem vários pedidos e várias aprovações em simultâneo para confirmar tudo isto. Corremo-los dez vezes seguidas, sem falhas.

### Segurança

- As palavras-passe só se guardam em **hash bcrypt**, nunca em texto.
- A sessão fica num **cookie que o JavaScript da página não consegue ler** (`httpOnly`) e que o browser não envia a partir de outros sites (`SameSite=Strict`). No servidor, o cookie só viaja por HTTPS. A sessão dura 8 horas.
- Tudo o que chega à API é validado: campos em falta ou vazios dão erro e não se grava nada. As mensagens de erro nunca mostram detalhes internos.
- No servidor, **nenhum serviço abre portas**. Só se chega à aplicação pela rede privada, através do proxy. A base de dados e a API ficam numa rede interna, sem saída para a internet.
- Quem pede uma chave **não vê quantas há livres**. É informação sobre as licenças da empresa, por isso só os administradores a veem. A API nem a envia aos outros perfis. Se não houver nenhuma livre, o pedido é recusado e a mensagem explica porquê.
- Os segredos (palavra-passe da base de dados, segredo da sessão) estão num ficheiro `.env` que nunca vai para o repositório. No repositório só fica o `.env.example`, com valores de exemplo.

### O aspeto dos ecrãs

Quisemos que a aplicação se parecesse com aquilo de que trata: um armário de chaves. A estrutura é azul-tinta e sóbria, e o latão aparece só num sítio, nas **etiquetas das chaves**. Cada chave ativa é uma etiqueta com um furo, o nome do programa e o código, escondido até carregar em «Mostrar». Quando uma chave é entregue, a etiqueta aparece com um pequeno balanço. É a única animação da aplicação, e desliga-se para quem pede menos movimento nas definições do computador.

Algumas escolhas:

- **Pedir uma chave são dois passos numerados**: escolher o programa e dizer para que é. O botão diz exatamente o que vai acontecer («Pedir chave do Power BI Pro»).
- **Os estados têm sempre texto**, além da cor (verde «Ativa», âmbar «À espera de aprovação», vermelho «Recusado» e «Revogada»), para quem não distingue cores.
- **O tipo de letra é o IBM Plex Sans**, e os códigos das chaves usam o IBM Plex Mono, para não se confundir um O com um 0. Os ficheiros das letras estão dentro da aplicação, porque o servidor só existe na rede privada.
- **Funciona no telemóvel**: o menu passa para uma linha própria e as tabelas escondem as colunas menos importantes.
- **Os campos têm etiquetas visíveis**, o foco do teclado vê-se sempre, e as mensagens de erro dizem o que fazer a seguir.

### Poucas dependências

Tentámos usar o mínimo possível de bibliotecas, para haver menos coisas a aprender e a explicar. No backend usamos o FastAPI, o psycopg (PostgreSQL) e o seu pool de ligações (`psycopg_pool`), o bcrypt e o PyJWT. Para os testes, o pytest e o httpx2, de que o FastAPI precisa para testar a API. No frontend usamos o React, o React Router e o Vite, sem bibliotecas de componentes. Para os testes, o Vitest e a Testing Library. Todas as versões estão fixadas, para a aplicação se comportar igual em todos os computadores.

Algumas escolhas pequenas que parecem estranhas, e porque as fizemos:

- **Os scripts SQL são copiados para dentro das imagens Docker** em vez de partilhados com o contentor. A partilha de pastas não funciona quando o Docker corre dentro de outro contentor, que foi o caso num dos ambientes onde trabalhámos. Copiar funciona em todo o lado. O preço é ter de fazer `--build` depois de mudar um `.sql`.
- **O frontend precisa do Node 24.** O ambiente de testes do React (jsdom) deixou de funcionar com versões mais antigas.

## Os dados de teste

A base de dados arranca com uma empresa fictícia, pensada para a demonstração.

**Pessoas** (todas com a palavra-passe `Demo1234!`):

| Nome | Departamento | Perfil | Responsável (quem aprova) |
|---|---|---|---|
| Ana Silva | Contabilidade | Colaborador | Rui Costa |
| Bruno Lopes | Contabilidade | Colaborador | Rui Costa |
| Carla Mendes | Marketing | Colaborador | Sara Nunes |
| Diogo Ferreira | Marketing | Colaborador | Sara Nunes |
| Rui Costa | Contabilidade | Colaborador (responsável da equipa) | Helena Reis |
| Sara Nunes | Marketing | Colaborador (responsável da equipa) | Helena Reis |
| Helena Reis | Direção | Colaborador (topo da hierarquia) | — |
| Pedro Santos | Suporte IT | Técnico | Helena Reis |
| Marta Pinto | Suporte IT | Administrador | Helena Reis |

Os emails seguem o padrão `nome.apelido@empresa.pt`.

Há ainda quatro **contas de teste**, uma por papel, para experimentar sem estragar o guião: `responsavel@empresa.pt` (no topo, sem superior), e `colaborador@empresa.pt`, `tecnico@empresa.pt` e `admin@empresa.pt`, que respondem ao «Responsável Teste». Usam a mesma palavra-passe.

Todo o software com licença precisa de aprovação. O histórico de novembro já mostra a hierarquia a funcionar: os pedidos da Ana e do Bruno foram aprovados pelo Rui, os da Carla e do Diogo pela Sara, e o pedido do próprio Rui pela Helena.

**Software e chaves:**

- **SAP GUI**: 2 chaves, ambas em uso (Rui e Bruno). Serve para mostrar o «sem chaves disponíveis».
- **Adobe Acrobat Pro**: uma em uso (Ana), uma livre e uma expirada, que nunca é entregue.
- **Power BI Pro**: 5 chaves, uma delas com a Ana (o pedido 1024, o exemplo que usámos em todo o CVDA).
- **Visual Studio Professional**: uma em uso (Diogo) e três livres.
- **PyCharm Professional**: duas livres. Uma esteve com a Carla e foi revogada pela Marta.
- **Notepad++**: não precisa de chave.
- **AutoCAD**: indisponível para pedidos.

## O guião da demonstração

É o que vamos mostrar na apresentação, e é também o teste automático de ponta a ponta:

1. A Ana entra. Tem 2 chaves ativas (Power BI e Acrobat).
2. Pede o Visual Studio. O pedido fica **à espera da aprovação** do Rui.
3. Volta a «Pedir chave»: o Visual Studio aparece **bloqueado** («Já pediu»), tal como o Power BI e o Acrobat («Já tem esta chave»).
4. Tenta entrar com `ana@gmail.com` e é recusada: **tem de usar o email da empresa**.
5. O Rui entra, abre «Aprovações» e **aprova** o Visual Studio. A Ana passa a ver o código.
6. A Marta (administradora) entra, vê nos registos de atividade a aprovação do Rui, abre a **ficha da Ana** e **revoga** o Acrobat.
7. A Ana pede o PyCharm. O Rui não está, por isso o Pedro (técnico) abre «Aprovações», liga «Todos os pendentes» e **aprova em substituição**. A Ana recebe o código.
8. A Carla pede o SAP GUI e é recusada: **não há chaves disponíveis**.
9. A Carla pede o Acrobat, o Power BI e o Visual Studio, que ficam à espera da Sara. Ao pedir o PyCharm, é recusada: **já tem 3 pedidos à espera**.
10. A Helena, no topo da hierarquia, pede o Power BI e **recebe o código logo**, sem aprovação.

No guião original, o passo da falta de chaves era do Bruno. Mas o Bruno já tem uma chave do SAP, e o sistema recusa-o antes por esse motivo («já tem uma chave deste software»). Trocámos para a Carla, que não tem nenhuma, para a demonstração mostrar mesmo a falta de chaves.

## O que fica para depois

O fluxo do enunciado já funciona de ponta a ponta, incluindo a administração. Falta o teste de ponta a ponta no browser, o manual de utilização e pôr a aplicação no servidor. Só depois de tudo isso estar a funcionar pensamos nas fases opcionais:

- criar e editar utilizadores, software e chaves;
- comentários nos pedidos;
- notificações dentro da aplicação.

Ficam de fora, de propósito: notificações por email ou Teams, login com a conta da empresa (Active Directory), aplicação móvel, compra de licenças e instalação automática de software.
