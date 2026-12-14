# Testes

Aqui está como testamos o enableIT, o que cada teste cobre, os resultados e, sobretudo, os problemas que fomos encontrando e como os resolvemos.

## O plano

Testamos em quatro níveis, do mais pequeno para o maior:

1. **Regras de negócio, sozinhas** (`backend/tests/test_regras.py`). As regras são funções que não tocam na base de dados, por isso testam-se depressa e uma a uma. Foram escritas com os testes primeiro: o teste a falhar, depois o código que o faz passar.
2. **API com a base de dados** (`backend/tests/test_api_*.py`, `test_bd.py`, `test_guiao.py`). Cada teste chama a API como o browser faria, numa base de dados só para testes, e confirma a resposta e o que ficou gravado.
3. **Ecrãs, sem servidor** (`frontend/src/**/*.test.tsx`). Cada página é desenhada com uma API falsa, para ver o que aparece e o que acontece ao carregar nos botões.
4. **De ponta a ponta, no browser** (`e2e/testes/guiao.spec.ts`). O Playwright abre a aplicação a sério no Chromium e segue o guião de demonstração inteiro, com capturas de ecrã de cada passo.

## Como correr

```sh
# Backend (pytest): corre dentro do contentor, numa base de dados só para testes
docker compose -f compose.yaml -f compose.dev.yaml run --rm backend pytest -v

# Frontend (Vitest), com o Node 24
cd frontend && npm install && npm test

# E2E (Playwright): precisa da base de dados acabada de criar
docker compose -f compose.yaml -f compose.dev.yaml down -v
docker compose -f compose.yaml -f compose.dev.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.dev.yaml --profile e2e run --build --name e2e-corrida e2e
docker cp e2e-corrida:/e2e/capturas/. docs/testes/   # as capturas de ecrã de cada passo
docker rm e2e-corrida
```

O E2E muda os dados (pede chaves, aprova, revoga). Depois de o correr, faça outra vez `down -v` e `up` para voltar aos dados de teste.

Os testes do backend usam uma base de dados à parte, a `enableit_test`. Antes de cada teste, essa base é apagada e criada outra vez com os mesmos scripts da aplicação (`db/01_schema.sql` e `db/02_seed.sql`). Cada teste começa assim exatamente com os dados de teste, e um teste nunca estraga o seguinte. Depois de mudar um `.sql`, é preciso juntar `--build` ao `run`, para a imagem do backend receber o ficheiro novo.

Em cada push e pull request, o GitHub Actions corre os três (backend, frontend e E2E) com os mesmos comandos (`.github/workflows/testes.yml`). As capturas do E2E ficam guardadas na execução.

## O que está coberto

