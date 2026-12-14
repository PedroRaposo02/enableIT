# Modelo de dados do enableIT

Modelo em estrela que desenhámos na PL04 (CVDA), com poucos acrescentos para o enableIT. O SQL que cria a base de dados está em `db/01_schema.sql`, com um comentário em cada tabela e coluna.

## Ideia principal

- **`fact_pedido`: 1 linha = 1 alteração de um pedido.** Sempre que um pedido é criado ou muda, entra uma linha nova. O `id_pedido` repete-se em todas as linhas do mesmo pedido. Nunca se faz `UPDATE`, `DELETE` nem `TRUNCATE` nesta tabela (RNF03).
- **Estado atual** de um pedido = a sua linha mais recente (maior `timestamp`; em empate, maior `id_registo`). É o que mostra a vista `v_pedido_atual`.
- **Licença em uso** = a linha mais recente de algum pedido tem essa licença e o estado `Concluído`. Não se guarda: calcula-se. Uma licença revogada fica com o estado `Revogada` na `dim_licenca` (é uma dimensão, por isso aqui pode atualizar-se) e nunca volta a ser entregue.
- **O fluxo de um pedido**: `Pendente de aprovação` → `Aprovado` → `Em execução` → `Concluído` (ou `Rejeitado` em qualquer passo, e `Revogado` depois de concluído). Cada passo é uma linha nova.
- A `dim_utilizador` liga-se à tabela de factos quatro vezes: colaborador, responsável, técnico e autor.

## Diagrama

Os campos marcados com ★ são acrescentos do enableIT (explicados no fim desta página).

```mermaid
erDiagram
    dim_utilizador {
        varchar id_utilizador PK "ex.: U001"
        varchar nome
        varchar email UK "email da empresa, em minúsculas"
        varchar departamento
        varchar perfil "Colaborador, Responsável, Técnico ou Administrador"
        varchar id_responsavel FK "responsável atual; vazio no topo"
        varchar palavra_passe_hash "★ hash bcrypt"
    }

    dim_software {
        varchar id_software PK "ex.: SW003"
        varchar nome
        text descricao
        varchar fabricante
        varchar versao
        boolean requer_licenca
        boolean disponivel
        boolean requer_aprovacao "★ previsto, não é usado"
    }

    dim_licenca {
        varchar id_licenca PK "ex.: L0042; as novas vêm da seq_id_licenca"
        varchar id_software FK
        varchar codigo UK "a chave"
        varchar estado "Ativa, Expirada ou Revogada"
        date data_fim_validade
    }

    dim_data {
        date data PK
        varchar dia_semana "ex.: quinta-feira"
        smallint mes
        varchar trimestre "T1 a T4"
        smallint ano
    }

    dim_motivo_recusa {
        varchar id_motivo_recusa PK "ex.: M03"
        varchar motivo
        varchar categoria "ex.: Regra automática, Revogação"
    }

    fact_pedido {
        bigserial id_registo PK
        integer id_pedido "repete-se em todas as linhas do pedido"
        timestamptz timestamp
        date data FK "★ o dia do timestamp (hora de Lisboa)"
        varchar id_colaborador FK "dono do pedido"
        varchar id_responsavel FK
        varchar id_tecnico FK "técnico que assumiu e entregou"
        varchar id_software FK
        varchar id_licenca FK "chave entregue (fica na linha da revogação)"
        varchar id_motivo_recusa FK
        varchar id_autor FK "★ quem fez esta alteração"
        varchar tipo "Instalação ou Ativação"
        text comentario
        varchar urgencia
        varchar prioridade
        varchar estado "★ inclui Revogado"
    }

    dim_utilizador |o--o{ dim_utilizador : "é responsável de"
    dim_software ||--o{ dim_licenca : "tem"
    dim_utilizador ||--o{ fact_pedido : "colaborador"
    dim_utilizador |o--o{ fact_pedido : "responsável"
    dim_utilizador |o--o{ fact_pedido : "técnico"
    dim_utilizador ||--o{ fact_pedido : "autor"
    dim_software ||--o{ fact_pedido : "pedido para"
    dim_licenca |o--o{ fact_pedido : "entregue em"
    dim_motivo_recusa |o--o{ fact_pedido : "motivo de"
    dim_data ||--o{ fact_pedido : "dia"
```

## Restrições e vista

