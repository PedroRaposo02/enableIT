# Sobre o projeto

Este documento explica o enableIT de ponta a ponta: de onde vem, o que faz, que regras segue e porque é que o construímos desta forma. Está escrito para ser lido de seguida, por alguém do grupo, por um colega ou por quem nos avalia.

## De onde vem

No módulo CVDA estudámos um problema real nas empresas: os pedidos de software chegam por todos os lados (email, telefone, Teams, ao balcão) e ninguém tem uma visão de conjunto. Há pedidos que se perdem, outros que aparecem em duplicado, e o colaborador nunca sabe em que ponto está o seu. Desenhámos então um sistema de pedidos de instalação e ativação de software, com aprovação pelo responsável e um técnico a tratar de cada pedido.

No DEVPROJ, o enunciado do nosso grupo («Key Controller») pede uma coisa mais curta e mais concreta: o colaborador pede uma chave de licença e recebe-a logo, desde que as regras o permitam. O administrador controla tudo e pode revogar chaves. O próprio enunciado insiste que é melhor ter um produto pequeno a funcionar do início ao fim do que muitas funcionalidades a meio.

## O que mudámos em relação ao CVDA, e porquê

Decidimos seguir o enunciado do DEVPROJ à risca e aproveitar do CVDA tudo o que encaixava.

- **Sem aprovação, por agora.** No CVDA, cada pedido passava pelo responsável do colaborador. Aqui a chave é entregue na hora. Deixámos a aprovação para uma fase opcional, mas o modelo de dados já guarda o responsável de cada pedido e já tem um campo para marcar o software que precisa de aprovação. Quando a quisermos ligar, não é preciso mudar as tabelas.
- **Sem técnico a atribuir.** No CVDA, um técnico pegava no pedido e instalava o software. Aqui não há instalação: o sistema escolhe sozinho uma chave livre e entrega o código. Por isso, estados como «Em execução» existem no modelo mas não se usam.
- **O mesmo modelo de dados.** Mantivemos o modelo em estrela que desenhámos na PL04, com os mesmos nomes de tabelas e campos, e acrescentámos só o mínimo (a lista está em [modelo-dados.md](modelo-dados.md)).
- **Os mesmos códigos de requisitos.** As regras e os requisitos mantêm os códigos do CVDA (RF01, RNF03, RNG04, ...). As regras novas continuam a numeração a partir de RNG06. Assim, quem conhece o trabalho anterior encontra tudo no mesmo sítio.

## Como funciona, visto pelo utilizador

**A Ana, colaboradora da Contabilidade**, abre a aplicação e entra com `ana.silva@empresa.pt`. Vê logo «As minhas chaves»: já tem a do Power BI e a do Acrobat. Vai a «Pedir chave», escreve para que precisa do Visual Studio e carrega no botão. O código aparece no ecrã, com um botão para o copiar. Se a seguir tentar pedir o PyCharm, o sistema recusa e explica porquê: já tem 3 chaves ativas, que é o limite.

**A Marta, administradora**, vai poder ver todos os utilizadores, o software, as chaves (e quem tem cada uma) e o registo de tudo o que aconteceu, incluindo as recusas. Se a Ana já não precisar do Acrobat, a Marta revoga a chave, e essa chave volta a ficar livre para outra pessoa. Esta parte é a próxima fase do trabalho.

## As regras

Quando alguém pede uma chave, o sistema verifica as regras sempre por esta ordem e para na primeira que falhar:

1. **O programa pode ser pedido?** Tem de estar disponível e de precisar de chave. O Notepad++, por exemplo, é gratuito e aparece com a indicação «não precisa de chave». (RNG09)
2. **Já tem uma chave deste programa?** Ninguém pode ter duas chaves ativas do mesmo software. (RNG04)
3. **Já chegou ao limite?** Cada pessoa pode ter no máximo 3 chaves ativas. O número está numa configuração e pode mudar. (RNG06)
4. **Há uma chave livre?** Só se entrega uma chave que esteja ativa, dentro da validade e que ninguém esteja a usar. Se houver várias, entrega-se a de número mais baixo. (RNG05)

Se uma regra falhar, não se entrega nada, mas **o pedido fica registado como recusado, com o motivo**. Assim, o administrador vê também as tentativas que não passaram. No CVDA isto não acontecia, e achámos que valia a pena.

Há ainda regras fora do pedido de chave:

- **Só entra quem tem email da empresa** (`@empresa.pt`) e está registado no sistema. Se a palavra-passe estiver errada, a mensagem não diz se o erro foi no email ou na palavra-passe, para não dar pistas a quem esteja a tentar adivinhar. (RNG07)
- **Só o administrador revoga chaves**, e tem de escolher um motivo. A chave revogada fica livre outra vez. (RNG08)
- **O histórico nunca se altera** (RNF03). Cada mudança num pedido (criado, recusado, revogado) é uma linha nova na tabela, com quem a fez e quando. Nunca se apaga nem se edita uma linha. Para ter a certeza, a própria base de dados recusa qualquer tentativa de alterar ou apagar o histórico.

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

### Dois pedidos ao mesmo tempo

E se duas pessoas pedirem a última chave do Power BI no mesmo segundo? Ou se a Ana carregar duas vezes seguidas e passar o limite? Tratámos disto com cuidado:

- Ao pedir, o sistema **tranca primeiro a linha do colaborador**. Os pedidos da mesma pessoa esperam uns pelos outros, por isso o limite de 3 nunca é ultrapassado.
- Depois, **tranca a chave que vai entregar** e salta as que outra pessoa já trancou. Duas pessoas nunca recebem a mesma chave.

Temos testes que fazem vários pedidos em simultâneo para confirmar as duas coisas.

### Segurança

- As palavras-passe só se guardam em **hash bcrypt**, nunca em texto.
- A sessão fica num **cookie que o JavaScript da página não consegue ler** (`httpOnly`) e que o browser não envia a partir de outros sites (`SameSite=Strict`). No servidor, o cookie só viaja por HTTPS. A sessão dura 8 horas.
- Tudo o que chega à API é validado: campos em falta ou vazios dão erro e não se grava nada. As mensagens de erro nunca mostram detalhes internos.
- No servidor, **nenhum serviço abre portas**. Só se chega à aplicação pela rede privada, através do proxy. A base de dados e a API ficam numa rede interna, sem saída para a internet.
- Os segredos (palavra-passe da base de dados, segredo da sessão) estão num ficheiro `.env` que nunca vai para o repositório. No repositório só fica o `.env.example`, com valores de exemplo.

### Poucas dependências

Tentámos usar o mínimo possível de bibliotecas, para haver menos coisas a aprender e a explicar. No backend usamos o FastAPI, o psycopg (PostgreSQL), o bcrypt e o PyJWT. Para os testes, o pytest e o httpx2, de que o FastAPI precisa para testar a API. No frontend usamos o React, o React Router e o Vite, sem bibliotecas de componentes. Para os testes, o Vitest e a Testing Library. Todas as versões estão fixadas, para a aplicação se comportar igual em todos os computadores.

Duas escolhas pequenas que parecem estranhas, e porque as fizemos:

- **Os scripts SQL são copiados para dentro das imagens Docker** em vez de partilhados com o contentor. A partilha de pastas não funciona quando o Docker corre dentro de outro contentor, que foi o caso num dos ambientes onde trabalhámos. Copiar funciona em todo o lado. O preço é ter de fazer `--build` depois de mudar um `.sql`.
- **O frontend precisa do Node 24.** O ambiente de testes do React (jsdom) deixou de funcionar com versões mais antigas.

## Os dados de teste

A base de dados arranca com uma empresa fictícia, pensada para a demonstração.

**Pessoas** (todas com a palavra-passe `Demo1234!`):

| Nome | Departamento | Perfil | Responsável |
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
2. Pede o Visual Studio e recebe o código. Fica com 3 de 3.
3. Pede o PyCharm e é recusada: chegou ao **limite de chaves ativas**.
4. Tenta entrar com `ana@gmail.com` e é recusada: **tem de usar o email da empresa**.
5. A Marta (administradora) entra, vê a recusa nos registos de atividade e **revoga** o Acrobat da Ana.
6. A Ana vê o Acrobat como «Revogada», pede outra vez o PyCharm e agora recebe o código.
7. A Carla pede o SAP GUI e é recusada: **não há chaves disponíveis**.

No guião original, o passo 7 era do Bruno. Mas o Bruno já tem uma chave do SAP, e o sistema recusa-o antes por esse motivo («já tem uma chave ativa deste software»). Trocámos para a Carla, que não tem nenhuma, para a demonstração mostrar mesmo a falta de chaves.

## O que fica para depois

Por ordem: primeiro a parte do administrador (consultas e revogar chaves), depois o teste de ponta a ponta e o manual de utilização. Só depois de tudo isso estar a funcionar pensamos nas fases opcionais:

- aprovação pelo responsável, para alguns programas;
- criar e editar utilizadores, software e chaves;
- comentários nos pedidos;
- notificações dentro da aplicação.

Ficam de fora, de propósito: notificações por email ou Teams, login com a conta da empresa (Active Directory), aplicação móvel, compra de licenças e instalação automática de software.
