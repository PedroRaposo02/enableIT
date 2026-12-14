# Sobre o projeto

Este documento explica o enableIT de ponta a ponta: de onde vem, o que faz, que regras segue e porque é que o construímos desta forma. Está escrito para ser lido de seguida, por alguém do grupo, por um colega ou por quem nos avalia.

## De onde vem

No módulo CVDA estudámos um problema real nas empresas: os pedidos de software chegam por todos os lados (email, telefone, Teams, ao balcão) e ninguém tem uma visão de conjunto. Há pedidos que se perdem, outros que aparecem em duplicado, e o colaborador nunca sabe em que ponto está o seu. Desenhámos então um sistema de pedidos de instalação e ativação de software, com aprovação pelo responsável e um técnico a tratar de cada pedido.

No DEVPROJ, o enunciado do nosso grupo («Key Controller») pede uma coisa mais curta e mais concreta: o colaborador pede uma chave de licença e recebe-a logo, desde que as regras o permitam. O administrador controla tudo e pode revogar chaves. O próprio enunciado insiste que é melhor ter um produto pequeno a funcionar do início ao fim do que muitas funcionalidades a meio.

## O que mudámos em relação ao CVDA, e porquê

Seguimos o objetivo do enunciado do DEVPROJ (o colaborador pede e recebe a chave, o administrador controla e revoga) e aproveitámos do CVDA o fluxo que lhe dá sentido.

- **A aprovação mantém-se.** Como no CVDA, cada pedido passa pelo responsável do colaborador. O pedido de um responsável vai para o superior dele. Chegámos a pensar em entregar a chave na hora, como o enunciado sugere, mas decidimos que os pedidos tinham de seguir a hierarquia da empresa.
- **O técnico volta a ter o seu papel.** Como no CVDA, depois de aprovado o pedido vai para o Suporte IT: um técnico assume-o (fica «Em execução») e entrega a chave ou instala o programa (fica «Concluído»). O responsável só aprova ou rejeita: não vê chaves. Há 2 exceções à aprovação: quem não tem responsável (o topo da hierarquia), porque não há ninguém acima para aprovar, e os próprios técnicos, porque são eles o Suporte IT. Os pedidos destes nascem «Aprovado» e seguem logo para o Suporte IT, onde são tratados por um colega.
- **O mesmo modelo de dados.** Mantivemos o modelo em estrela que desenhámos na PL04, com os mesmos nomes de tabelas e campos, e acrescentámos só o mínimo (a lista está em [modelo-dados.md](modelo-dados.md)).
- **Os mesmos códigos de requisitos.** As regras e os requisitos mantêm os códigos do CVDA (RF01, RNF03, RNG04, ...). As regras novas continuam a numeração a partir de RNG06. Assim, quem conhece o trabalho anterior encontra tudo no mesmo sítio.

## Como funciona, visto pelo utilizador

Antes de entrar, o ecrã de entrada («Gestão de Pedidos de Software») mostra em 3 passos o que acontece a um pedido: pede-se o programa, o responsável aprova e o Suporte IT entrega.

**A Ana, colaboradora da Contabilidade**, entra com `ana.silva@empresa.pt` e vê logo «As minhas chaves»: já tem a do Power BI e a do Acrobat. Vai a «Pedir chave», escolhe o Visual Studio, escreve para que precisa e carrega no botão. O ecrã diz-lhe que o pedido ficou à espera da aprovação do Rui. Em «As minhas chaves», o histórico do pedido começa com a linha «Pedido feito por Ana Silva», e cada passo seguinte acrescenta uma linha. Não lhe diz nada sobre se há chaves livres: isso não é com ela.

**O Rui, responsável da equipa**, abre «Aprovações», vê o pedido da Ana com a justificação e aprova. O pedido segue para o Suporte IT. O Rui nunca vê chaves nem códigos.

**O Pedro, técnico do Suporte IT**, abre «Entregas». Vê os pedidos aprovados e, para cada programa, quantas chaves livres há. Assume o pedido da Ana (fica «Em execução» em nome dele) e carrega em «Entregar chave»: o sistema dá a chave livre de número mais baixo e o pedido fica «Concluído». A Ana passa a ver o código em «As minhas chaves», com um botão para o copiar. Num pedido em execução, um aviso diz-lhe quantas chaves livres há. Se não houver nenhuma, o aviso diz que não há chaves disponíveis e o botão «Entregar chave» fica desativado: o Pedro espera que fique uma livre ou rejeita o pedido, com um motivo. Nos programas sem chave, como o Notepad++, o Pedro instala-o no computador da pessoa e marca o pedido como instalado: a aplicação não instala nada, só regista que a instalação foi feita. Quando um responsável está de férias, o Pedro também pode aprovar no lugar dele, com o filtro «Todos os pendentes».

