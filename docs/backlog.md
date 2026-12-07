# Backlog do enableIT

Backlog reduzido, com as tarefas do plano de trabalho. Cada tarefa tem um **responsável**: a pessoa que revê, valida e explica essa parte na apresentação.

- **Prioridade (MoSCoW):** **M** = Must (tem de estar no fim) · **S** = Should (devia estar) · **C** = Could (opcional, só depois do Marco M2).
- **Estados:** Por fazer · Em curso · Em revisão · Feito. Uma tarefa só passa a **Feito** com os testes a passar, a documentação atualizada e o commit feito.
- O responsável de cada tarefa segue os responsáveis de cada fase do plano. Onde a fase tem várias pessoas, a divisão por tarefa é uma **proposta, por validar pelo grupo**.

## Quadro no GitHub Projects

O quadro visível que o enunciado pede fica no **GitHub Projects** do repositório.

1. No GitHub, abrir o repositório → separador **Projects** → **New project** → modelo **Board**. Nome: `enableIT`.
2. Colunas (campo *Status*), por esta ordem: **Por fazer · Em curso · Em revisão · Feito**.
3. Criar um cartão por tarefa desta tabela, com o título `F0.1 · Estrutura do repositório`. No corpo, o critério de «feito» da tarefa.
4. Campos extra do projeto: *Prioridade* (Must, Should, Could), *Responsável* (pessoa do grupo) e *Fase* (0 a 5, Opcional).
5. Mover o cartão sempre que o estado mudar, e manter esta tabela igual ao quadro.

Os cartões podem também ser *issues*, criadas com `gh issue create`. Isso só se faz com o acordo do grupo.

## Tarefas

| Código | Título | Prioridade | Responsável | Estado |
|---|---|---|---|---|
| F0.1 | Estrutura do repositório, `.gitignore`, `.env.example` e README inicial | M | Pedro Raposo | Feito |
| F0.2 | Docker Compose (`db`, `backend`, `frontend`) e `GET /api/saude` | M | Pedro Raposo | Feito |
| F0.3 | Regras das mensagens de commit e dos co-autores | M | Pedro Raposo | Feito |
| F0.4 | Backlog e quadro no GitHub Projects | M | Inês Rodrigues | Feito |
| F0.5 | `decisoes.md`, `registo-ia.md` e `modelo-dados.md` | M | Inês Rodrigues | Feito |
| F1.1 | `db/01_schema.sql`: tabelas, restrições, índices, sequência e vista | M | Pedro Raposo | Feito |
| F1.2 | `db/02_seed.sql`: dados de teste da secção 8 | M | Inês Rodrigues | Feito |
| F1.3 | Base de dados de testes `enableit_test` e fixture do pytest | M | Pedro Raposo | Feito |
| F1.4 | Testes de sanidade da base de dados | M | Inês Rodrigues | Feito |
| F2.1 | Autenticação: login, logout, `eu`, `utilizador_atual` e `so_admin` (UC01, RNG07, RNF02) | M | João Costa | Feito |
| F2.2 | `regras.py`: RNG04, RNG05, RNG06 e RNG09 com TDD | M | Pedro Raposo | Feito |
| F2.3 | `pedir_chave()` e `POST /api/pedidos` (UC02) | M | Pedro Raposo | Feito |
| F2.4 | `GET /api/software`, `/pedidos/meus` e `/pedidos/{id}/historico` | M | Pedro Raposo | Feito |
| F2.5 | Frontend: `api.ts`, página Entrar, cabeçalho e rota protegida | M | Inês Silva | Feito |
| F2.6 | Frontend: Pedir chave e As minhas chaves (Marco M1) | M | Inês Silva | Feito |
| F3.1 | Rotas de admin: utilizadores, software, licenças e motivos (UC09, UC10) | M | Pedro Raposo | Feito |
| F3.2 | `GET /api/admin/registos` com filtros e paginação (UC08) | M | Pedro Raposo | Feito |
| F3.3 | `revogar_chave()` e rota de revogação (UC11, RNG08) | M | João Costa | Feito |
| F3.4 | Frontend: menu e páginas de administração, diálogo Revogar (Marco M2) | M | Inês Rodrigues | Feito |
| F4.1 | E2E com Playwright do guião de demonstração | M | Inês Silva | Feito |
| F4.2 | Testes do frontend com Vitest | M | João Costa | Feito |
| F4.3 | `docs/testes.md`: plano, resultados, problemas e rastreabilidade | M | Inês Silva | Feito |
| F4.4 | GitHub Actions com pytest e Vitest | S | João Costa | Feito |
| F4.5 | Sessão de aceitação com os perfis todos | M | João Costa | Por fazer |
| F5.1 | Deploy no servidor e `docs/deploy.md` | S | Pedro Raposo | Por fazer |
| F5.2 | `docs/manual-utilizacao.md` | M | Inês Rodrigues | Por fazer |
| F5.3 | Rever `decisoes.md` e `registo-ia.md` | M | Inês Silva | Por fazer |
| F5.4 | Apresentação final e guião de quem diz o quê | M | João Costa | Por fazer |
| F5.5 | README final | M | Pedro Raposo | Por fazer |
| F2b | Aprovação pelo responsável (UC04, RNG01–RNG03), com substitutos | M | Pedro Raposo / Inês Silva | Feito |
| Opc. B | Gestão completa de utilizadores, software e licenças | C | Por definir | Por fazer |
| Opc. C | Comentários no pedido (UC07) | C | Por definir | Por fazer |
| Opc. D | Notificações na aplicação | C | Por definir | Por fazer |

F4.4 está como *Should* porque o plano a marca assim. F5.1 está como *Should* porque o enunciado pede a solução a funcionar e não um servidor. A demonstração também corre em local.
