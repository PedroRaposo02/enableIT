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
| `backend/tests/test_regras.py` | Cada regra sozinha, sem base de dados: RNG04, RNG05, RNG06, RNG07 e RNG09, incluindo os limites (2 de 3 chaves passa, 3 de 3 recusa; uma chave expirada ou fora da validade nunca é entregue; o email `x@falsaempresa.pt` não passa por ser «parecido») |
| `backend/tests/test_api_auth.py` | Entrar (UC01): login certo com cookie seguro, palavra-passe errada e email desconhecido com a mesma mensagem genérica, email de outro domínio (RNG07), campos em falta, rota protegida sem sessão (401), cookie falsificado, sair, e colaborador numa rota de administrador (403) |
| `backend/tests/test_api_pedidos.py` | Pedir chave (UC02) com os passos 2, 3 e 7 da demonstração, cada recusa gravada com o motivo certo, justificação vazia, software inexistente, e dois testes de pedidos em simultâneo: 6 pessoas a pedir 4 chaves livres, e a Ana a pedir duas chaves ao mesmo tempo quando só lhe falta uma. Também a lista de software, «As minhas chaves» e o histórico (só para o dono ou o administrador) |
| `backend/tests/test_bd.py` | A base de dados: contagens dos dados de teste, calendário em português, palavras-passe em hash, a vista do estado atual, chaves livres, chaves estrangeiras, valores permitidos, e que a base recusa alterar ou apagar o histórico (RNF03) |
| `backend/tests/test_api_saude.py` | A rota de saúde responde «ok», ou 503 quando a base de dados não responde |
| `frontend/src/App.test.tsx` | O ecrã Entrar: aparece sem sessão, recusa um email sem `@` sem chamar a API e mostra a mensagem do RNG07. E os rótulos dos estados («Ativa», «Revogada», «Recusado») |
| `frontend/src/paginas/PedirChave.test.tsx` | A página Pedir chave: mostra o código com o botão Copiar, mostra a mensagem quando o pedido é recusado, não pede sem justificação e desativa o botão quando não há chaves ou o programa não precisa de chave |

## Resultados

| Data | Parte | Resultado |
|---|---|---|
| 2026-11-30 | Backend (pytest) | 69 de 69 a passar |
| 2026-11-30 | Frontend (Vitest) | 8 de 8 a passar |

Além dos testes automáticos, corremos à mão os passos 1 a 4 da demonstração através do nginx, com a base de dados acabada de criar. A Ana recebeu o código do Visual Studio, foi recusada no PyCharm por limite e o login com `ana@gmail.com` foi recusado.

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