| Ficheiro | O que verifica |
|---|---|
| `backend/tests/test_regras.py` | Cada regra sozinha, sem base de dados: em que estado nasce o pedido (pendente, ou logo aprovado sem responsável e para técnicos), quem decide, quem entrega (só quem assumiu), cada passo só no estado certo, os motivos de rejeição e de revogação, o limite de pedidos em curso, a escolha da chave (nunca expirada, fora da validade nem revogada) e as regras de uma chave nova |
| `backend/tests/test_api_auth.py` | Entrar (UC01), também com as 4 contas de teste: login certo com cookie seguro, palavra-passe errada e email desconhecido com a mesma mensagem genérica, email de outro domínio (RNG07), campos em falta, rota protegida sem sessão (401), cookie falsificado, sair, e colaborador numa rota de administrador (403) |
| `backend/tests/test_api_pedidos.py` | Pedir (UC02): fica à espera do responsável, ou logo aprovado sem responsável e para técnicos; quem pede não sabe se há chaves; software sem chave pede-se como instalação; não se pede outra vez o que já se tem ou pediu (RNG04); no máximo 3 pedidos em curso, com os aprovados e em execução a contar (RNG06); pedidos em simultâneo. E as consultas: a lista de software sem nada sobre chaves, «As minhas chaves» e o histórico |
| `backend/tests/test_api_aprovacoes.py` | Aprovar e rejeitar (UC04): o responsável vê e aprova (o pedido fica «Aprovado», sem chave), substitutos, filtro «Todos os pendentes», ninguém decide o próprio pedido, um pedido decidido não se decide outra vez, motivo de rejeição obrigatório, e dois aprovadores ao mesmo tempo |
| `backend/tests/test_api_entregas.py` | Assumir e executar (UC05, UC06): a lista com as chaves livres (só técnicos e administradores), assumir, entregar a chave de número mais baixo, instalar software sem chave, recusa com M03 se a entrega chegar à API sem chaves livres (RNG05), só quem assumiu entrega, o pedido de um técnico é tratado por outro, rejeitar com motivo, 6 entregas em simultâneo para 4 chaves e dois técnicos a assumir o mesmo pedido |
| `backend/tests/test_api_admin.py` | Administração (UC08 a UC11): 403 aos outros perfis; utilizadores e a ficha de cada um; software com os totais (livres, em uso, expiradas, revogadas); chaves com «em uso por»; registos com cada filtro e paginação; revogar deixa a chave «Revogada», não se revoga duas vezes, o motivo tem de ser de revogação, a revogação é tudo ou nada, e duas revogações ao mesmo tempo dão uma só; criar chaves gera o número (L0100, L0101), recusa software sem chave, código repetido e validade passada, e chaves criadas ao mesmo tempo têm números diferentes |
| `backend/tests/test_guiao.py` | O guião de demonstração completo, os 10 passos seguidos, via API |
| `backend/tests/test_bd.py` | A base de dados: contagens dos dados de teste, calendário em português, palavras-passe em hash, a vista do estado atual, chaves livres, chaves estrangeiras, valores permitidos, a data igual ao dia do timestamp, ninguém é o seu próprio responsável, a hierarquia sem ciclos, e que a base recusa `UPDATE`, `DELETE` e `TRUNCATE` no histórico (RNF03) |
| `backend/tests/test_ligacoes.py` | O pool de ligações: 20 pedidos seguidos reutilizam poucas ligações, e uma ligação devolvida ao pool não fica com uma transação aberta |
| `backend/tests/test_api_saude.py` | A rota de saúde responde «ok», ou 503 sem detalhes quando a base de dados não responde |
| `frontend/src/App.test.tsx` | O ecrã Entrar: aparece sem sessão, recusa um email sem `@` sem chamar a API e mostra a mensagem do RNG07. Depois de entrar vai sempre para a página inicial do perfil; um colaborador que abre as Entregas, as Aprovações ou a Administração vê «Sem permissão»; «Sair» mostra logo «A sair…» e volta ao ecrã Entrar; os rótulos dos estados |
| `frontend/src/paginas/PedirChave.test.tsx` | Pedir chave: com responsável, diz que fica à espera dele; sem responsável, que segue para o Suporte IT (sem nenhum código); mostra a mensagem da regra quando o pedido é recusado; não pede sem programa nem justificação; o software sem chave pede-se como instalação e não aparece nada sobre chaves livres; o que já tem ou já pediu está bloqueado (RNG04) |
| `frontend/src/paginas/Aprovacoes.test.tsx` | Aprovações: o responsável aprova, o filtro «Todos os pendentes» só aparece a técnicos e administradores, «Rejeitar» só fica ativo depois de escolher o motivo, e quem vê o menu |
| `frontend/src/paginas/Entregas.test.tsx` | Entregas: separa «Por assumir» de «Em execução», mostra as chaves livres, assume um pedido e só deixa entregar o que o técnico assumiu; em execução, o aviso diz quantas chaves há e, sem nenhuma, «Entregar chave» fica desativado |
| `frontend/src/paginas/admin/Admin.test.tsx` | Administração: só a chave em uso tem «Revogar», que pede o motivo antes de confirmar; os filtros dos registos vão no pedido à API; uma resposta atrasada de um filtro antigo é ignorada; os registos cabem em 5 colunas sem perder informação; na ficha do utilizador, cada pedido abre o seu histórico; o modal «Nova chave» só oferece software com chave, traz o código gerado e mostra o número criado |
| `frontend/src/componentes/TabelaPedidos.test.tsx` | O histórico de um pedido: a primeira linha é sempre «Pedido feito por…», com a justificação e o estado em que ficou, também quando o pedido nasce aprovado |
| `frontend/src/componentes/BotaoCopiar.test.tsx` | «Copiar» funciona em HTTPS (com a API da área de transferência) e em HTTP (com o método antigo) |
| `e2e/testes/guiao.spec.ts` | O guião de demonstração inteiro no browser (os 10 passos), com capturas de ecrã em [docs/testes/](testes/) |

## Rastreabilidade: cada requisito e o teste que o cobre

