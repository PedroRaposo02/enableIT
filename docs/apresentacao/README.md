# Apresentação final

Estrutura da apresentação (10 a 15 minutos), guião da demonstração e quem diz o quê. **É uma proposta, por validar pelo grupo**: a divisão segue os responsáveis de cada parte no [backlog](../backlog.md), e cada pessoa ajusta a sua parte.

## Estrutura (cerca de 13 minutos)

| # | Parte | Tempo | Quem | O que mostrar |
|---|---|---|---|---|
| 1 | O problema e de onde vimos | 1 min | João Costa | Pedidos de software por email, telefone e Teams, sem registo nem estado (CVDA, PL01). O enunciado do Key Controller |
| 2 | O fluxo e as regras | 2 min | Pedro Raposo | Pedido → aprovação → execução pelo técnico → conclusão. As regras principais: hierarquia, nada repetido, 3 pedidos em curso, chaves só na entrega, revogação para sempre |
| 3 | Demonstração | 5 min | Inês Silva e Inês Rodrigues | O guião abaixo, ao vivo. Se falhar, os [vídeos](../videos/README.md) |
| 4 | Modelo de dados e arquitetura | 1,5 min | Pedro Raposo | O modelo em estrela (uma linha por alteração) e porque o mantivemos; as 3 camadas; a base de dados a proteger o histórico |
| 5 | Testes | 1,5 min | Inês Silva | Os 4 níveis de testes, o E2E que segue o guião, a rastreabilidade e 2 ou 3 problemas encontrados e corrigidos ([testes.md](../testes.md)) |
| 6 | Decisões, uso de IA e trabalho em equipa | 1 min | Inês Rodrigues | As decisões que mudaram o projeto ([decisoes.md](../decisoes.md)), onde usámos IA ([registo-ia.md](../registo-ia.md)), o backlog e o quadro |
| 7 | Dificuldades e melhorias | 1 min | João Costa | Dificuldades técnicas e soluções (abaixo) e o que ficaria para uma próxima versão |

## Guião da demonstração

Antes de começar: `docker compose -f compose.yaml -f compose.dev.yaml down -v` e `up --build`, para os dados de teste estarem como no início. Todas as contas usam a palavra-passe `Demo1234!`.

| Passo | Quem entra | O que fazer | O que mostra |
|---|---|---|---|
| 1 | Ana (`ana.silva@empresa.pt`) | Entrar | A página inicial e as 2 chaves ativas |
| 2 | Ana | Pedir o Visual Studio | O pedido fica à espera do Rui (RNG01) |
| 3 | Ana | Voltar a «Pedir chave» | O que já tem ou já pediu está bloqueado (RNG04) |
| 4 | — | Tentar entrar com `ana@gmail.com` | Só o email da empresa (RNG07) |
| 5 | Rui (`rui.costa@empresa.pt`) | Aprovar o pedido da Ana | O responsável aprova e não vê chaves |
| 6 | Pedro (`pedro.santos@empresa.pt`) | Em «Entregas», assumir e entregar | As chaves livres, o técnico entrega; a Ana vê o código. A Ana não consegue abrir as «Entregas» (RNF02) |
| 7 | Marta (`marta.pinto@empresa.pt`) | Ver os registos e revogar o Acrobat na ficha da Ana | O histórico completo; a chave fica «Revogada» (RNG08) |
| 8 | Carla, Sara e Pedro | A Carla pede o SAP GUI, a Sara aprova, o Pedro assume | Sem chaves: o aviso e o botão desativado; o Pedro rejeita (RNG05) |
| 9 | Carla (`carla.mendes@empresa.pt`) | Fazer 4 pedidos | O 4.º é recusado: 3 pedidos em curso (RNG06) |
| 10 | Helena (`helena.reis@empresa.pt`) | Pedir o Power BI | No topo da hierarquia, segue logo para o Suporte IT |

## Dificuldades e soluções (para a parte 7)

- **Dois pedidos ao mesmo tempo:** a primeira solução podia entregar a mesma chave a duas pessoas, e outra causou um *deadlock*. Resolvido trancando o colaborador e o software por uma ordem fixa.
- **Falhas intermitentes nos testes:** a causa era o servidor sem memória, a abrir cada ligação à base de dados devagar. Em vez de subir os limites de tempo, passámos a usar um pool de ligações.
- **O fluxo mudou a meio:** começámos com a entrega automática e voltámos ao técnico do CVDA. Os testes automáticos permitiram mudar as regras sem partir o resto.
- **Documentos incoerentes:** com as regras a mudar, os documentos ficaram com versões antigas. Revimo-los todos e o contexto passou a ter só a versão atual.

## Melhorias para uma próxima versão

- Gestão completa de utilizadores, software e chaves.
- Comentários nos pedidos e notificações dentro da aplicação.
- Avisar o administrador das chaves a expirar e dos pedidos parados por falta de chaves.
- Pôr a aplicação no servidor, com utilizadores reais em vez das contas de teste.