**A Marta, administradora**, entra diretamente na «Administração». Vê todos os utilizadores (cada nome abre a **ficha da pessoa**, com as chaves e os pedidos dela, e cada pedido abre o seu histórico), o software (quantas chaves há, livres, em uso, expiradas e revogadas), todas as chaves (e quem tem cada uma) e o registo de tudo o que aconteceu, com filtros. Se a Ana já não precisar do Acrobat, a Marta revoga a chave na ficha dela, com um motivo. A chave fica «Revogada» e **nunca volta a ser entregue**. Para testar o fluxo sem esgotar as chaves, a Marta pode também criar uma chave nova em «Chaves»: escolhe o software, o código vem gerado e o número da chave (L0100, L0101...) é dado automaticamente.

## As regras

Quando alguém pede, o sistema verifica, por esta ordem, e para na primeira que falhar:

1. **O programa está disponível?** O AutoCAD, por exemplo, não está. Os programas sem chave (como o Notepad++) pedem-se como instalação. (RNG09)
2. **Já tem este programa, ou um pedido dele em curso?** O ecrã «Pedir chave» já mostra esses programas bloqueados, com a razão; a API confirma na mesma. (RNG04)
3. **Já tem 3 pedidos em curso?** Cada pessoa pode ter as chaves de que precisar, mas só 3 pedidos por terminar (à espera de aprovação, aprovados ou em execução) de cada vez. O número está numa configuração e pode mudar. (RNG06)

Se passar, o pedido fica **à espera do responsável** (RNG01). Se quem pede não tiver responsável, ou for técnico, fica logo **aprovado** e vai para o Suporte IT.

Depois:

- **Aprova o responsável do colaborador**, ou um técnico ou administrador como substituto. O pedido de um responsável vai para o superior dele. O substituto não precisa de confirmar que o responsável está ausente: a aplicação não regista ausências, e preferimos que um pedido nunca fique parado. Cada decisão fica registada com o nome de quem a tomou, e o administrador pode verificá-la nos registos de atividade. (RNG01, RNG02)
- **Ninguém trata dos seus próprios pedidos**: nem aprova, nem rejeita, nem entrega. O pedido de um técnico é entregue por outro técnico. (RNG02)
- **Quem rejeita escolhe sempre um motivo de rejeição** (sem justificação suficiente, já existe alternativa, custo elevado, risco de segurança). O pedido fica fechado. (RNG03)
- **Só se entrega uma chave ativa, dentro da validade e livre**, e isso só se verifica na entrega, pelo técnico. Sem chaves livres, o técnico não consegue entregar: o botão fica desativado e ele rejeita o pedido ou espera. Se dois técnicos entregarem a última chave ao mesmo tempo, o segundo pedido é recusado com o motivo «Sem chaves disponíveis». Quem pede e quem aprova nunca sabem quantas chaves há. (RNG05)
- **Cada pedido recusado fica registado com o motivo**, para o administrador ver também as tentativas que não passaram.
- **Um pedido em execução sem chaves não tem prazo.** Fica à espera até o técnico entregar (quando houver uma chave livre) ou rejeitar, e conta para o limite de 3 pedidos em curso.
- **Uma chave expirada nunca é entregue.** Se uma chave já entregue passar a validade, continua com a pessoa, e «As minhas chaves» mostra o aviso «A licença desta chave já passou a validade». Renovar licenças é comprar licenças, e isso fica fora do âmbito.

Há ainda regras fora do pedido:

- **Só entra quem tem email da empresa** (`@empresa.pt`) e está registado no sistema. Se a palavra-passe estiver errada, a mensagem não diz se o erro foi no email ou na palavra-passe. (RNG07)
- **Só o administrador revoga chaves**, com um motivo de revogação. A chave revogada fica «Revogada» e nunca volta a ser entregue. A linha da revogação guarda a chave, para se saber qual foi, e tudo se grava na mesma transação. (RNG08)
- **O histórico nunca se altera** (RNF03). Cada passo de um pedido (pedido, aprovado, em execução, concluído, recusado, revogado) é uma linha nova, com quem a fez e quando. A própria base de dados recusa alterar ou apagar o histórico (`UPDATE`, `DELETE` e `TRUNCATE`), garante que a data de cada linha é o dia da sua hora, e não deixa ninguém ser o seu próprio responsável.

## Porque é que está construído assim

### Três partes separadas

A aplicação tem três partes, cada uma no seu contentor Docker, tal como na arquitetura de 3 camadas da PL05:

- **frontend**: as páginas que o utilizador vê, em React com TypeScript. Um nginx serve estas páginas e passa para o backend tudo o que começa por `/api`.
- **backend**: a API, em Python com FastAPI. É aqui que vivem as regras.
- **db**: a base de dados, em PostgreSQL.

O frontend nunca fala diretamente com a base de dados. As permissões (quem pode ver o quê) também são verificadas no backend: o frontend esconde os menus que não interessam e, se alguém escrever o endereço de uma página que não é para o seu perfil, mostra «Sem permissão». Mas quem decide é sempre o backend, que recusa os dados (403). Depois de entrar, cada pessoa vai sempre para a página inicial do seu perfil, e não para a página onde estava quem saiu antes.

Dentro do backend, cada ficheiro tem uma só função. As **rotas** recebem os pedidos HTTP. Os **serviços** juntam os passos de cada caso de uso. As **regras** decidem, sem tocar na base de dados, o que as torna muito fáceis de testar. O **repositório** é o único ficheiro com SQL.

### SQL à vista, sem ORM

Escolhemos escrever o SQL à mão (com o psycopg) em vez de usar um ORM. Dá um pouco mais de trabalho, mas cada consulta fica visível e qualquer pessoa do grupo a consegue ler e explicar. Todas as consultas usam parâmetros (`%s`), nunca texto colado, o que evita injeção de SQL.

### O histórico como fonte da verdade

O modelo em estrela da PL04 guarda **uma linha por cada alteração** de um pedido. O estado atual de um pedido é simplesmente a sua linha mais recente. Há uma vista na base de dados (`v_pedido_atual`) que faz exatamente isso, e as regras e os ecrãs leem sempre dela.

Uma consequência interessante: a base de dados nunca guarda «esta chave está ocupada». Isso calcula-se a partir dos pedidos. Uma chave está em uso se o pedido mais recente que a tem estiver concluído. Quando a chave é revogada, o pedido ganha uma linha «Revogado» e a chave passa a «Revogada», por isso nunca mais conta como livre.

Porquê um modelo em estrela, que é mais habitual em análise de dados do que numa aplicação? Por 3 razões: é o modelo que discutimos e aprovámos na PL04, por isso o trabalho continua o do CVDA; como cada alteração é uma linha nova, nunca se perde o que aconteceu a um pedido, e os registos de atividade e o histórico saem diretamente da tabela; e as dimensões (pessoas, software, chaves, motivos, datas) são tabelas pequenas e fáceis de explicar.

### Ligações à base de dados

As ligações ao PostgreSQL ficam abertas num pequeno **pool** (entre 2 e 10) e cada pedido pede uma emprestada. Começámos por abrir uma ligação nova em cada pedido, que é o mais simples, mas o servidor onde a aplicação vai correr tem pouca memória livre, e abrir uma ligação nova chegou a demorar mais de 3 segundos. Com o pool, isso só acontece quando a aplicação arranca. A história completa está em [testes.md](testes.md).

### Dois pedidos ao mesmo tempo

E se dois pedidos da última chave do Power BI forem aprovados no mesmo segundo? Se a Ana carregar duas vezes seguidas no mesmo pedido? Se o Rui e o técnico aprovarem o mesmo pedido ao mesmo tempo? Tratámos disto com cuidado. Ao pedir e ao aprovar, o sistema faz duas coisas, sempre por esta ordem:

- **Tranca a linha do colaborador.** Tudo o que mexe nos pedidos da mesma pessoa espera pela vez: não passa dois pedidos do mesmo programa, não passa o limite de pedidos em curso, e nenhum passo (aprovar, assumir, entregar) se faz duas vezes.
- **Tranca a linha do software.** Na entrega, a escolha da chave de um programa é feita um de cada vez, e cada um já vê a chave que o anterior entregou. Duas pessoas nunca recebem a mesma chave.

O trancamento usa `FOR NO KEY UPDATE`, não o `FOR UPDATE` mais conhecido. O `FOR UPDATE` também bloqueava a verificação das chaves estrangeiras quando se grava um pedido, e isso provocou um *deadlock* nos testes. Começámos por trancar a própria chave com `SKIP LOCKED`, mas percebemos que, no modo normal do PostgreSQL, isso podia deixar escapar uma chave já entregue por outra transação. Os dois problemas estão contados em [testes.md](testes.md).

Ao revogar, o sistema tranca o pedido, por isso duas revogações ao mesmo tempo dão uma só. As chaves criadas ao mesmo tempo na administração recebem números diferentes, porque o número vem de uma sequência da base de dados.

