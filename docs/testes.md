# Testes

Aqui está o que testamos, como se corre e, sobretudo, os problemas que fomos encontrando e como os resolvemos.

## Como correr

```sh
# Backend (pytest): corre dentro do contentor, numa base de dados só para testes
docker compose -f compose.yaml -f compose.dev.yaml run --rm backend pytest -v

# Frontend (Vitest), com o Node 24
cd frontend && npm install && npm test
```

Os testes do backend usam uma base de dados à parte, a `enableit_test`. Antes de cada teste, essa base é apagada e criada outra vez com os mesmos scripts da aplicação (`db/01_schema.sql` e `db/02_seed.sql`). Cada teste começa assim exatamente com os dados de teste, e um teste nunca estraga o seguinte. Depois de mudar um `.sql`, é preciso juntar `--build` ao `run`, para a imagem do backend receber o ficheiro novo.

As regras de negócio foram escritas com os testes primeiro: o teste a falhar, depois o código que o faz passar.

## O que está coberto

| Ficheiro | O que verifica |
|---|---|
| `backend/tests/test_regras.py` | Cada regra sozinha, sem base de dados: RNG01 a RNG07 e RNG09, incluindo quem pode aprovar (o responsável, um técnico, um administrador, mas nunca o próprio) e os motivos que servem para rejeitar, e os limites (2 de 3 chaves passa, 3 de 3 recusa; uma chave expirada ou fora da validade nunca é entregue; o email `x@falsaempresa.pt` não passa por ser «parecido») |
| `backend/tests/test_api_auth.py` | Entrar (UC01): login certo com cookie seguro, palavra-passe errada e email desconhecido com a mesma mensagem genérica, email de outro domínio (RNG07), campos em falta, rota protegida sem sessão (401), cookie falsificado, sair, e colaborador numa rota de administrador (403) |
| `backend/tests/test_api_pedidos.py` | Pedir chave (UC02) com os passos 2, 3, 8 e 9 da demonstração: o pedido fica à espera do responsável, os pendentes contam para o limite, quem está no topo recebe logo, cada recusa fica gravada com o motivo certo. Também justificação vazia, software inexistente, a Ana a pedir duas chaves ao mesmo tempo quando só lhe falta uma, a lista de software, «As minhas chaves» e o histórico (só para o dono ou o administrador) |
| `backend/tests/test_api_aprovacoes.py` | Aprovar e rejeitar (UC04) com os passos 5 e 7: o responsável vê e aprova, o técnico aprova em substituição, o filtro «Todos os pendentes» só para técnicos e administradores, outro colaborador não decide (403), ninguém decide o próprio pedido (RNG02), um pedido decidido não se decide outra vez (RNG01), a rejeição exige um motivo de rejeição (RNG03), e um pedido aprovado sem chaves livres fica rejeitado. E dois testes de concorrência: 6 aprovações ao mesmo tempo para 4 chaves livres, e dois aprovadores a decidir o mesmo pedido ao mesmo tempo |
| `backend/tests/test_api_admin.py` | A administração (UC08 a UC11): colaboradores e técnicos recebem 403 em todas as rotas de admin; utilizadores com o responsável e as chaves ativas; software com os totais (livres, em uso, expiradas); chaves com «em uso por»; registos ordenados, com cada filtro e com paginação; revogar (passo 6) liberta a chave, não se revoga duas vezes, e só com um motivo de revogação |
| `backend/tests/test_guiao.py` | O guião de demonstração completo, os 9 passos seguidos, via API |
| `backend/tests/test_bd.py` | A base de dados: contagens dos dados de teste, calendário em português, palavras-passe em hash, a vista do estado atual, chaves livres, chaves estrangeiras, valores permitidos, e que a base recusa alterar ou apagar o histórico (RNF03) |
| `backend/tests/test_api_saude.py` | A rota de saúde responde «ok», ou 503 quando a base de dados não responde |
| `frontend/src/App.test.tsx` | O ecrã Entrar: aparece sem sessão, recusa um email sem `@` sem chamar a API e mostra a mensagem do RNG07. E os rótulos dos estados («Ativa», «Revogada», «Recusado») |
| `frontend/src/paginas/PedirChave.test.tsx` | A página Pedir chave: diz que o pedido fica à espera do responsável, mostra o código com o botão Copiar (no topo da hierarquia), mostra a mensagem quando o pedido é recusado, não pede sem justificação e desativa o botão quando não há chaves ou o programa não precisa de chave |

