# Backlog do enableIT

Backlog reduzido, com as tarefas do plano de trabalho. Cada tarefa tem um **responsável**: a pessoa que revê, valida e explica essa parte na apresentação.

- **Prioridade (MoSCoW):** **M** = Must (tem de estar no fim) · **S** = Should (devia estar) · **C** = Could (opcional, só depois do Marco M2).
- **Estados:** Por fazer · Em curso · Em revisão · Feito. O critério de «Feito» depende do tipo de tarefa (ver abaixo).
- **Validação:** «Feito» quer dizer que a tarefa está pronta; a coluna «Validação» diz se o grupo já a confirmou. Fica «Por validar» até lá.
- O responsável de cada tarefa segue os responsáveis de cada fase do plano. Onde a fase tem várias pessoas, a divisão por tarefa é uma **proposta, por validar pelo grupo**.

## Critério de «Feito» por tipo de tarefa

| Tipo | Feito quando |
|---|---|
| Código (backend ou frontend) | Os testes automáticos da parte alterada passam, a documentação está atualizada e há commit |
| Base de dados | O esquema e os dados de teste arrancam sem erros, os testes da base de dados passam e o modelo de dados está atualizado |
| Testes | Os testes correm e os resultados estão em `docs/testes.md` |
| Documentação | O texto está coerente com o contexto e com a aplicação, e foi revisto por outra pessoa do grupo |
| Validação manual | O resultado esperado, o obtido e a evidência estão registados em `docs/testes.md` |
| Apresentação | O guião está fechado e foi ensaiado pelo grupo |

## Quadro no GitHub Projects

O quadro visível que o enunciado pede fica no **GitHub Projects** do repositório.

1. No GitHub, abrir o repositório → separador **Projects** → **New project** → modelo **Board**. Nome: `enableIT`.
2. Colunas (campo *Status*), por esta ordem: **Por fazer · Em curso · Em revisão · Feito**.
3. Criar um cartão por tarefa desta tabela, com o título `F0.1 · Estrutura do repositório`. No corpo, o critério de «feito» da tarefa.
4. Campos extra do projeto: *Prioridade* (Must, Should, Could), *Responsável* (pessoa do grupo) e *Fase* (0 a 5, Opcional).
5. Mover o cartão sempre que o estado mudar, e manter esta tabela igual ao quadro.

Os cartões podem também ser *issues*, criadas com `gh issue create`. Isso só se faz com o acordo do grupo. **Por confirmar pelo grupo:** que o quadro existe e está igual a esta tabela.

## Tarefas