Temos testes que fazem vários pedidos, aprovações, entregas, revogações e criações de chaves em simultâneo para confirmar tudo isto.

### Segurança

- As palavras-passe só se guardam em **hash bcrypt**, nunca em texto.
- A sessão fica num **cookie que o JavaScript da página não consegue ler** (`httpOnly`) e que o browser não envia a partir de outros sites (`SameSite=Strict`). No servidor, o cookie só viaja por HTTPS. A sessão dura 8 horas.
- Tudo o que chega à API é validado: campos em falta ou vazios dão erro e não se grava nada. As mensagens de erro nunca mostram detalhes internos.
- No servidor, **nenhum serviço abre portas**. Só se chega à aplicação pela rede privada, através do proxy. A base de dados e a API ficam numa rede interna, sem saída para a internet.
- Quem pede uma chave, e quem aprova, **não vê quantas há livres**. É informação sobre as licenças da empresa, por isso só os técnicos (que entregam) e os administradores a veem. A API nem a envia aos outros perfis. A falta de chaves só se resolve na entrega, pelo técnico.
- **As contas de teste só servem para testes e demonstrações.** Todas usam a mesma palavra-passe, que está escrita na documentação, por isso a aplicação só pode estar numa rede privada. Um uso real precisaria de utilizadores e palavras-passe próprios, sem os dados de teste.
- Os segredos (palavra-passe da base de dados, segredo da sessão) estão num ficheiro `.env` que nunca vai para o repositório. No repositório só fica o `.env.example`, com valores de exemplo.

### O aspeto dos ecrãs

Quisemos que a aplicação se parecesse com aquilo de que trata: um armário de chaves. A estrutura é azul-tinta e sóbria, e o latão aparece quase só nas **etiquetas das chaves**. A exceção é o ecrã de entrada, onde uma linha de latão liga os 3 passos de um pedido (pedir, aprovar, entregar), para quem chega perceber logo como funciona. Cada chave ativa é uma etiqueta com um furo, o nome do programa e o código, escondido até carregar em «Mostrar». Quando uma chave é entregue, a etiqueta aparece com um pequeno balanço. É a única animação da aplicação, e desliga-se para quem pede menos movimento nas definições do computador.

Algumas escolhas:

- **Pedir uma chave são dois passos numerados**: escolher o programa e dizer para que é. O botão diz exatamente o que vai acontecer («Pedir chave do Power BI Pro»).
- **Os estados têm sempre texto**, além da cor (âmbar «À espera de aprovação», «Aprovado» e «Em execução»; verde «Ativa» e «Instalado»; vermelho «Recusado» e «Revogada»), para quem não distingue cores.
- **O tipo de letra é o IBM Plex Sans**, e os códigos das chaves usam o IBM Plex Mono, para não se confundir um O com um 0. Os ficheiros das letras estão dentro da aplicação, porque o servidor só existe na rede privada.
- **Funciona no telemóvel**: o menu passa para uma linha própria e as tabelas escondem as colunas menos importantes.
- **Os campos têm etiquetas visíveis**, o foco do teclado vê-se sempre, e as mensagens de erro dizem o que fazer a seguir.

### Poucas dependências

Tentámos usar o mínimo possível de bibliotecas, para haver menos coisas a aprender e a explicar. No backend usamos o FastAPI, o psycopg (PostgreSQL) e o seu pool de ligações (`psycopg_pool`), o bcrypt e o PyJWT. Para os testes, o pytest e o httpx2, de que o FastAPI precisa para testar a API. No frontend usamos o React, o React Router e o Vite, sem bibliotecas de componentes. Para os testes, o Vitest e a Testing Library. Todas as versões estão fixadas, para a aplicação se comportar igual em todos os computadores.

Algumas escolhas pequenas que parecem estranhas, e porque as fizemos:

- **Os scripts SQL são copiados para dentro das imagens Docker** em vez de partilhados com o contentor. A partilha de pastas não funciona quando o Docker corre dentro de outro contentor, que foi o caso num dos ambientes onde trabalhámos. Copiar funciona em todo o lado. O preço é ter de fazer `--build` depois de mudar um `.sql`.
- **O frontend precisa do Node 24.** O ambiente de testes do React (jsdom) deixou de funcionar com versões mais antigas.

## Os dados de teste

A base de dados arranca com uma empresa fictícia, pensada para a demonstração. Os nomes dos programas são reais, mas as chaves são inventadas e o licenciamento de cada programa está simplificado: cada chave serve uma pessoa, com uma data de validade.

**Pessoas** (todas com a palavra-passe `Demo1234!`). Quem tem pessoas a cargo tem o perfil «Responsável».

