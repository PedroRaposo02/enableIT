# enableIT

O enableIT é a **Gestão de Pedidos de Software** de uma empresa: uma pequena aplicação interna para pedir programas e gerir as chaves de licenças.

Um colaborador entra com o email da empresa e pede o programa de que precisa. O pedido segue a hierarquia: o responsável dele aprova e, a seguir, um técnico do Suporte IT entrega a chave. Se o programa não precisar de chave, o técnico instala-o e marca o pedido como instalado: a aplicação não instala nada, só regista o que foi feito. O administrador vê quem tem que chaves, consulta tudo o que aconteceu e revoga uma chave quando é preciso.

É o projeto do Grupo 2 da Academia Natixis, no módulo DEVPROJ SUP, e continua o trabalho que fizemos no CVDA. Somos a Inês Rodrigues, a Inês Silva, o João Costa e o Pedro Raposo.

## Como é

| Pedir um programa | As minhas chaves |
|---|---|
| ![Pedir chave: o que a Ana já tem ou já pediu aparece bloqueado](docs/testes/03-ana-ve-o-que-ja-pediu.png) | ![As minhas chaves: o código entregue, escondido, com Mostrar e Copiar](docs/testes/06b-ana-recebe-o-codigo.png) |
| **Entregas (Suporte IT)** | **Registos de atividade (administração)** |
| ![Entregas: o técnico vê os pedidos aprovados e as chaves livres](docs/testes/06a-pedro-entregas.png) | ![Registos de atividade com filtros](docs/testes/07a-marta-registos-da-ana.png) |

Há também um [vídeo curto de cada funcionalidade](docs/videos/README.md), gravado no browser.

## Pôr a correr

Só é preciso o Docker, com o Docker Compose. Não é preciso instalar Python, Node nem PostgreSQL.

```sh
git clone https://github.com/PedroRaposo02/enableIT.git
cd enableIT

cp .env.example .env
# abra o .env e troque a POSTGRES_PASSWORD e o JWT_SEGREDO por valores seus

docker compose -f compose.yaml -f compose.dev.yaml up --build
```

Quando os três serviços (`db`, `backend` e `frontend`) estiverem prontos:

- a aplicação fica em **http://localhost:8080**
- a documentação da API fica em http://localhost:8080/api/docs

As portas só ficam abertas no próprio computador (`127.0.0.1`), não na rede.

Na primeira vez demora um pouco mais: as imagens são construídas e a base de dados é criada já com os dados de teste. Num computador lento, a base de dados pode levar um ou dois minutos a ficar pronta.

### Voltar ao início

Os dados ficam guardados entre arranques. Para voltar aos dados de teste originais (por exemplo, antes de uma demonstração), apague o volume e arranque outra vez:

```sh
docker compose -f compose.yaml -f compose.dev.yaml down -v
docker compose -f compose.yaml -f compose.dev.yaml up --build
```

### Reconstruir as imagens não é o mesmo que recriar a base de dados

- **`up --build`** reconstrói as imagens com o código atual (backend, frontend e os scripts SQL). Mas, se o volume da base de dados já existir, **os scripts SQL não voltam a correr**: o PostgreSQL só os corre quando o volume está vazio. Os dados ficam como estavam.
- **`down -v`** apaga o volume. No arranque seguinte, a base de dados é criada de novo, com o esquema e os dados de teste dos scripts.

Por isso, depois de mudar `db/01_schema.sql` ou `db/02_seed.sql`, é preciso `down -v` e `up --build` para ver a mudança. Isto apaga tudo o que foi feito na aplicação.

### Configuração

O `.env` tem os segredos e algumas regras configuráveis, como o domínio do email da empresa (`EMPRESA_DOMINIO`, por omissão `empresa.pt`) e o limite de pedidos em curso por pessoa (`MAX_PEDIDOS_EM_CURSO`, por omissão 3).

## O que esperar

Entre com um dos utilizadores de teste (lista mais abaixo). Cada perfil vê coisas diferentes:

