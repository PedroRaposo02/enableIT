# Registo do uso de IA

O enunciado deixa usar IA generativa, desde que o grupo compreenda, valide e saiba explicar tudo o que entrega, e que registe onde a usou nas decisões principais. Este ficheiro faz esse balanço.

## Como usámos a IA

O projeto parte do trabalho que o grupo fez em CVDA (PL01 a PL06): o problema, os requisitos, as regras de negócio, os casos de uso e o modelo de dados em estrela. Foi o grupo que decidiu o âmbito, a stack, as regras e as mudanças de rumo ao longo do trabalho, e que testou a aplicação e apontou o que estava mal.

Usámos a IA (Claude Code) como ferramenta de apoio à programação: a partir das nossas decisões e indicações, ajudou a escrever código, testes e rascunhos de documentação, que depois revimos e corrigimos. Nenhuma regra nem decisão de âmbito veio da IA sem passar pelo grupo.

## O que foi feito, por ordem

1. **Preparação do repositório.** Estrutura de pastas, Docker Compose para desenvolvimento e para o servidor, e o quadro de tarefas. A IA ajudou a montar a configuração inicial.
2. **Base de dados.** O esquema segue o modelo em estrela da PL04, com as alterações mínimas que o grupo definiu, e os dados de teste vêm dos cenários do CVDA. A IA ajudou a escrever os scripts SQL e os testes da base de dados.
3. **Fluxo do colaborador.** Entrar com o email da empresa, pedir um programa e ver as suas chaves, com as regras de atribuição. A IA ajudou na implementação e nos testes das regras.
4. **Aprovação pela hierarquia.** O grupo decidiu manter a aprovação do responsável do CVDA dentro do fluxo principal, com técnicos e administradores como substitutos. A IA ajudou a implementar.
5. **Administração.** Consulta de utilizadores, software, chaves e registos de atividade, e a revogação de chaves. A IA ajudou a implementar.
6. **Testes.** Testes do backend, do frontend e de ponta a ponta, que seguem o guião de demonstração. A IA ajudou a escrevê-los. Os problemas encontrados e as correções estão em `docs/testes.md`.
7. **Aspeto dos ecrãs.** O grupo pediu uma interface simples e agradável. A IA ajudou no desenho e no CSS.
8. **Fluxo com o técnico.** O grupo redefiniu o fluxo: o responsável aprova, o técnico assume e entrega a chave, quem pede não vê as chaves livres e as chaves revogadas não voltam a ser entregues. A IA ajudou a adaptar o código e os testes.
9. **Melhorias da sessão de testes.** Ao experimentar a aplicação, o grupo encontrou vários problemas e pediu melhorias: a página a que se vai depois de entrar, a página «Sem permissão», o aviso das chaves nas entregas, o histórico na ficha do utilizador, a tabela dos registos, o ecrã de entrada e o título da aplicação. A IA ajudou a corrigir.
10. **Documentação e vídeos.** README, «Sobre o projeto», modelo de dados, testes e um vídeo de cada funcionalidade. A IA ajudou a escrever os rascunhos e a gravar os vídeos, que o grupo reviu e pediu para ajustar.

## Decisões principais

| Decisão | Quem decidiu | Apoio da IA |
|---|---|---|
| Modelo em estrela, com uma linha por alteração de um pedido | Grupo (PL04) | Apoio na revisão do modelo |
| Fluxo do enunciado DEVPROJ com a aprovação pela hierarquia do CVDA | Grupo | Comparação do CVDA com o enunciado |
| Stack: FastAPI, React com TypeScript, PostgreSQL e Docker Compose | Pedro | — |
| SQL explícito em vez de ORM, para o código ser fácil de explicar | Grupo | Sugestão |
| Fluxo com técnico (aprovar, assumir, entregar) e as regras das chaves | Grupo | — |
| Funcionalidades e correções da sessão de testes | Grupo | Implementação |

As decisões mais pequenas, com as alternativas e o porquê, estão em `docs/decisoes.md`.

## Por validar pelo grupo

- Rever as decisões acima e as de `docs/decisoes.md`, e marcar o que cada pessoa valida.
- Correr o guião de demonstração com cada perfil (sessão de aceitação).
- Rever os vídeos e o README.
