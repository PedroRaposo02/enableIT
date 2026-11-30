"""Testes da ligação à base de dados (camada de dados): as ligações são reutilizadas.

Abrir uma ligação nova ao PostgreSQL obriga-o a arrancar um processo. Num servidor com pouca
memória isso pode demorar segundos, por isso as ligações ficam abertas num pool (ver docs/testes.md).
"""

from app import bd


def pid_da_ligacao() -> int:
    """Número do processo do PostgreSQL que serve a ligação."""
    with bd.abrir_ligacao() as ligacao:
        return ligacao.execute("SELECT pg_backend_pid()").fetchone()[0]


def test_vinte_pedidos_seguidos_reutilizam_poucas_ligacoes(bd_teste):
    processos = {pid_da_ligacao() for _ in range(20)}
    assert len(processos) <= bd.MAXIMO_LIGACOES


def test_a_ligacao_devolvida_ao_pool_nao_fica_com_uma_transacao_aberta(bd_teste):
    with bd.abrir_ligacao() as ligacao:
        ligacao.execute("SELECT 1")
    with bd.abrir_ligacao() as ligacao:
        estado = ligacao.execute("SELECT state FROM pg_stat_activity WHERE pid = pg_backend_pid()").fetchone()[0]
    assert estado == "active"  # a correr esta query, e não «idle in transaction» de antes