| Requisito | O que diz | Testes |
|---|---|---|
| RF01, UC01 | Entrar com o email da empresa e a palavra-passe; ir para a página inicial do perfil | `test_api_auth.py`, `App.test.tsx`, E2E passos 1, 4 e 6 |
| RF02, UC02 | Pedir um programa, com chave ou como instalação, com justificação | `test_api_pedidos.py`, `PedirChave.test.tsx`, E2E passos 2, 9 e 10 |
| RF03, UC03 | Ver as minhas chaves e o histórico de cada pedido | `test_api_pedidos.py`, `TabelaPedidos.test.tsx`, `Admin.test.tsx` (histórico na ficha), E2E passos 1 e 6 |
| RF04, UC04 | O responsável (ou um substituto) aprova ou rejeita | `test_api_aprovacoes.py`, `Aprovacoes.test.tsx`, E2E passos 5 e 8 |
| RF05, UC05 | O técnico assume um pedido aprovado | `test_api_entregas.py`, `Entregas.test.tsx`, E2E passos 6 e 8 |
| RF06, UC06 | O técnico entrega a chave, marca como instalado ou rejeita | `test_api_entregas.py`, `Entregas.test.tsx`, E2E passos 6 e 8 |
| RF07, UC09, UC10 | O administrador consulta utilizadores (com a ficha), software e chaves, e cria chaves para testar | `test_api_admin.py`, `test_regras.py`, `Admin.test.tsx`, E2E passo 7 |
| RF08, UC08 | Registos de atividade com filtros | `test_api_admin.py`, `Admin.test.tsx`, E2E passo 7 |
| UC11 | Revogar uma chave | `test_api_admin.py`, `Admin.test.tsx`, E2E passo 7 |
| RNF01 | Tudo exige sessão | `test_api_auth.py` (sem sessão 401, cookie falsificado 401), `test_api_pedidos.py` |
| RNF02 | Cada perfil só faz o que pode | `test_api_auth.py`, `test_api_admin.py` (403 em todas as rotas de admin), `test_api_aprovacoes.py`, `test_api_entregas.py`, `App.test.tsx` («Sem permissão»), E2E passo 6 |
| RNF03 | O histórico nunca se altera e regista quem fez o quê | `test_bd.py` (`UPDATE`, `DELETE` e `TRUNCATE` recusados, data igual ao dia do timestamp), `test_api_pedidos.py` (histórico com todas as linhas) |
| RNF04 | Campos obrigatórios validados | `test_api_pedidos.py`, `test_api_auth.py`, `test_api_admin.py` (chave nova), `PedirChave.test.tsx` |
| RNF05 | Pedir em poucos passos | `PedirChave.test.tsx`, E2E passo 2 |
| RNG01 | Os pedidos passam pelo responsável; o topo e os técnicos seguem logo para o Suporte IT | `test_regras.py`, `test_api_pedidos.py`, `test_api_aprovacoes.py`, E2E passos 2 e 10 |
| RNG02 | Ninguém trata os seus próprios pedidos; ninguém é o seu próprio responsável | `test_regras.py`, `test_api_aprovacoes.py`, `test_api_entregas.py`, `test_bd.py` |
| RNG03 | A rejeição tem um motivo de rejeição | `test_regras.py`, `test_api_aprovacoes.py`, `test_api_entregas.py`, `Aprovacoes.test.tsx`, E2E passo 8 |
| RNG04 | Não se pede o que já se tem nem o que tem um pedido em curso | `test_regras.py`, `test_api_pedidos.py`, `PedirChave.test.tsx`, E2E passo 3 |
| RNG05 | Só se entrega uma chave ativa, válida e livre; verifica-se na entrega | `test_regras.py`, `test_api_entregas.py` (entregas em simultâneo, M03), `Entregas.test.tsx` (botão desativado), `test_bd.py`, E2E passo 8 |
| RNG06 | No máximo 3 pedidos em curso | `test_regras.py`, `test_api_pedidos.py`, E2E passo 9 |
| RNG07 | Só entra o email da empresa | `test_regras.py`, `test_api_auth.py`, `App.test.tsx`, E2E passo 4 |
| RNG08 | Revogar exige motivo de revogação; a chave fica «Revogada» para sempre; tudo numa transação | `test_regras.py`, `test_api_admin.py`, `test_bd.py`, E2E passo 7 |
| RNG09 | Só se pede software disponível; sem chave, é uma instalação | `test_regras.py`, `test_api_pedidos.py`, `test_api_entregas.py`, `PedirChave.test.tsx` |

## Resultados

