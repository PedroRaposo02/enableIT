# Manual de utilização

Instruções breves para usar o enableIT, para cada um dos 4 perfis: colaborador, responsável, técnico e administrador. Para cada tarefa há o caminho normal e o que acontece quando o sistema recusa.

Para pôr a aplicação a correr, ver o [README](../README.md). Para experimentar, use os utilizadores de teste (palavra-passe `Demo1234!`). As capturas de ecrã estão em [docs/testes/](testes/).

## Para todos: entrar e sair

1. Abra a aplicação e escreva o **email da empresa** e a palavra-passe. Carregue em «Entrar».
2. Vai para a sua página inicial: «As minhas chaves», ou «Administração» se for administrador.
3. Para sair, carregue em «Sair», no canto de cima. O botão mostra «A sair…» até a sessão fechar.

| Situação | O que aparece |
|---|---|
| O email não é da empresa (por exemplo, `@gmail.com`) | «Use o email da empresa (@empresa.pt).» |
| O email ou a palavra-passe estão errados | «Email ou palavra-passe incorretos.» (não diz qual dos dois, de propósito) |
| Abre o endereço de uma página que não é para o seu perfil | A página «Sem permissão», com «Ir para a página inicial» |

A sessão dura 8 horas. Depois disso, a aplicação volta ao ecrã de entrada.

## Colaborador

Exemplo: `ana.silva@empresa.pt`. Captura: [01-ana-as-minhas-chaves.png](testes/01-ana-as-minhas-chaves.png).

### Pedir um programa

1. Abra «Pedir chave».
2. **Passo 1:** escolha o programa. Os que já tem, ou que já pediu e ainda estão em curso, aparecem bloqueados, com a razão.
3. **Passo 2:** escreva para que precisa do programa.
4. Carregue em «Pedir &lt;nome do programa&gt;».
5. A aplicação diz para onde foi o pedido: «Fica à espera da aprovação de &lt;o seu responsável&gt;».

Os programas que não usam chave (por exemplo, o Notepad++) pedem-se da mesma forma: o Suporte IT instala-os e o pedido fica «Instalado». A aplicação não instala nada sozinha.

| Situação | O que aparece |
|---|---|
| Não escolheu o programa | «Escolha o programa de que precisa.» |
| Não escreveu para que precisa | «Escreva para que precisa do programa.» |
| Já tem 3 pedidos em curso | «Já tem 3 pedidos em curso. Espere que algum termine para pedir mais.» |
| Já tem o programa ou um pedido dele em curso | O programa aparece bloqueado: «Já tem esta chave», «Já está instalado» ou «Já pediu: o pedido está em curso» |

Quem pede não sabe se há chaves livres. Se não houver, é o Suporte IT que decide, na entrega.

### Ver as suas chaves e os seus pedidos

1. Abra «As minhas chaves».
2. Em cima estão as **chaves ativas**. O código está escondido: carregue em «Mostrar» para o ver e em «Copiar» para o copiar.
3. Em baixo estão **todos os pedidos**, com o estado: «À espera de aprovação», «Aprovado», «Em execução», «Ativa», «Instalado», «Recusado» ou «Revogada».
4. Carregue em «Histórico» para ver todos os passos de um pedido. A primeira linha é «Pedido feito por…», e cada passo seguinte diz quem o fez e quando.

Se uma chave já passou a validade, aparece o aviso «A licença desta chave já passou a validade».

## Responsável

Exemplo: `rui.costa@empresa.pt`. Captura: [05a-rui-aprovacoes.png](testes/05a-rui-aprovacoes.png).

O responsável faz tudo o que o colaborador faz, e decide os pedidos da sua equipa. Os seus próprios pedidos vão para o superior dele.

### Aprovar ou rejeitar

1. Abra «Aprovações». Aparecem os pedidos à espera da sua decisão, com quem pede, o programa, a justificação e a data.
2. Carregue em «Aprovar». O pedido fica «Aprovado» e segue para o Suporte IT. O responsável não vê chaves.
3. Ou carregue em «Rejeitar», escolha o **motivo** e, se quiser, escreva um comentário. Confirme com «Rejeitar o pedido de &lt;nome&gt;».

