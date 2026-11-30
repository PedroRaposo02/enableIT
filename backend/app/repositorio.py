"""Repositório (camada de dados): todas as queries SQL da aplicação estão aqui.

Regras deste ficheiro:
- As queries são sempre parametrizadas (%s); nunca se juntam valores ao texto do SQL.
- A fact_pedido só recebe INSERT (RNF03). O estado atual lê-se da vista v_pedido_atual.
- Cada função recebe a ligação aberta pelo `servicos.py`, para várias queries
  poderem fazer parte da mesma transação.
"""

import psycopg
from psycopg.rows import dict_row


def _uma(ligacao: psycopg.Connection, sql: str, parametros: tuple = ()) -> dict | None:
    """Corre uma query e devolve a primeira linha como dicionário, ou None se não houver."""
    return ligacao.cursor(row_factory=dict_row).execute(sql, parametros).fetchone()


def _todas(ligacao: psycopg.Connection, sql: str, parametros: tuple = ()) -> list[dict]:
    """Corre uma query e devolve todas as linhas como dicionários."""
    return ligacao.cursor(row_factory=dict_row).execute(sql, parametros).fetchall()


# --- Utilizadores ---


def obter_utilizador_por_email(ligacao, email: str) -> dict | None:
    """Utilizador com este email (para o login), incluindo o hash da palavra-passe."""
    return _uma(
        ligacao,
        "SELECT id_utilizador, nome, email, perfil, palavra_passe_hash FROM dim_utilizador WHERE email = %s",
        (email,),
    )


def trancar_utilizador(ligacao, id_utilizador: str) -> dict | None:
    """Lê o utilizador e tranca a linha até ao fim da transação.

    Assim, dois pedidos do mesmo colaborador em simultâneo correm um de cada vez,
    e o limite de chaves (RNG06) não pode ser ultrapassado.
    """
    return _uma(
        ligacao,
        "SELECT id_utilizador, id_responsavel FROM dim_utilizador WHERE id_utilizador = %s FOR UPDATE",
        (id_utilizador,),
    )


# --- Software e licenças ---


def obter_software(ligacao, id_software: str) -> dict | None:
    """Uma linha da dim_software, ou None se não existir."""
    return _uma(ligacao, "SELECT * FROM dim_software WHERE id_software = %s", (id_software,))


def listar_software_disponivel(ligacao) -> list[dict]:
    """Software com disponivel = true e o número de chaves livres de cada um (UC02, passo 2).

    Chave livre (glossário): licença Ativa, dentro da validade e sem pedido ativo a usá-la.
    """
    return _todas(
        ligacao,
        """
        SELECT s.id_software, s.nome, s.fabricante, s.versao, s.requer_licenca,
               (SELECT count(*) FROM dim_licenca l
                WHERE l.id_software = s.id_software
                  AND l.estado = 'Ativa'
                  AND l.data_fim_validade >= current_date
                  AND NOT EXISTS (SELECT 1 FROM v_pedido_atual p
                                  WHERE p.id_licenca = l.id_licenca AND p.estado = 'Concluído')) AS chaves_livres
        FROM dim_software s
        WHERE s.disponivel
        ORDER BY s.nome
        """,
    )


def trancar_licenca_livre(ligacao, id_software: str) -> list[dict]:
    """Procura a licença livre com o id mais baixo e tranca-a até ao fim da transação.

    `FOR UPDATE SKIP LOCKED` salta as licenças que outro pedido já trancou, por isso
    duas pessoas ao mesmo tempo nunca recebem a mesma chave.

    Returns:
        Lista com uma licença (id_licenca, codigo, estado, data_fim_validade), ou vazia.
    """
    return _todas(
        ligacao,
        """
        SELECT l.id_licenca, l.codigo, l.estado, l.data_fim_validade
        FROM dim_licenca l
        WHERE l.id_software = %s
          AND l.estado = 'Ativa'
          AND l.data_fim_validade >= current_date
          AND NOT EXISTS (SELECT 1 FROM v_pedido_atual p
                          WHERE p.id_licenca = l.id_licenca AND p.estado = 'Concluído')
        ORDER BY l.id_licenca
        LIMIT 1
        FOR UPDATE OF l SKIP LOCKED
        """,
        (id_software,),
    )