| Perfil | Página inicial | O que pode fazer |
|---|---|---|
| Colaborador | As minhas chaves | Pedir um programa e ver as suas chaves (o código está escondido, com «Mostrar» e «Copiar») e o histórico de cada pedido, desde que foi feito |
| Responsável | As minhas chaves | O mesmo, e aprovar ou rejeitar os pedidos da sua equipa em «Aprovações» |
| Técnico | As minhas chaves | Em «Entregas», assumir os pedidos aprovados e entregar a chave ou marcar o programa como instalado. Também aprova em substituição de um responsável |
| Administrador | Administração | Tudo o que o técnico faz, e ainda consultar utilizadores, software, chaves e registos de atividade, revogar chaves e criar chaves novas para testar |

Um pedido passa por estes estados:

```
À espera de aprovação  →  Aprovado  →  Em execução  →  Ativa (ou Instalado)
   (o responsável)        (um técnico assume)   (o técnico entrega)
```

Se quem pede não tiver responsável (o topo da hierarquia) ou for técnico, o pedido salta a aprovação e vai logo para o Suporte IT. Em qualquer passo, o pedido pode ser rejeitado, com um motivo.

As regras que vai encontrar:

- **Só entra quem tem email da empresa** (`@empresa.pt`). Um `@gmail.com` é recusado.
- **Nada repetido:** o que já tem, ou já pediu e está em curso, aparece bloqueado em «Pedir chave», com a razão.
- **No máximo 3 pedidos em curso** por pessoa. O número de chaves ativas não tem limite.
- **Quem pede e quem aprova não sabem quantas chaves há.** Só os técnicos e os administradores veem as chaves livres. Sem nenhuma, «Entregar chave» fica desativado e ele espera ou rejeita o pedido.
- **Ninguém trata dos seus próprios pedidos**, nem os técnicos nem os administradores.
- **Uma chave revogada fica «Revogada»** e nunca volta a ser entregue.
- **Cada perfil só vê o que lhe cabe.** Se abrir o endereço de uma página que não é para o seu perfil, vê «Sem permissão». A API também recusa (403).
- **O histórico nunca se altera:** cada passo de um pedido é uma linha nova, com quem a fez e quando.