| Situação | O que acontece |
|---|---|
| Não escolheu o motivo da rejeição | O botão de confirmar fica desativado |
| Outra pessoa já decidiu o pedido | «Este pedido já não está à espera de aprovação.» |

## Técnico

Exemplo: `pedro.santos@empresa.pt`. Capturas: [06a-pedro-entregas.png](testes/06a-pedro-entregas.png) e [08-pedro-sem-chaves-sap.png](testes/08-pedro-sem-chaves-sap.png).

O técnico faz tudo o que o colaborador faz, trata das entregas e pode aprovar como substituto. Os seus próprios pedidos seguem logo para o Suporte IT e são tratados por outro técnico.

### Assumir e entregar

1. Abra «Entregas». Em «Por assumir» estão os pedidos aprovados, com o número de chaves livres de cada programa.
2. Carregue em «Assumir». O pedido passa para «Em execução», em seu nome.
3. No pedido em execução, um aviso diz quantas chaves livres há.
4. Carregue em «Entregar chave». O sistema escolhe a chave livre de número mais baixo e o colaborador passa a vê-la.
5. Se o programa não usar chave, instale-o no computador da pessoa e carregue em «Marcar como instalado».

| Situação | O que acontece |
|---|---|
| Não há chaves livres | O aviso diz «Não há chaves disponíveis…» e «Entregar chave» fica desativado. Espere que fique uma livre, ou rejeite o pedido com um motivo |
| Outro técnico assumiu o pedido ao mesmo tempo | O pedido fica com quem chegou primeiro; o outro recebe uma mensagem |
| A última chave foi entregue por outro técnico ao mesmo tempo | O pedido é recusado com o motivo «Sem chaves disponíveis para este software» |

### Aprovar como substituto

Se um responsável não estiver, abra «Aprovações», ligue «Todos os pendentes» e aprove ou rejeite como faria o responsável. A decisão fica registada com o seu nome.

## Administrador

Exemplo: `marta.pinto@empresa.pt`. Capturas: [07a-marta-registos-da-ana.png](testes/07a-marta-registos-da-ana.png) e [07b-marta-chave-revogada.png](testes/07b-marta-chave-revogada.png).

O administrador faz tudo o que o técnico faz e tem o menu «Administração», com 4 separadores.

### Consultar

- **Utilizadores:** todas as pessoas, com o perfil, o responsável e o número de chaves ativas. Carregue num nome para abrir a **ficha**: as chaves ativas dessa pessoa e todos os pedidos, cada um com o seu histórico.
- **Software:** cada programa, com o total de chaves, as livres, as em uso, as expiradas e as revogadas.
- **Chaves:** todas as chaves, com o estado, a validade e quem as usa.
- **Registos de atividade:** tudo o que aconteceu, do mais recente para o mais antigo. Filtre por colaborador, software, estado e datas; «Limpar filtros» volta a mostrar tudo.

### Revogar uma chave

1. Na ficha da pessoa (ou em «Chaves»), carregue em «Revogar» na chave.
2. Escolha o motivo da revogação e, se quiser, escreva um comentário.
3. Confirme. A chave fica «Revogada» e **nunca volta a ser entregue**. A pessoa vê-a como «Revogada».

| Situação | O que acontece |
|---|---|
| Não escolheu o motivo | O botão de confirmar fica desativado |
| A chave já foi revogada | «Este pedido não tem uma chave ativa para revogar.» |

### Criar uma chave (só para testar)

1. Em «Chaves», carregue em «Nova chave».
2. Escolha o software. O código vem gerado (pode mudá-lo ou carregar em «Gerar outro») e a validade vem preenchida.
3. Carregue em «Criar chave». O número da chave (L0100, L0101...) é dado automaticamente, e a chave fica livre para ser entregue.

| Situação | O que aparece |
|---|---|
| O código já existe | «Já existe uma chave com este código.» |
| A validade já passou | «A validade tem de ser hoje ou uma data futura.» |