# --- Pedidos ---


def listar_software_com_chave_ativa(ligacao, id_colaborador: str) -> list[str]:
    """Ids do software de que o colaborador tem uma chave ativa (RNG04 e RNG06)."""
    linhas = _todas(
        ligacao,
        "SELECT id_software FROM v_pedido_atual "
        "WHERE id_colaborador = %s AND estado = 'Concluído' AND id_licenca IS NOT NULL",
        (id_colaborador,),
    )
    return [linha["id_software"] for linha in linhas]


def inserir_pedido_novo(ligacao, dados: dict) -> int:
    """Grava a primeira linha de um pedido novo na fact_pedido (só INSERT, RNF03).

    Args:
        dados: id_colaborador, id_responsavel, id_software, id_licenca, id_motivo_recusa,
            comentario e estado. O autor é o próprio colaborador e o tipo é «Ativação».

    Returns:
        O número do pedido, tirado da sequência seq_id_pedido.
    """
    linha = _uma(
        ligacao,
        """
        INSERT INTO fact_pedido
            (id_pedido, id_colaborador, id_responsavel, id_software, id_licenca,
             id_motivo_recusa, id_autor, tipo, comentario, estado)
        VALUES (nextval('seq_id_pedido'), %(id_colaborador)s, %(id_responsavel)s, %(id_software)s,
                %(id_licenca)s, %(id_motivo_recusa)s, %(id_colaborador)s, 'Ativação',
                %(comentario)s, %(estado)s)
        RETURNING id_pedido
        """,
        dados,
    )
    return linha["id_pedido"]


def listar_pedidos_do_colaborador(ligacao, id_colaborador: str) -> list[dict]:
    """Estado atual dos pedidos do colaborador, do mais recente para o mais antigo (UC03).

    O código só aparece enquanto a chave está ativa (a linha atual tem a licença).
    """
    return _todas(
        ligacao,
        """
        SELECT p.id_pedido, s.nome AS software, l.codigo, p.estado,
               (SELECT min(f.timestamp) FROM fact_pedido f WHERE f.id_pedido = p.id_pedido) AS data_pedido,
               (l.estado = 'Expirada' OR l.data_fim_validade < current_date) AS licenca_expirada
        FROM v_pedido_atual p
        JOIN dim_software s ON s.id_software = p.id_software
        LEFT JOIN dim_licenca l ON l.id_licenca = p.id_licenca
        WHERE p.id_colaborador = %s
        ORDER BY data_pedido DESC
        """,
        (id_colaborador,),
    )


def obter_dono_do_pedido(ligacao, id_pedido: int) -> str | None:
    """Id do colaborador dono do pedido, ou None se o pedido não existir."""
    linha = _uma(ligacao, "SELECT id_colaborador FROM v_pedido_atual WHERE id_pedido = %s", (id_pedido,))
    return linha["id_colaborador"] if linha else None


def listar_historico(ligacao, id_pedido: int) -> list[dict]:
    """Todas as linhas de um pedido, da mais antiga para a mais recente (UC03)."""
    return _todas(
        ligacao,
        """
        SELECT f.timestamp, f.estado, f.id_licenca, m.motivo, f.comentario, a.nome AS autor
        FROM fact_pedido f
        JOIN dim_utilizador a ON a.id_utilizador = f.id_autor
        LEFT JOIN dim_motivo_recusa m ON m.id_motivo_recusa = f.id_motivo_recusa
        WHERE f.id_pedido = %s
        ORDER BY f.timestamp, f.id_registo
        """,
        (id_pedido,),
    )