| Código | Título | Prioridade | Responsável | Estado | Validação |
|---|---|---|---|---|---|
| F0.1 | Estrutura do repositório, `.gitignore`, `.env.example` e README inicial | M | Pedro Raposo | Feito | Por validar |
| F0.2 | Docker Compose (`db`, `backend`, `frontend`) e `GET /api/saude` | M | Pedro Raposo | Feito | Por validar |
| F0.3 | Regras das mensagens de commit e dos co-autores | M | Pedro Raposo | Feito | Por validar |
| F0.4 | Backlog e quadro no GitHub Projects | M | Inês Rodrigues | Feito (falta confirmar o quadro) | Por validar |
| F0.5 | `decisoes.md`, `registo-ia.md` e `modelo-dados.md` | M | Inês Rodrigues | Feito | Por validar |
| F1.1 | `db/01_schema.sql`: tabelas, restrições, índices, sequências e vista | M | Pedro Raposo | Feito | Por validar |
| F1.2 | `db/02_seed.sql`: dados de teste | M | Inês Rodrigues | Feito | Por validar |
| F1.3 | Base de dados de testes `enableit_test` e fixture do pytest | M | Pedro Raposo | Feito | Por validar |
| F1.4 | Testes de sanidade da base de dados | M | Inês Rodrigues | Feito | Por validar |
| F2.1 | Autenticação: login, logout, `eu`, `utilizador_atual` e `so_admin` (UC01, RNG07, RNF02) | M | João Costa | Feito | Por validar |
| F2.2 | `regras.py`: as regras de negócio com TDD | M | Pedro Raposo | Feito | Por validar |
| F2.3 | Pedir um programa e `POST /api/pedidos` (UC02) | M | Pedro Raposo | Feito | Por validar |
| F2.4 | `GET /api/software`, `/pedidos/meus` e `/pedidos/{id}/historico` | M | Pedro Raposo | Feito | Por validar |
| F2.5 | Frontend: `api.ts`, página Entrar, cabeçalho e rota protegida | M | Inês Silva | Feito | Por validar |
| F2.6 | Frontend: Pedir chave e As minhas chaves (Marco M1) | M | Inês Silva | Feito | Por validar |
| F2b | Aprovação pelo responsável (UC04, RNG01–RNG03), com substitutos | M | Pedro Raposo / Inês Silva | Feito | Por validar |
| F2c.1 | Fluxo com técnico: assumir, entregar, instalar e rejeitar (UC05, UC06), perfil Responsável, chaves revogadas | M | Por definir | Feito | Por validar |
| F2c.2 | Frontend: página Entregas, com o aviso das chaves livres | M | Por definir | Feito | Por validar |
| F3.1 | Rotas de admin: utilizadores, software, licenças e motivos (UC09, UC10) | M | Pedro Raposo | Feito | Por validar |
| F3.2 | `GET /api/admin/registos` com filtros e paginação (UC08) | M | Pedro Raposo | Feito | Por validar |
| F3.3 | Revogar uma chave (UC11, RNG08) | M | João Costa | Feito | Por validar |
| F3.4 | Frontend: menu e páginas de administração, diálogo Revogar (Marco M2) | M | Inês Rodrigues | Feito | Por validar |
| F3.5 | Ficha do utilizador, com as chaves e o histórico de cada pedido | S | Por definir | Feito | Por validar |
| F3.6 | Criar chaves na administração, para testar (sequência `seq_id_licenca`) | C | Por definir | Feito | Por validar |
| F4.1 | E2E com Playwright do guião de demonstração | M | Inês Silva | Feito | Por validar |
| F4.2 | Testes do frontend com Vitest | M | João Costa | Feito | Por validar |
| F4.3 | `docs/testes.md`: plano, resultados, problemas e rastreabilidade | M | Inês Silva | Feito | Por validar |
| F4.4 | GitHub Actions com pytest, Vitest e E2E | S | João Costa | Feito | Por validar |
| F4.5 | Sessão de aceitação com os perfis todos (tabela em `docs/testes.md`) | M | João Costa | Por fazer | — |
| F4.6 | Melhorias da sessão de testes: página inicial e «Sem permissão», registos em 5 colunas, ecrã de entrada, histórico, «Sair» | M | Por definir | Feito | Por validar |
| F4.7 | Vídeos de cada funcionalidade | S | Por definir | Feito | Por validar |
| F5.1 | Deploy no servidor e `docs/deploy.md` | S | Pedro Raposo | Por fazer | — |
| F5.2 | `docs/manual-utilizacao.md` | M | Inês Rodrigues | Em revisão | Por validar |
| F5.3 | Rever `decisoes.md` e `registo-ia.md` | M | Inês Silva | Em revisão | Por validar |
| F5.4 | Apresentação final e guião de quem diz o quê | M | João Costa | Em revisão (proposta em `docs/apresentacao/`) | Por validar |
| F5.5 | README final | M | Pedro Raposo | Em revisão | Por validar |
| F5.6 | Revisão dos documentos: incongruências entre documentos e melhorias sugeridas pelo grupo | M | Por definir | Em revisão | Por validar |
| Opc. B | Gestão completa de utilizadores, software e licenças | C | Por definir | Por fazer (só a criação de chaves para testar, F3.6) | — |
| Opc. C | Comentários no pedido (UC07) | C | Por definir | Por fazer | — |
| Opc. D | Notificações na aplicação | C | Por definir | Por fazer | — |

F4.4 está como *Should* porque o plano a marca assim. F5.1 está como *Should* porque o enunciado pede a solução a funcionar e não um servidor. A demonstração também corre em local.