| `frontend/src/paginas/Aprovacoes.test.tsx` | A página Aprovações: o responsável aprova, o filtro «Todos os pendentes» só aparece a técnicos e administradores, «Rejeitar» só fica ativo depois de escolher o motivo, e quem vê o menu |

| `frontend/src/paginas/admin/Admin.test.tsx` | As páginas de administração: só a chave em uso tem «Revogar», que pede o motivo antes de confirmar; os filtros dos registos vão no pedido à API |

## Resultados

| Data | Parte | Resultado |
|---|---|---|
| 2026-11-30 | Backend (pytest) | 69 de 69 a passar |
| 2026-11-30 | Frontend (Vitest) | 8 de 8 a passar |
| 2026-11-30 | Backend (pytest), com a aprovação | 106 de 106 a passar (os de concorrência, 10 vezes seguidas) |
| 2026-11-30 | Frontend (Vitest), com a aprovação | 13 de 13 a passar |
| 2026-11-30 | Backend (pytest), com a administração | 134 de 134 a passar |
| 2026-11-30 | Frontend (Vitest), com a administração | 15 de 15 a passar |

Além dos testes automáticos, corremos os 9 passos da demonstração através do nginx (como o browser faz), com a base de dados acabada de criar, e deram todos o resultado esperado. Falta correr o mesmo percurso no browser, com o teste E2E.

## Problemas que encontrámos

| Problema | O que se passava | Como resolvemos |
|---|---|---|
| O `npm install` falhava com `Cannot read properties of null (reading 'edgesOut')` | Um erro do npm 10, agravado por faltar uma dependência que a Testing Library exige (`@testing-library/dom`) | Acrescentámos a dependência e passámos para o Node 24 (que traz o npm 11) |
| Os testes do frontend nem arrancavam (`Cannot read properties of undefined (reading 'bind')`) | O jsdom, que simula o browser nos testes, já não funciona com o Node 20 | Fixámos o Node 24 no projeto (`frontend/.nvmrc`) |
| Os scripts SQL apareciam vazios dentro do contentor da base de dados | Num dos ambientes, o Docker corria dentro de outro contentor e não via as pastas do computador | Os scripts passaram a ser copiados para as imagens Docker |
| Aviso do pytest a dizer que não conseguia gravar a cache | O contentor corre com um utilizador sem privilégios, de propósito | Desligámos a cache do pytest, que não faz falta |
| Aviso de que o `httpx` estava obsoleto nos testes da API | O FastAPI passou a usar o `httpx2` | Trocámos a biblioteca |
| Aviso de que o segredo da sessão era curto demais | O valor de exemplo tinha menos de 32 caracteres | Pusemos um exemplo mais longo no `.env.example` e a indicação de como gerar um a sério |
| O passo 7 da demonstração não dava o resultado esperado | O Bruno já tinha uma chave do SAP, por isso era recusado por «já tem uma chave deste software» e não por «não há chaves» | Mudámos o passo 7 para a Carla, que não tem nenhuma chave do SAP |
| Um teste do frontend mostrava a mensagem de erro genérica em vez da do RNG07 | A API falsa do teste devolvia sempre o mesmo objeto de resposta, e o corpo de uma resposta só se pode ler uma vez | A API falsa passou a criar uma resposta nova em cada chamada |
| Duas aprovações ao mesmo tempo podiam entregar a mesma chave | Trancávamos a chave escolhida com `FOR UPDATE SKIP LOCKED`. No modo normal do PostgreSQL (*read committed*), uma consulta que já tinha começado ainda via a chave como livre depois de a outra transação a gravar, e a linha da chave não muda, por isso não havia nova verificação | Passámos a trancar a linha do software antes de escolher a chave. A escolha corre depois do trancamento e já vê o que a anterior gravou |
| *Deadlock* no teste de 6 aprovações em simultâneo | Gravar um pedido faz o PostgreSQL confirmar as chaves estrangeiras com um trancamento leve nas pessoas e no software referidos. O nosso `FOR UPDATE` bloqueava esse trancamento: a aprovação do pedido do Bruno esperava pela linha do Rui (o responsável), e a do pedido do Rui esperava pelo software | Trocámos para `FOR NO KEY UPDATE`, que tranca na mesma duas operações uma contra a outra mas não bloqueia as chaves estrangeiras |
