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
    """Utilizador com este email (para o login), incluindo o hash da palavra-passe.

    `e_responsavel` diz se tem alguém a seu cargo (para mostrar o menu «Aprovações»).
    """
    return _uma(
        ligacao,
        """
        SELECT u.id_utilizador, u.nome, u.email, u.perfil, u.palavra_passe_hash,
               EXISTS (SELECT 1 FROM dim_utilizador e WHERE e.id_responsavel = u.id_utilizador) AS e_responsavel
        FROM dim_utilizador u
        WHERE u.email = %s
        """,
        (email,),
    )


def trancar_utilizador(ligacao, id_utilizador: str) -> dict | None:
    """Lê o utilizador e tranca a linha até ao fim da transação.

    Assim, os pedidos e as aprovações do mesmo colaborador correm um de cada vez:
    o limite de chaves (RNG06) não é ultrapassado e um pedido não é decidido duas vezes.
    Também devolve o nome do responsável (o aprovador).

    Usa FOR NO KEY UPDATE (e não FOR UPDATE) porque gravar na fact_pedido faz o PostgreSQL
    confirmar as chaves estrangeiras com um trancamento leve nas linhas referidas; o FOR UPDATE
    bloqueava esse trancamento e podia causar um deadlock entre pedidos de pessoas diferentes.
    """
    return _uma(
        ligacao,
        """
        SELECT u.id_utilizador, u.id_responsavel, r.nome AS nome_responsavel
        FROM dim_utilizador u
        LEFT JOIN dim_utilizador r ON r.id_utilizador = u.id_responsavel
        WHERE u.id_utilizador = %s
        FOR NO KEY UPDATE OF u
        """,
        (id_utilizador,),
    )


# --- Software e licenças ---


def trancar_software(ligacao, id_software: str) -> dict | None:
    """Lê uma linha da dim_software e tranca-a até ao fim da transação (None se não existir).

    Assim, os pedidos e as aprovações do mesmo software escolhem a chave um de cada vez,
    e cada um já vê a chave que o anterior entregou: duas pessoas nunca recebem a mesma.
    """
    # FOR NO KEY UPDATE pela mesma razão do trancar_utilizador (não bloqueia as chaves estrangeiras).
    return _uma(ligacao, "SELECT * FROM dim_software WHERE id_software = %s FOR NO KEY UPDATE", (id_software,))


def listar_software_disponivel(ligacao, id_colaborador: str) -> list[dict]:
    """Software com disponivel = true, para o ecrã «Pedir chave» (UC02, passo 2).

    `em_aberto` diz se o colaborador já tem a chave («tem») ou já a pediu («pedido»),
    para o ecrã não o deixar pedir outra vez (RNG04). Não diz quantas chaves livres há:
    essa informação é só para administradores. Se não houver nenhuma, o pedido é recusado (RNG05).
    """
    return _todas(
        ligacao,
        """
        SELECT s.id_software, s.nome, s.fabricante, s.versao, s.requer_licenca,
               (SELECT CASE WHEN p.estado = 'Pendente de aprovação' THEN 'pedido' ELSE 'tem' END
                FROM v_pedido_atual p
                WHERE p.id_colaborador = %s AND p.id_software = s.id_software
                  AND (p.estado = 'Pendente de aprovação' OR (p.estado = 'Concluído' AND p.id_licenca IS NOT NULL))
                LIMIT 1) AS em_aberto
        FROM dim_software s
        WHERE s.disponivel
        ORDER BY s.nome
        """,
        (id_colaborador,),
    )


def listar_licencas_livres(ligacao, id_software: str) -> list[dict]:
    """Licenças livres do software (RNG05): Ativa, dentro da validade e sem pedido ativo.

    Chama-se depois de `trancar_software`, para duas pessoas nunca receberem a mesma chave.

    Returns:
        Lista de licenças (id_licenca, codigo, estado, data_fim_validade), por id_licenca.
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
        """,
        (id_software,),
    )


# --- Pedidos ---