| Data | Parte | Resultado |
|---|---|---|
| 2026-11-30 | E2E (Playwright, Chromium), primeira versão | O guião completo a passar, com 12 capturas de ecrã |
| 2026-11-30 | E2E, depois do novo design | 11 de 12 corridas a passar. A falha intermitente tinha causa no servidor (memória em *swap*) e foi resolvida com o pool de ligações (ver os problemas) |
| 2026-12-02 | Backend e frontend, com o fluxo do técnico | 164 de 164 (backend) e 21 de 21 (frontend) |
| 2026-12-07 | Frontend, com o ecrã de entrada novo e o pedido no histórico | 34 de 34 |
| 2026-12-14 | **Versão final**, depois da revisão dos documentos: backend (pytest) | 178 de 178 a passar |
| 2026-12-14 | **Versão final**: frontend (Vitest) | 34 de 34 a passar |
| 2026-12-14 | **Versão final**: E2E (Playwright, Chromium) | O guião dos 10 passos a passar, com 13 capturas de ecrã em [docs/testes/](testes/) |

## Sessão de aceitação

Testes manuais, feitos por cada pessoa do grupo com um perfil diferente, na aplicação a correr com os dados de teste acabados de criar (`down -v` e `up`). Cada pessoa preenche o resultado obtido, a evidência (uma captura ou o número do pedido nos registos de atividade) e o seu nome. **Ainda por fazer.**

| # | Perfil e conta | Passos | Resultado esperado | Resultado obtido | Evidência | Quem testou |
|---|---|---|---|---|---|---|
| A1 | Colaborador (`ana.silva@empresa.pt`) | Entrar e pedir o Visual Studio | Entra em «As minhas chaves»; o pedido fica à espera do Rui | Por preencher | | |
| A2 | Colaborador (`ana.silva@empresa.pt`) | Abrir «Pedir chave» outra vez | Visual Studio «Já pediu», Power BI e Acrobat «Já tem esta chave» | Por preencher | | |
| A3 | Qualquer | Entrar com `ana@gmail.com` | Recusado: «Use o email da empresa» | Por preencher | | |
| A4 | Responsável (`rui.costa@empresa.pt`) | Aprovar o pedido da Ana | O pedido sai da lista e fica «Aprovado» | Por preencher | | |
| A5 | Responsável (`rui.costa@empresa.pt`) | Rejeitar um pedido sem escolher motivo | «Rejeitar» fica desativado até escolher o motivo | Por preencher | | |
| A6 | Técnico (`pedro.santos@empresa.pt`) | Em «Entregas», assumir e entregar a chave da Ana | A Ana passa a ver o código | Por preencher | | |
| A7 | Técnico (`pedro.santos@empresa.pt`) | Assumir um pedido do SAP GUI | Aviso «Não há chaves disponíveis»; «Entregar chave» desativado | Por preencher | | |
| A8 | Colaborador (`carla.mendes@empresa.pt`) | Fazer um 4.º pedido com 3 em curso | Recusado: «Já tem 3 pedidos em curso» | Por preencher | | |
| A9 | Administrador (`marta.pinto@empresa.pt`) | Revogar o Acrobat na ficha da Ana | A chave fica «Revogada» e nunca mais aparece como livre | Por preencher | | |
| A10 | Administrador (`marta.pinto@empresa.pt`) | Filtrar os registos por colaborador e estado | Só as linhas pedidas, sem barra de scroll horizontal | Por preencher | | |
| A11 | Colaborador (`colaborador@empresa.pt`) | Abrir `/admin/chaves` pelo endereço | «Sem permissão» | Por preencher | | |

## Problemas que encontrámos

