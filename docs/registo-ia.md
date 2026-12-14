# Registo do uso de IA

O enunciado deixa usar IA generativa, desde que o grupo compreenda, valide e saiba explicar tudo o que entrega, e que registe onde a usou nas decisões principais. Este ficheiro faz esse balanço.

## Como usámos a IA

O projeto parte do trabalho que o grupo fez em CVDA (PL01 a PL06): o problema, os requisitos, as regras de negócio, os casos de uso e o modelo de dados em estrela. As decisões de âmbito, a stack, as regras e as mudanças de rumo foram tomadas por elementos do grupo, que também testaram a aplicação e apontaram o que estava mal. A validação de cada decisão pelo grupo todo está indicada abaixo e em [`decisoes.md`](decisoes.md): as que ainda não foram confirmadas estão marcadas «Por validar».

Usámos 2 ferramentas de IA:
- **Claude Code**, como apoio à programação: a partir das nossas decisões e indicações, ajudou a escrever código, testes e rascunhos de documentação, que depois revimos e corrigimos.
- **ChatGPT**, na revisão dos documentos: ajudou a encontrar incongruências entre eles e a sugerir melhorias técnicas e documentais. O grupo reviu essa lista e decidiu o que corrigir.

## O que foi feito, por ordem

1. **Preparação do repositório.** Estrutura de pastas, Docker Compose para desenvolvimento e para o servidor, e o quadro de tarefas. A IA ajudou a montar a configuração inicial.
2. **Base de dados.** O esquema segue o modelo em estrela da PL04, com as alterações mínimas que o grupo definiu, e os dados de teste vêm dos cenários do CVDA. A IA ajudou a escrever os scripts SQL e os testes da base de dados.
3. **Fluxo do colaborador.** Entrar com o email da empresa, pedir um programa e ver as suas chaves, com as regras de atribuição. A IA ajudou na implementação e nos testes das regras.
4. **Aprovação pela hierarquia.** O grupo decidiu manter a aprovação do responsável do CVDA dentro do fluxo principal, com técnicos e administradores como substitutos. A IA ajudou a implementar.
5. **Administração.** Consulta de utilizadores, software, chaves e registos de atividade, e a revogação de chaves. A IA ajudou a implementar.
6. **Testes.** Testes do backend, do frontend e de ponta a ponta, que seguem o guião de demonstração. A IA ajudou a escrevê-los. Os problemas encontrados e as correções estão em [`testes.md`](testes.md).
7. **Aspeto dos ecrãs.** O grupo pediu uma interface simples e agradável. A IA ajudou no desenho e no CSS.
8. **Fluxo com o técnico.** O grupo redefiniu o fluxo: o responsável aprova, o técnico assume e entrega a chave, quem pede não vê as chaves livres e as chaves revogadas não voltam a ser entregues. A IA ajudou a adaptar o código e os testes.
9. **Melhorias da sessão de testes.** Ao experimentar a aplicação, o grupo encontrou vários problemas e pediu melhorias: a página a que se vai depois de entrar, a página «Sem permissão», o aviso das chaves nas entregas, o histórico na ficha do utilizador, a tabela dos registos, o ecrã de entrada e o título da aplicação. A IA ajudou a corrigir.
10. **Documentação e vídeos.** README, «Sobre o projeto», modelo de dados, testes, manual de utilização e um vídeo de cada funcionalidade. A IA ajudou a escrever os rascunhos e a gravar os vídeos, que o grupo reviu e pediu para ajustar.
11. **Revisão dos documentos.** O grupo reviu os documentos com a ajuda do ChatGPT e encontrou regras antigas, descrições desatualizadas e melhorias a fazer. O contexto passou a ter só a versão atual, as decisões ganharam o estado de cada uma, e a base de dados ganhou verificações novas. O Claude Code ajudou a aplicar as correções.

## Exemplos de como a IA foi usada

| Sugestão ou trabalho da IA | O que o grupo mudou | Validação |
|---|---|---|
| Seguir o enunciado e entregar a chave logo ao aprovar | O grupo manteve a hierarquia e trouxe de volta o técnico do CVDA: o responsável aprova e o técnico entrega | Testes automáticos e guião; por validar pelo resto do grupo |
| Mostrar a quem pede quantas chaves livres há | O grupo decidiu esconder essa informação: só técnicos e administradores a veem | Testes automáticos; por validar pelo resto do grupo |
| Subir o limite de tempo das ligações à base de dados para evitar falhas intermitentes | O grupo recusou esconder o problema e pediu a causa: era o servidor sem memória. A solução foi um pool de ligações | Testes repetidos sem falhas; por validar pelo resto do grupo |
| Ecrã de entrada com uma etiqueta decorativa do Power BI | O grupo pediu outro título, outro texto e algo ligado à aplicação: ficaram os 3 passos de um pedido | Sessão de testes do grupo; por validar pelo resto do grupo |
| Lista de incongruências e melhorias (ChatGPT) | O grupo escolheu o que corrigir e pediu as correções | Por validar pelo grupo |

## Decisões principais

| Decisão | Quem decidiu | Apoio da IA | Validação |
|---|---|---|---|
| Modelo em estrela, com uma linha por alteração de um pedido | Grupo (PL04) | Apoio na revisão do modelo | Aprovado pelo grupo na PL04 |
| Fluxo do enunciado DEVPROJ com a aprovação pela hierarquia do CVDA | Grupo | Comparação do CVDA com o enunciado | Por validar |
| Stack: FastAPI, React com TypeScript, PostgreSQL e Docker Compose | Pedro | — | Por validar |
| SQL explícito em vez de ORM, para o código ser fácil de explicar | Grupo | Sugestão | Por validar |
| Fluxo com técnico (aprovar, assumir, entregar) e as regras das chaves | Grupo | — | Por validar |
| Funcionalidades e correções da sessão de testes | Grupo | Implementação | Por validar |
| Correções da revisão dos documentos | Grupo | Identificação (ChatGPT) e aplicação (Claude Code) | Por validar |

As decisões mais pequenas, com as alternativas e o porquê, estão em [`decisoes.md`](decisoes.md).

## Por validar pelo grupo

- Rever as decisões acima e as de `decisoes.md`, e marcar o que cada pessoa valida.
- Correr o guião de demonstração com cada perfil (sessão de aceitação, em `testes.md`).
- Rever os vídeos, o README, o manual e a proposta de apresentação.