def listar_pedidos_em_aberto(ligacao, id_colaborador: str, id_pedido_a_ignorar: int | None = None) -> list[dict]:
    """Pedidos em aberto do colaborador: à espera de aprovação ou com a chave ativa (RNG04 e RNG06).

    Args:
        id_pedido_a_ignorar: ao aprovar, o próprio pedido não conta (senão chocava consigo mesmo).

    Returns:
        Uma linha por pedido, com id_software e estado.
    """
    return _todas(
        ligacao,
        """
        SELECT id_software, estado FROM v_pedido_atual
        WHERE id_colaborador = %s
          AND (estado = 'Pendente de aprovação' OR (estado = 'Concluído' AND id_licenca IS NOT NULL))
          AND id_pedido IS DISTINCT FROM %s
        """,
        (id_colaborador, id_pedido_a_ignorar),
    )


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


def inserir_decisao(ligacao, pedido: dict, dados: dict) -> None:
    """Grava uma linha nova de um pedido que já existe (aprovação ou rejeição; só INSERT, RNF03).

    Args:
        pedido: estado atual do pedido (da v_pedido_atual); daqui vêm o número, o colaborador,
            o responsável, o software e o tipo.
        dados: id_licenca, id_motivo_recusa, id_autor, comentario e estado da linha nova.
    """
    ligacao.execute(
        """
        INSERT INTO fact_pedido
            (id_pedido, id_colaborador, id_responsavel, id_software, id_licenca,
             id_motivo_recusa, id_autor, tipo, comentario, estado)
        VALUES (%(id_pedido)s, %(id_colaborador)s, %(id_responsavel)s, %(id_software)s, %(id_licenca)s,
                %(id_motivo_recusa)s, %(id_autor)s, %(tipo)s, %(comentario)s, %(estado)s)
        """,
        {**pedido, **dados},
    )


def obter_pedido_atual(ligacao, id_pedido: int) -> dict | None:
    """Estado atual de um pedido (a sua linha mais recente), ou None se não existir."""
    return _uma(
        ligacao,
        "SELECT id_pedido, id_colaborador, id_responsavel, id_software, id_licenca, tipo, estado "
        "FROM v_pedido_atual WHERE id_pedido = %s",
        (id_pedido,),
    )


def listar_pendentes(ligacao, id_utilizador: str, so_os_meus: bool) -> list[dict]:
    """Pedidos à espera de aprovação, dos mais antigos para os mais recentes (UC04).

    Args:
        id_utilizador: quem está a ver; os pedidos dele nunca aparecem (RNG02).
        so_os_meus: True para ver só os pedidos em que é o responsável;
            False (técnicos e administradores) para ver todos.
    """
    return _todas(
        ligacao,
        """
        SELECT p.id_pedido, p.timestamp AS data_pedido, c.nome AS colaborador, s.nome AS software,
               p.comentario AS justificacao, r.nome AS aprovador
        FROM v_pedido_atual p
        JOIN dim_utilizador c ON c.id_utilizador = p.id_colaborador
        JOIN dim_software s ON s.id_software = p.id_software
        LEFT JOIN dim_utilizador r ON r.id_utilizador = p.id_responsavel
        WHERE p.estado = 'Pendente de aprovação'
          AND p.id_colaborador <> %(eu)s
          AND (NOT %(so_os_meus)s OR p.id_responsavel = %(eu)s)
        ORDER BY p.timestamp
        """,
        {"eu": id_utilizador, "so_os_meus": so_os_meus},
    )


def obter_motivo(ligacao, id_motivo_recusa: str) -> dict | None:
    """Uma linha da dim_motivo_recusa, ou None se não existir."""
    return _uma(ligacao, "SELECT * FROM dim_motivo_recusa WHERE id_motivo_recusa = %s", (id_motivo_recusa,))


def listar_motivos_por_categoria(ligacao, categorias: list[str]) -> list[dict]:
    """Motivos das categorias pedidas (ex.: as de rejeição, RNG03)."""
    return _todas(
        ligacao,
        "SELECT id_motivo_recusa, motivo, categoria FROM dim_motivo_recusa "
        "WHERE categoria = ANY(%s) ORDER BY id_motivo_recusa",
        (categorias,),
    )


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


# --- Administração (UC08, UC09, UC10) ---


def listar_utilizadores(ligacao) -> list[dict]:
    """UC09: todos os utilizadores, com o nome do responsável e o n.º de chaves ativas."""
    return _todas(
        ligacao,
        """
        SELECT u.id_utilizador, u.nome, u.email, u.departamento, u.perfil, r.nome AS responsavel,
               (SELECT count(*) FROM v_pedido_atual p
                WHERE p.id_colaborador = u.id_utilizador
                  AND p.estado = 'Concluído' AND p.id_licenca IS NOT NULL) AS chaves_ativas
        FROM dim_utilizador u
        LEFT JOIN dim_utilizador r ON r.id_utilizador = u.id_responsavel
        ORDER BY u.nome
        """,
    )