| Problema | O que se passava | Como resolvemos |
|---|---|---|
| O `npm install` falhava com `Cannot read properties of null (reading 'edgesOut')` | Um erro do npm 10, agravado por faltar uma dependência que a Testing Library exige (`@testing-library/dom`) | Acrescentámos a dependência e passámos para o Node 24 (que traz o npm 11) |
| Os testes do frontend nem arrancavam (`Cannot read properties of undefined (reading 'bind')`) | O jsdom, que simula o browser nos testes, já não funciona com o Node 20 | Fixámos o Node 24 no projeto (`frontend/.nvmrc`) |
| Os scripts SQL apareciam vazios dentro do contentor da base de dados | Num dos ambientes, o Docker corria dentro de outro contentor e não via as pastas do computador | Os scripts passaram a ser copiados para as imagens Docker |
| Aviso do pytest a dizer que não conseguia gravar a cache | O contentor corre com um utilizador sem privilégios, de propósito | Desligámos a cache do pytest, que não faz falta |
| Aviso de que o `httpx` estava obsoleto nos testes da API | O FastAPI passou a usar o `httpx2` | Trocámos a biblioteca |
| Aviso de que o segredo da sessão era curto demais | O valor de exemplo tinha menos de 32 caracteres | Pusemos um exemplo mais longo no `.env.example` e a indicação de como gerar um a sério |
| O passo do guião do SAP GUI sem chaves não dava o resultado esperado | O Bruno já tinha uma chave do SAP, por isso era recusado por «já tem uma chave deste software» e não por «não há chaves» | O passo passou a ser da Carla, que não tem nenhuma chave do SAP (hoje é o passo 8) |
| Um teste do frontend mostrava a mensagem de erro genérica em vez da do RNG07 | A API falsa do teste devolvia sempre o mesmo objeto de resposta, e o corpo de uma resposta só se pode ler uma vez | A API falsa passou a criar uma resposta nova em cada chamada |
| Duas aprovações ao mesmo tempo podiam entregar a mesma chave | Trancávamos a chave escolhida com `FOR UPDATE SKIP LOCKED`. No modo normal do PostgreSQL (*read committed*), uma consulta que já tinha começado ainda via a chave como livre depois de a outra transação a gravar, e a linha da chave não muda, por isso não havia nova verificação | Passámos a trancar a linha do software antes de escolher a chave. A escolha corre depois do trancamento e já vê o que a anterior gravou |
| *Deadlock* no teste de 6 aprovações em simultâneo | Gravar um pedido faz o PostgreSQL confirmar as chaves estrangeiras com um trancamento leve nas pessoas e no software referidos. O nosso `FOR UPDATE` bloqueava esse trancamento: a aprovação do pedido do Bruno esperava pela linha do Rui (o responsável), e a do pedido do Rui esperava pelo software | Trocámos para `FOR NO KEY UPDATE`, que tranca na mesma duas operações uma contra a outra mas não bloqueia as chaves estrangeiras |
| O E2E não encontrava o separador «Chaves» | Na página do administrador, o texto «Chaves» também aparece em «As minhas chaves», e o Playwright não sabia qual escolher | O teste passou a procurar o texto exato |
| O E2E encontrava duas linhas do PyCharm em «As minhas chaves» | A Ana tem a recusa do passo 3 e o pedido aprovado no passo 7, ambos do PyCharm | O teste procura a linha que está «Ativa» |
| Nas capturas, as tabelas não ocupavam a largura toda | O truque de CSS para as tabelas rolarem na horizontal (`display: block`) tirava-lhes a largura | A tabela voltou a ocupar 100% e é a página que rola em ecrãs pequenos |
| Num cartão do «Pedir chave», o texto descia quando o cartão do lado tinha o nome em duas linhas | Os cartões da mesma linha esticam até à altura do maior, e o conteúdo espalhava-se | O conteúdo fica alinhado em cima (`align-content: start`) |
| No telemóvel (375 px), a tabela «Os meus pedidos» saía do ecrã e o botão «Histórico» ficava escondido | Quatro colunas não cabem em 343 px | Em ecrãs pequenos, a coluna da data esconde-se e as células têm menos espaço |
| O E2E falhava de vez em quando: uma vez a mensagem do pedido não apareceu, outra vez a lista de software não carregou, outra vez o login demorou mais de 5 segundos | Nos registos do backend estava `ConnectionTimeout`: abrir a ligação ao PostgreSQL demorou mais de 3 segundos. Não era a consulta. Medimos 635 ligações durante o E2E: o DNS e a rede estavam sempre a ~0 ms, e o tempo perdia-se no arranque do processo que o PostgreSQL cria para cada ligação nova. O servidor (que é o mesmo onde a aplicação vai ficar) tinha 5 GB de memória em *swap*; com o browser do E2E a pedir mais memória, partes do PostgreSQL iam para o disco, e cada ligação nova tinha de esperar que voltassem. Primeiro subimos o limite para 10 s, mas isso só escondia o problema | O backend passou a usar um **pool de ligações** (`psycopg_pool`): as ligações ficam abertas e são reutilizadas, por isso o PostgreSQL já não arranca um processo por pedido. O limite voltou a 3 s. Teste novo: `test_ligacoes.py` (20 pedidos seguidos usam no máximo as ligações do pool) |
| O botão «Copiar» não fazia nada na instância de teste do laboratório | O browser só deixa usar a área de transferência (`navigator.clipboard`) em HTTPS ou em `localhost`, e o laboratório usa HTTP. No servidor, com HTTPS, funcionaria | Em HTTP, o botão usa o método antigo (uma caixa de texto escondida e «copiar»). Testado nos dois casos em `BotaoCopiar.test.tsx` |
| Ao rever os vídeos: em «Pedir chave», a Ana podia escolher outra vez o que já tinha pedido ou já tinha, e só depois de carregar no botão é que era recusada; as recusas inúteis enchiam «Os meus pedidos» | O ecrã não sabia o que a pessoa já tinha ou já pedira | A lista de software diz agora, para cada programa, se a pessoa já o tem ou já o pediu, e o ecrã mostra-o bloqueado com a razão. A API continua a recusar (RNG04) se alguém tentar na mesma |
| Com o perfil «Responsável», os responsáveis passaram a ver o filtro «Todos os pendentes», que é só para técnicos e administradores | O ecrã mostrava o filtro a quem «não fosse colaborador», o que estava certo antes de haver o perfil «Responsável» | O ecrã passou a mostrá-lo só a técnicos e administradores. O teste de `Aprovacoes.test.tsx` apanhou o erro (o backend já recusava com 403) |
| Na sessão de testes do Pedro: o administrador saiu da página «Entregas», uma colaboradora entrou e ficou nessa página, que não é para ela | O ecrã Entrar não muda o endereço, por isso quem entrava ficava no endereço de quem saiu; e as rotas `/entregas` e `/aprovacoes` existiam para todos os perfis (o backend recusava os dados com 403, mas a página abria vazia) | Depois de entrar, a aplicação vai sempre para a página inicial do perfil; as páginas que o perfil não pode usar mostram «Sem permissão», com uma ligação para a página inicial. Testes em `App.test.tsx` e no passo 6 do E2E |
| Na sessão de testes do Pedro: nos registos de atividade, a tabela não cabia na página e a barra de scroll horizontal só aparecia no fundo da tabela | Eram 9 colunas numa página com 1040 px de largura | As 9 colunas passaram a 5, juntando o que é do mesmo assunto: a hora por baixo da data, o pedido e a chave por baixo do software, o motivo e o comentário por baixo do estado. Medimos no browser que nenhuma tabela da administração passa da largura da página |
| O E2E falhou uma vez no GitHub Actions, no passo 7: a tabela dos registos ainda tinha as 4 linhas do pedido da Ana quando o teste procurou a linha «Concluído» | Cada filtro faz um pedido à API, e a página aceitava qualquer resposta que chegasse, mesmo a de um filtro que já tinha mudado: se a resposta antiga chegasse por último, a tabela ficava errada. Ao investigar, vimos também que o filtro «Estado» não tinha «Aprovado» nem «Em execução» | A página passou a ignorar as respostas dos pedidos antigos (teste em `Admin.test.tsx` com uma resposta atrasada), o filtro tem os 6 estados, e o passo 7 do E2E espera pela tabela já filtrada antes de verificar |
| Na sessão de testes do Pedro: o botão «Sair» funcionava mas demorava muito | Medimos no browser, na instância de teste e na cópia: o pedido ao servidor demora menos de 15 ms e o ecrã Entrar aparece em cerca de 60 ms. Não conseguimos reproduzir a demora; pode ter sido quando o servidor estava sem memória (ver o problema dos testes intermitentes) | O botão passa logo a «A sair…» e fica desativado, para se ver que o clique foi aceite, e o pedido ao servidor desiste ao fim de 5 segundos, para nunca ficar preso. Por validar pelo grupo se ainda se nota |
| Na sessão de testes do Pedro: no histórico de um pedido não se via a linha de quando o pedido foi feito | A linha estava lá, mas aparecia como «Pendente de aprovação por Ana Silva»; e um pedido que nasce aprovado (topo da hierarquia) começava com «Aprovado por Helena Reis», que parece uma aprovação | A primeira linha do histórico passa a dizer «Pedido feito por…», com a justificação e o estado em que ficou |
| Na revisão dos documentos pelo grupo: o contexto tinha regras antigas que contradiziam as atuais, alguns motivos automáticos falavam de regras substituídas, e a base de dados não impedia uma data diferente do dia do timestamp, um `TRUNCATE` do histórico nem alguém ser o seu próprio responsável | Os documentos foram crescendo com o projeto e as regras mudaram várias vezes | O contexto passou a ter só a versão atual; as decisões ficaram com o estado de cada uma; os textos dos motivos M01, M02 e M04 foram corrigidos; e a base de dados ganhou as 3 verificações, com testes em `test_bd.py` |
