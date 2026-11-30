# enableIT

O enableIT é uma pequena aplicação interna para gerir chaves de licenças de software. A ideia é simples: um colaborador entra com o email da empresa e pede a chave do programa de que precisa. O pedido segue a hierarquia: o responsável dele aprova e, nesse momento, o sistema entrega o código, se as regras o permitirem. Do outro lado, o administrador vê quem tem que chaves, consulta o histórico e pode revogar uma chave quando é preciso.

É o projeto do Grupo 2 da Academia Natixis, no módulo DEVPROJ SUP, e continua o trabalho que fizemos no CVDA. Somos a Inês Rodrigues, a Inês Silva, o João Costa e o Pedro Raposo.

Se quiser perceber o projeto com calma (porque é que está feito assim, que regras segue e o que simplificámos em relação ao CVDA), leia o [**Sobre o projeto**](docs/sobre-o-projeto.md). Este README serve para pôr a aplicação a correr.

## O que já funciona

- Entrar com o email da empresa e a palavra-passe. Um email de fora (por exemplo `@gmail.com`) é recusado.
- Ver o software que se pode pedir. Quantas chaves livres há de cada programa só o administrador vê.
- Pedir uma chave. O pedido fica à espera da aprovação do responsável. Quem está no topo da hierarquia recebe o código logo.
- Ser recusado com uma mensagem clara quando uma regra não deixa: já ter uma chave ou um pedido do mesmo programa, ter já 3 pedidos à espera de aprovação, não haver chaves livres, ou o programa não precisar de chave. Chaves ativas pode ter as que precisar.
- Aprovar ou rejeitar pedidos na página «Aprovações». Quem aprova é o responsável do colaborador. Técnicos e administradores podem decidir qualquer pedido pendente, em substituição, com o filtro «Todos os pendentes».
- Ver «As minhas chaves», com o código escondido (Mostrar / Copiar), o estado de cada pedido e o histórico completo.
- Na «Administração» (só administradores): consultar os utilizadores (cada um com uma ficha, onde se veem e revogam as chaves dessa pessoa), o software com os totais de chaves, todas as chaves com quem as está a usar, e os registos de atividade, com filtros por pessoa, programa, estado e datas.
- Revogar uma chave, com um motivo. A chave fica logo livre para outra pessoa.

## Como pôr a correr

É preciso ter o Docker com o Docker Compose.

```sh
cp .env.example .env
# abra o .env e troque a POSTGRES_PASSWORD e o JWT_SEGREDO por valores seus

docker compose -f compose.yaml -f compose.dev.yaml up --build
```

Depois de arrancar:

- a aplicação fica em http://localhost:8080
- a documentação da API fica em http://localhost:8080/api/docs

Na primeira vez, a base de dados é criada já com dados de teste. Para voltar ao início (por exemplo, antes de uma demonstração), apague o volume e arranque outra vez:

```sh
docker compose -f compose.yaml -f compose.dev.yaml down -v
docker compose -f compose.yaml -f compose.dev.yaml up --build
```

## Utilizadores de teste

Todos usam a palavra-passe **`Demo1234!`**.

| Quem | Email | Perfil | Para que serve na demonstração |
|---|---|---|---|
| Ana Silva | ana.silva@empresa.pt | Colaborador | Começa com 2 chaves (Power BI e Acrobat) e pede mais |
| Rui Costa | rui.costa@empresa.pt | Colaborador, responsável da Contabilidade | Aprova os pedidos da Ana e do Bruno |
| Carla Mendes | carla.mendes@empresa.pt | Colaborador | Fica sem SAP GUI, porque não há chaves livres, e chega ao limite de 3 pedidos à espera |
| Helena Reis | helena.reis@empresa.pt | Colaborador, topo da hierarquia | Recebe as chaves logo, sem aprovação, e aprova os pedidos dos responsáveis |
| Pedro Santos | pedro.santos@empresa.pt | Técnico | Aprova em substituição quando o responsável não está |
| Marta Pinto | marta.pinto@empresa.pt | Administrador | Consulta tudo, revoga chaves e também pode aprovar em substituição |

Há mais alguns utilizadores (a Sara, responsável do Marketing, e os colegas Bruno e Diogo). A lista completa está no [Sobre o projeto](docs/sobre-o-projeto.md#os-dados-de-teste).

Para experimentar à vontade, sem estragar o guião, há também uma conta de teste por papel, todas com a mesma palavra-passe:

| Email | Perfil | Responsável |
|---|---|---|
| responsavel@empresa.pt | Colaborador, responsável (topo, sem superior) | — |
| colaborador@empresa.pt | Colaborador | Responsável Teste |
| tecnico@empresa.pt | Técnico | Responsável Teste |
| admin@empresa.pt | Administrador | Responsável Teste |

## Testes

```sh
# Backend: corre dentro do contentor, numa base de dados só para testes
docker compose -f compose.yaml -f compose.dev.yaml run --rm backend pytest -v

# Frontend: precisa do Node 24
cd frontend
npm install
npm test

# De ponta a ponta, no browser (com a base de dados acabada de criar)
docker compose -f compose.yaml -f compose.dev.yaml --profile e2e run --rm --build e2e
```

O teste de ponta a ponta segue o guião da demonstração no browser e muda os dados. Antes e depois de o correr, faça `down -v`. Os testes correm também no GitHub Actions em cada push.

Os testes do backend nunca mexem nos dados da aplicação: usam uma base à parte (`enableit_test`), que é apagada e criada outra vez antes de cada teste. O que cada teste cobre e os problemas que fomos encontrando estão em [docs/testes.md](docs/testes.md).

## Como está organizado

```
frontend/   o que o utilizador vê (React + TypeScript), servido por um nginx
backend/    a API (Python + FastAPI), onde vivem as regras de negócio
db/         os scripts SQL que criam a base de dados e os dados de teste
e2e/        o teste de ponta a ponta da demonstração, no browser (Playwright)
docs/       documentação: o projeto, o modelo de dados e os testes
```

## No servidor

No servidor, a aplicação corre atrás de um proxy e nenhum serviço abre portas para fora:

```sh
docker compose -f compose.yaml -f compose.server.yaml up -d --build
```

Só o contentor do frontend (`enableit-frontend`, porta 80) fica ligado à rede do proxy. A API e a base de dados ficam numa rede interna, sem acesso à internet.

## Documentação

- [Sobre o projeto](docs/sobre-o-projeto.md): o problema, o que a aplicação faz, as regras e as decisões que tomámos
- [Modelo de dados](docs/modelo-dados.md): as tabelas e o diagrama
- [Testes](docs/testes.md): como testamos e o que correu mal pelo caminho
- [Vídeos](docs/videos/README.md): um vídeo curto de cada funcionalidade, gravado no browser

## Licença

MIT (ver [LICENSE](LICENSE)).