def listar_licencas(ligacao) -> list[dict]:
    """UC10: todas as chaves, com o software e quem a está a usar (ou None se estiver livre).

    `id_pedido` é o pedido que tem a chave; é o que se revoga (UC11).
    """
    return _todas(
        ligacao,
        """
        SELECT l.id_licenca, s.nome AS software, l.codigo, l.estado, l.data_fim_validade,
               c.nome AS em_uso_por, c.id_utilizador, p.id_pedido
        FROM dim_licenca l
        JOIN dim_software s ON s.id_software = l.id_software
        LEFT JOIN v_pedido_atual p ON p.id_licenca = l.id_licenca AND p.estado = 'Concluído'
        LEFT JOIN dim_utilizador c ON c.id_utilizador = p.id_colaborador
        ORDER BY l.id_licenca
        """,
    )


def listar_software_com_totais(ligacao) -> list[dict]:
    """UC10: todo o software, com o total de chaves, as livres, as em uso e as expiradas.

    Expirada = estado «Expirada» ou fora da validade. Livre = não expirada e sem ninguém a usá-la.
    """
    return _todas(
        ligacao,
        """
        SELECT s.id_software, s.nome, s.fabricante, s.versao, s.requer_licenca, s.disponivel,
               count(l.id_licenca) AS total,
               count(l.id_licenca) FILTER (WHERE NOT expirada AND em_uso IS NULL) AS livres,
               count(l.id_licenca) FILTER (WHERE em_uso IS NOT NULL) AS em_uso,
               count(l.id_licenca) FILTER (WHERE expirada) AS expiradas
        FROM dim_software s
        LEFT JOIN (
            SELECT l.id_licenca, l.id_software,
                   (l.estado = 'Expirada' OR l.data_fim_validade < current_date) AS expirada,
                   p.id_pedido AS em_uso
            FROM dim_licenca l
            LEFT JOIN v_pedido_atual p ON p.id_licenca = l.id_licenca AND p.estado = 'Concluído'
        ) l ON l.id_software = s.id_software
        GROUP BY s.id_software
        ORDER BY s.nome
        """,
    )


REGISTOS_POR_PAGINA = 50


def listar_registos(ligacao, filtros: dict, pagina: int) -> list[dict]:
    """UC08: linhas da fact_pedido, das mais recentes para as mais antigas, 50 por página.

    Args:
        filtros: id_utilizador (o colaborador), id_software, estado, desde e ate (datas).
            Um filtro a None não filtra nada.
        pagina: número da página, a começar em 1.

    Returns:
        As linhas da página. Cada uma traz também `total`: quantas linhas há com estes filtros.
    """
    return _todas(
        ligacao,
        """
        SELECT f.timestamp, f.id_pedido, c.nome AS colaborador, s.nome AS software, f.id_licenca,
               f.estado, m.motivo, f.comentario, a.nome AS autor,
               count(*) OVER () AS total
        FROM fact_pedido f
        JOIN dim_utilizador c ON c.id_utilizador = f.id_colaborador
        JOIN dim_utilizador a ON a.id_utilizador = f.id_autor
        JOIN dim_software s ON s.id_software = f.id_software
        LEFT JOIN dim_motivo_recusa m ON m.id_motivo_recusa = f.id_motivo_recusa
        WHERE (%(id_utilizador)s::varchar IS NULL OR f.id_colaborador = %(id_utilizador)s)
          AND (%(id_software)s::varchar IS NULL OR f.id_software = %(id_software)s)
          AND (%(estado)s::varchar IS NULL OR f.estado = %(estado)s)
          AND (%(desde)s::date IS NULL OR f.data >= %(desde)s)
          AND (%(ate)s::date IS NULL OR f.data <= %(ate)s)
        ORDER BY f.timestamp DESC, f.id_registo DESC
        LIMIT %(limite)s OFFSET %(inicio)s
        """,
        {**filtros, "limite": REGISTOS_POR_PAGINA, "inicio": (pagina - 1) * REGISTOS_POR_PAGINA},
    )