- `UNIQUE (id_pedido, timestamp)` na `fact_pedido`, como diz a PL04.
- Índices em `(id_pedido, timestamp DESC)`, `id_colaborador` e `id_licenca`.
- Sequência `seq_id_pedido` para os pedidos novos, a começar em 1100.
- Sequência `seq_id_licenca` para as chaves criadas na administração: o `id_licenca` por omissão é `L` seguido do número com 4 algarismos, a começar em L0100. As chaves dos dados de teste têm o id escrito à mão.
- `CHECK` nos valores permitidos (perfil, estado da licença, tipo, urgência, prioridade, estado do pedido), no email em minúsculas e no responsável (ninguém é o seu próprio responsável).
- `data` é sempre o dia do `timestamp` na hora de Lisboa: por omissão as duas vêm do mesmo `now()`, e um `CHECK` recusa qualquer linha em que não batam certo.
- **RNF03 na própria base de dados:** o trigger `trg_fact_pedido_so_insert` dá erro em qualquer `UPDATE` ou `DELETE` na `fact_pedido`, e o `trg_fact_pedido_sem_truncate` em qualquer `TRUNCATE`.
- Vista **`v_pedido_atual`**: a linha mais recente de cada pedido (`SELECT DISTINCT ON (id_pedido) ... ORDER BY id_pedido, timestamp DESC, id_registo DESC`). As regras e os ecrãs leem desta vista.

## Estados de uma chave

| Estado | Guardado ou calculado | Significa |
|---|---|---|
| Ativa | Guardado (`dim_licenca.estado`) | A licença é válida e pode ser usada |
| Expirada | Guardado, ou calculado pela data de validade | Já passou a validade: nunca é entregue |
| Revogada | Guardado | Foi revogada por um administrador: nunca volta a ser entregue |
| Em uso | Calculado | Está num pedido cujo estado atual é «Concluído» |
| Livre | Calculado | Ativa, dentro da validade e sem pedido «Concluído» |

## Rótulos nos ecrãs

| Estado na `fact_pedido` | Rótulo |
|---|---|
| `Pendente de aprovação` | À espera de aprovação |
| `Aprovado` | Aprovado (à espera do Suporte IT) |
| `Em execução` | Em execução |
| `Concluído` com licença | Ativa |
| `Concluído` sem licença (instalação) | Instalado |
| `Revogado` | Revogada |
| `Rejeitado` | Recusado |

## O que mudou em relação à PL04

| Mudança | Porquê |
|---|---|
| `fact_pedido.id_autor` | O RNF03 pede «quem alterou». A PL04 só guardava colaborador, responsável e técnico, e o administrador que revoga uma chave não cabia em nenhum. |
| Estado `Revogado` | O enunciado pede a revogação de chaves. |
| Coluna `fact_pedido.data` | Na PL04 o `timestamp` ligava à `dim_data` «pela parte da data». Numa base de dados real, a chave estrangeira precisa de uma coluna do tipo `DATE`. |
| `dim_utilizador.palavra_passe_hash` | Para o login. Guarda-se só o hash bcrypt, nunca a palavra-passe. |
| `dim_software.requer_aprovacao` | Previsto para dizer que programas precisam da aprovação do responsável. Não é usado: o grupo decidiu que todos os pedidos seguem a hierarquia. Fica no modelo para uma evolução futura. |
| Recusas gravadas na `fact_pedido` | Na PL03 um pedido inválido não ficava registado. Agora fica, com o motivo, para o administrador ver as tentativas recusadas. |
| Motivos da categoria «Revogação» | A revogação reaproveita a `dim_motivo_recusa` em vez de criar uma tabela nova. |
| Perfil `Responsável` e estado de chave `Revogada` | Para o menu «Aprovações» e para a chave revogada nunca voltar a ser entregue. |
| Sequência `seq_id_licenca` | Para o número das chaves criadas na administração ser dado pela base de dados, sem repetições. |

## Porquê um modelo em estrela

É um modelo mais habitual em análise de dados do que numa aplicação. Mantivemo-lo porque é o que o grupo aprovou na PL04 (o trabalho continua o do CVDA), porque guardar uma linha por alteração dá o histórico completo de cada pedido sem esforço (RNF03), e porque as dimensões são tabelas pequenas e fáceis de explicar. O estado atual de cada pedido lê-se da vista `v_pedido_atual`.