| Nome | Departamento | Perfil | Responsável (quem aprova) |
|---|---|---|---|
| Ana Silva | Contabilidade | Colaborador | Rui Costa |
| Bruno Lopes | Contabilidade | Colaborador | Rui Costa |
| Carla Mendes | Marketing | Colaborador | Sara Nunes |
| Diogo Ferreira | Marketing | Colaborador | Sara Nunes |
| Rui Costa | Contabilidade | Responsável | Helena Reis |
| Sara Nunes | Marketing | Responsável | Helena Reis |
| Helena Reis | Direção | Responsável (topo da hierarquia) | — |
| Pedro Santos | Suporte IT | Técnico | Helena Reis |
| Marta Pinto | Suporte IT | Administrador | Helena Reis |

Os emails seguem o padrão `nome.apelido@empresa.pt`.

Há ainda quatro **contas de teste**, uma por papel, para experimentar sem estragar o guião: `responsavel@empresa.pt` (no topo, sem superior), e `colaborador@empresa.pt`, `tecnico@empresa.pt` e `admin@empresa.pt`, que respondem ao «Responsável Teste». Usam a mesma palavra-passe.

O histórico de novembro já mostra o fluxo todo, com 4 linhas por pedido (pedido, aprovado, em execução e concluído): os pedidos da Ana e do Bruno foram aprovados pelo Rui, os da Carla e do Diogo pela Sara, o do próprio Rui pela Helena, e o Pedro (técnico) entregou as chaves. A chave do PyCharm da Carla foi depois revogada pela Marta. O pedido da Carla do SAP GUI foi recusado na entrega, porque não havia chaves livres.

**Software e chaves:**

- **SAP GUI**: 2 chaves, ambas em uso (Rui e Bruno). Serve para mostrar o «sem chaves disponíveis».
- **Adobe Acrobat Pro**: uma em uso (Ana), uma livre e uma expirada, que nunca é entregue.
- **Power BI Pro**: 5 chaves, uma delas com a Ana (o pedido 1024, o exemplo que usámos em todo o CVDA).
- **Visual Studio Professional**: uma em uso (Diogo) e três livres.
- **PyCharm Professional**: uma livre, e uma revogada à Carla pela Marta (nunca volta a ser entregue).
- **Notepad++**: não precisa de chave: pede-se como instalação.
- **AutoCAD**: indisponível para pedidos.

## O guião da demonstração

É o que vamos mostrar na apresentação, e é também o teste automático de ponta a ponta:

1. A Ana entra. Tem 2 chaves ativas (Power BI e Acrobat).
2. Pede o Visual Studio. O pedido fica **à espera da aprovação** do Rui.
3. Em «Pedir chave», o Visual Studio aparece **bloqueado** («Já pediu»), tal como o Power BI («Já tem esta chave»).
4. Tenta entrar com `ana@gmail.com` e é recusada: **tem de usar o email da empresa**.
5. O Rui **aprova**. O pedido segue para o Suporte IT; o Rui não vê chaves.
6. O Pedro (técnico) abre «Entregas», **assume** o pedido e **entrega a chave**. A Ana entra a seguir, vai para «As minhas chaves» e vê o código; se abrir as «Entregas», vê «Sem permissão».
7. A Marta (administradora) vê a entrega nos registos, abre a **ficha da Ana** e **revoga** o Acrobat. A chave fica «Revogada».
8. A Carla pede o SAP GUI e a Sara aprova. O Pedro assume o pedido e vê o aviso **«Não há chaves disponíveis»**, com «Entregar chave» desativado. Rejeita o pedido com um motivo.
9. A Carla faz 3 pedidos e, ao pedir o quarto, é recusada: **já tem 3 pedidos em curso**.
10. A Helena, no topo da hierarquia, pede o Power BI e o pedido **vai logo para o Suporte IT**.

## O que fica para depois

O fluxo do enunciado funciona de ponta a ponta, com testes automáticos, um teste no browser que segue o guião, o [manual de utilização](manual-utilizacao.md) e um vídeo de cada funcionalidade. Faltam a sessão de aceitação, em que cada pessoa do grupo corre o guião com um perfil (ver [testes.md](testes.md#sessão-de-aceitação)), e pôr a aplicação no servidor. As fases opcionais que ficaram por fazer:

- criar e editar utilizadores e software, e editar chaves (criar chaves já existe, mas só para testar);
- comentários nos pedidos;
- notificações dentro da aplicação.

Ficam de fora, de propósito: notificações por email ou Teams, login com a conta da empresa (Active Directory), aplicação móvel, compra e renovação de licenças e instalação automática de software.
