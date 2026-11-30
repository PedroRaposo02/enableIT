"""Testes das regras de negócio (camada de lógica).

As regras são funções puras: não usam a base de dados, por isso estes testes não
precisam dela. Cada teste diz no nome a regra que verifica.
"""

from datetime import date

import pytest

from app.regras import (
    RegraVioladaErro,
    escolher_licenca_livre,
    pode_decidir_pedido,
    precisa_de_aprovacao,
    verificar_chave_revogavel,
    verificar_motivo_de_rejeicao,
    verificar_motivo_de_revogacao,
    verificar_nao_e_o_proprio_pedido,
    verificar_pedido_pendente,
    verificar_email_da_empresa,
    verificar_limite_pedidos_pendentes,
    verificar_sem_pedido_em_aberto_do_software,
    verificar_software_pedivel,
)

HOJE = date(2026, 11, 30)


# --- RNG07: só entra quem tem email da empresa ---


def test_rng07_aceita_email_da_empresa():
    verificar_email_da_empresa("ana.silva@empresa.pt", "empresa.pt")


def test_rng07_recusa_email_de_outro_dominio():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_email_da_empresa("ana@gmail.com", "empresa.pt")
    assert erro.value.codigo_regra == "RNG07"
    assert erro.value.mensagem == "Use o email da empresa (@empresa.pt)."


def test_rng07_recusa_dominio_que_so_termina_parecido():
    # «x@falsaempresa.pt» termina em «empresa.pt», mas não é do domínio da empresa.
    with pytest.raises(RegraVioladaErro):
        verificar_email_da_empresa("x@falsaempresa.pt", "empresa.pt")


# --- RNG09: só se pede software disponível e com licença ---


def test_rng09_aceita_software_disponivel_com_licenca():
    verificar_software_pedivel({"disponivel": True, "requer_licenca": True})


@pytest.mark.parametrize(
    "software",
    [
        {"disponivel": False, "requer_licenca": True},  # AutoCAD
        {"disponivel": True, "requer_licenca": False},  # Notepad++
    ],
)
def test_rng09_recusa_software_indisponivel_ou_sem_chave(software):
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_software_pedivel(software)
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG09", "M04")


# --- RNG04: um só pedido em aberto (pendente ou com chave ativa) por software ---


def test_rng04_aceita_quando_nao_tem_pedido_em_aberto_do_software():
    verificar_sem_pedido_em_aberto_do_software(["SW002", "SW003"], "SW004")


def test_rng04_recusa_quando_ja_tem_pedido_em_aberto_do_software():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_sem_pedido_em_aberto_do_software(["SW002", "SW003"], "SW003")
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG04", "M02")


# --- RNG06: limite de pedidos à espera de aprovação (as chaves ativas não têm limite) ---


def test_rng06_aceita_quando_tem_2_pedidos_a_espera():
    verificar_limite_pedidos_pendentes(2, 3)


def test_rng06_recusa_quando_atinge_o_limite_de_pedidos_a_espera():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_limite_pedidos_pendentes(3, 3)
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG06", "M01")
    assert "3 pedidos à espera" in erro.value.mensagem


# --- RNG05: só se entrega uma chave Ativa, dentro da validade e livre ---


def licenca(id_licenca, estado="Ativa", validade=date(2027, 12, 31)):
    """Cria uma licença de teste com os campos que a regra usa."""
    return {"id_licenca": id_licenca, "estado": estado, "data_fim_validade": validade}


def test_rng05_escolhe_a_licenca_livre_com_id_mais_baixo():
    escolhida = escolher_licenca_livre([licenca("L0033"), licenca("L0031")], HOJE)
    assert escolhida["id_licenca"] == "L0031"


def test_rng05_licenca_expirada_nunca_e_escolhida():
    escolhida = escolher_licenca_livre(
        [licenca("L0021"), licenca("L0020", estado="Expirada")], HOJE
    )
    assert escolhida["id_licenca"] == "L0021"


def test_rng05_licenca_fora_da_validade_nunca_e_escolhida():
    with pytest.raises(RegraVioladaErro):
        escolher_licenca_livre([licenca("L0001", validade=date(2026, 11, 29))], HOJE)