Para uma demonstração completa, siga o [guião de demonstração](docs/sobre-o-projeto.md#o-guião-da-demonstração), em 10 passos. É o mesmo que o teste de ponta a ponta corre no browser.

## Dados disponíveis

Os dados são fictícios e são criados automaticamente no primeiro arranque (`db/02_seed.sql`). Os nomes dos programas são reais, mas as chaves são inventadas e o licenciamento está simplificado. Todos os utilizadores têm a palavra-passe **`Demo1234!`**.

> **Só para testes e demonstrações.** A palavra-passe das contas de teste é pública, por isso a aplicação só pode estar numa rede privada. Um uso real precisaria de utilizadores e palavras-passe próprios, sem estes dados.

### Utilizadores

| Nome | Email | Departamento | Perfil | Responsável |
|---|---|---|---|---|
| Ana Silva | ana.silva@empresa.pt | Contabilidade | Colaborador | Rui Costa |
| Bruno Lopes | bruno.lopes@empresa.pt | Contabilidade | Colaborador | Rui Costa |
| Carla Mendes | carla.mendes@empresa.pt | Marketing | Colaborador | Sara Nunes |
| Diogo Ferreira | diogo.ferreira@empresa.pt | Marketing | Colaborador | Sara Nunes |
| Rui Costa | rui.costa@empresa.pt | Contabilidade | Responsável | Helena Reis |
| Sara Nunes | sara.nunes@empresa.pt | Marketing | Responsável | Helena Reis |
| Helena Reis | helena.reis@empresa.pt | Direção | Responsável (topo) | — |
| Pedro Santos | pedro.santos@empresa.pt | Suporte IT | Técnico | Helena Reis |
| Marta Pinto | marta.pinto@empresa.pt | Suporte IT | Administrador | Helena Reis |

Para experimentar à vontade, sem estragar o guião, há uma conta de teste por perfil:

| Email | Perfil | Responsável |
|---|---|---|
| colaborador@empresa.pt | Colaborador | Responsável Teste |
| responsavel@empresa.pt | Responsável (topo) | — |
| tecnico@empresa.pt | Técnico | Responsável Teste |
| admin@empresa.pt | Administrador | Responsável Teste |

### Software e chaves

| Software | Chaves | Em uso | Livres | Notas |
|---|---|---|---|---|
| SAP GUI | 2 | 2 (Rui e Bruno) | 0 | Serve para mostrar o que acontece quando não há chaves |
| Adobe Acrobat Pro | 3 | 1 (Ana) | 1 | A L0022 está expirada |
| Power BI Pro | 5 | 1 (Ana, a L0042) | 4 | |
| Visual Studio Professional | 4 | 1 (Diogo) | 3 | |
| PyCharm Professional | 2 | 0 | 1 | A L0050 foi revogada à Carla |
| Notepad++ | — | — | — | Não usa chave: pede-se uma instalação |
| AutoCAD | 0 | — | — | Indisponível: não aparece para pedir |

Os códigos das chaves são fictícios, no formato `XXXXX-XXXXX-XXXXX-XXXXX`. As chaves criadas na administração recebem um número automático, a partir de L0100.

### Histórico de novembro

A aplicação começa com 7 pedidos já tratados, para haver o que ver nas chaves e nos registos:

| Pedido | Quem pediu | Software | Como acabou |
|---|---|---|---|
| 1024 | Ana | Power BI Pro | Aprovado pelo Rui, chave L0042 entregue pelo Pedro |
| 1025 | Rui | SAP GUI | Aprovado pela Helena (o pedido de um responsável vai para o superior), chave L0010 |
| 1026 | Bruno | SAP GUI | Aprovado pelo Rui, chave L0011 |
| 1027 | Ana | Adobe Acrobat Pro | Aprovado pelo Rui, chave L0020 |
| 1028 | Diogo | Visual Studio Professional | Aprovado pela Sara, chave L0030 |
| 1029 | Carla | PyCharm Professional | Entregue e depois revogado pela Marta («Já não precisa do software») |
| 1030 | Carla | SAP GUI | Aprovado pela Sara, mas recusado na entrega: não havia chaves livres |

Quem rejeita ou revoga escolhe um motivo de uma lista:

- **Rejeitar um pedido:** sem justificação suficiente, já existe alternativa aprovada, custo elevado, risco de segurança.
- **Revogar uma chave:** colaborador saiu da empresa, já não precisa do software, uso indevido da chave, chave comprometida.

Há ainda os motivos que o sistema usa sozinho, por exemplo «Sem chaves disponíveis para este software».

## Testes

```sh
# Backend (pytest): corre dentro do contentor, numa base de dados só para testes
docker compose -f compose.yaml -f compose.dev.yaml run --rm backend pytest -v

# Frontend (Vitest): precisa do Node 24
cd frontend
npm install
npm test

# De ponta a ponta, no browser (Playwright), com a base de dados acabada de criar
docker compose -f compose.yaml -f compose.dev.yaml --profile e2e run --rm --build e2e
```

O teste de ponta a ponta segue o guião de demonstração e muda os dados: faça `down -v` antes e depois de o correr. Os testes do backend nunca mexem nos dados da aplicação, porque usam uma base à parte (`enableit_test`), criada outra vez antes de cada teste. Os testes correm também no GitHub Actions em cada push.

O que cada teste cobre, e os problemas que fomos encontrando pelo caminho, estão em [docs/testes.md](docs/testes.md).

## Como está organizado

```
frontend/   o que o utilizador vê (React + TypeScript), servido por um nginx
backend/    a API (Python + FastAPI), onde vivem as regras de negócio
db/         os scripts SQL que criam a base de dados e os dados de teste
e2e/        o teste de ponta a ponta da demonstração, no browser (Playwright)
docs/       documentação: o projeto, o modelo de dados, os testes e os vídeos
```

O frontend nunca fala com a base de dados: pede tudo à API, e é a API que aplica as regras e verifica as permissões.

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
- [Manual de utilização](docs/manual-utilizacao.md): o que cada perfil pode fazer, passo a passo
- [Vídeos](docs/videos/README.md): um vídeo curto de cada funcionalidade
- [Apresentação](docs/apresentacao/README.md): a estrutura da apresentação final e o guião da demonstração
- [Decisões](docs/decisoes.md): cada decisão com impacto, as alternativas e o porquê
- [Registo do uso de IA](docs/registo-ia.md): onde usámos IA e quem decidiu o quê
- [Backlog](docs/backlog.md): as tarefas, os responsáveis e o estado
- [Contexto](docs/contexto.md): os requisitos, as regras, os casos de uso e o modelo de dados de partida

## Licença

MIT (ver [LICENSE](LICENSE)).