def test_rng05_aceita_licenca_que_expira_hoje():
    escolhida = escolher_licenca_livre([licenca("L0001", validade=HOJE)], HOJE)
    assert escolhida["id_licenca"] == "L0001"


def test_rng05_recusa_quando_nao_ha_licencas_livres():
    with pytest.raises(RegraVioladaErro) as erro:
        escolher_licenca_livre([], HOJE)
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG05", "M03")


# --- RNG01: quem precisa de aprovação ---


def test_rng01_pedido_de_quem_tem_responsavel_precisa_de_aprovacao():
    assert precisa_de_aprovacao({"id_responsavel": "U010"}, {"requer_aprovacao": True}) is True


def test_rng01_topo_da_hierarquia_recebe_logo():
    assert precisa_de_aprovacao({"id_responsavel": None}, {"requer_aprovacao": True}) is False


def test_rng01_software_sem_requer_aprovacao_e_entregue_logo():
    assert precisa_de_aprovacao({"id_responsavel": "U010"}, {"requer_aprovacao": False}) is False


# --- UC04: quem pode decidir um pedido ---

PEDIDO_DA_ANA = {"id_colaborador": "U001", "id_responsavel": "U010", "estado": "Pendente de aprovação"}


def utilizador(id_utilizador, perfil="Colaborador"):
    return {"id_utilizador": id_utilizador, "perfil": perfil}


def test_uc04_o_responsavel_do_pedido_pode_decidir():
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U010")) is True


def test_uc04_tecnico_e_administrador_podem_decidir_como_substitutos():
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U030", "Técnico")) is True
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U040", "Administrador")) is True


def test_uc04_outro_colaborador_nao_pode_decidir():
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U011")) is False


def test_rng02_ninguem_decide_o_proprio_pedido():
    pedido_do_tecnico = {"id_colaborador": "U030", "id_responsavel": "U020", "estado": "Pendente de aprovação"}
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_nao_e_o_proprio_pedido(pedido_do_tecnico, utilizador("U030", "Técnico"))
    assert erro.value.codigo_regra == "RNG02"


def test_rng01_pedido_que_ja_nao_esta_pendente_nao_se_decide_outra_vez():
    verificar_pedido_pendente(PEDIDO_DA_ANA)
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_pedido_pendente({**PEDIDO_DA_ANA, "estado": "Concluído"})
    assert erro.value.codigo_regra == "RNG01"


# --- RNG03: a rejeição tem motivo de rejeição ---


@pytest.mark.parametrize("categoria", ["Sem justificação", "Alternativa existente", "Custo/licenças", "Segurança"])
def test_rng03_aceita_motivos_de_rejeicao(categoria):
    verificar_motivo_de_rejeicao({"categoria": categoria})


@pytest.mark.parametrize("motivo", [None, {"categoria": "Regra automática"}, {"categoria": "Revogação"}])
def test_rng03_recusa_motivo_inexistente_automatico_ou_de_revogacao(motivo):
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_motivo_de_rejeicao(motivo)
    assert erro.value.codigo_regra == "RNG03"


# --- RNG08: revogar uma chave ---


def test_rng08_so_se_revoga_uma_chave_ativa():
    verificar_chave_revogavel({"estado": "Concluído", "id_licenca": "L0020"})
    for pedido in [
        {"estado": "Revogado", "id_licenca": None},
        {"estado": "Pendente de aprovação", "id_licenca": None},
        {"estado": "Rejeitado", "id_licenca": None},
    ]:
        with pytest.raises(RegraVioladaErro) as erro:
            verificar_chave_revogavel(pedido)
        assert erro.value.codigo_regra == "RNG08"


def test_rng08_motivo_tem_de_ser_da_categoria_revogacao():
    verificar_motivo_de_revogacao({"categoria": "Revogação"})
    for motivo in [None, {"categoria": "Sem justificação"}, {"categoria": "Regra automática"}]:
        with pytest.raises(RegraVioladaErro) as erro:
            verificar_motivo_de_revogacao(motivo)
        assert erro.value.codigo_regra == "RNG08"
