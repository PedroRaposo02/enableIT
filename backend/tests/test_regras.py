"""Testes das regras de negócio (camada de lógica).

As regras são funções puras: não usam a base de dados, por isso estes testes não
precisam dela. Cada teste diz no nome a regra que verifica.
"""

from datetime import date

import pytest

from app.regras import (
    RegraVioladaErro,
    escolher_licenca_livre,
    estado_inicial,
    pode_decidir_pedido,
    pode_entregar,
    tipo_do_pedido,
    verificar_chave_revogavel,
    verificar_email_da_empresa,
    verificar_estado,
    verificar_limite_pedidos_em_curso,
    verificar_motivo_de_rejeicao,
    verificar_motivo_de_revogacao,
    verificar_nova_licenca,
    verificar_nao_e_o_proprio_pedido,
    verificar_quem_executa,
    verificar_sem_pedido_em_aberto_do_software,
    verificar_software_pedivel,
)

HOJE = date(2026, 11, 30)


def utilizador(id_utilizador, perfil="Colaborador"):
    return {"id_utilizador": id_utilizador, "perfil": perfil}


# --- RNG07: só entra quem tem email da empresa ---


def test_rng07_aceita_email_da_empresa():
    verificar_email_da_empresa("ana.silva@empresa.pt", "empresa.pt")


def test_rng07_recusa_email_de_outro_dominio():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_email_da_empresa("ana@gmail.com", "empresa.pt")
    assert erro.value.codigo_regra == "RNG07"
    assert erro.value.mensagem == "Use o email da empresa (@empresa.pt)."


def test_rng07_recusa_dominio_que_so_termina_parecido():
    with pytest.raises(RegraVioladaErro):
        verificar_email_da_empresa("x@falsaempresa.pt", "empresa.pt")


# --- RNG09: só se pede software disponível; sem licença é uma instalação ---


def test_rng09_aceita_software_disponivel_com_ou_sem_licenca():
    verificar_software_pedivel({"disponivel": True, "requer_licenca": True})
    verificar_software_pedivel({"disponivel": True, "requer_licenca": False})


def test_rng09_recusa_software_indisponivel():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_software_pedivel({"disponivel": False, "requer_licenca": True})
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG09", "M04")


def test_software_sem_licenca_e_uma_instalacao():
    assert tipo_do_pedido({"requer_licenca": True}) == "Ativação"
    assert tipo_do_pedido({"requer_licenca": False}) == "Instalação"


# --- RNG04: um só pedido em aberto por software ---


def test_rng04_aceita_quando_nao_tem_pedido_em_aberto_do_software():
    verificar_sem_pedido_em_aberto_do_software(["SW002", "SW003"], "SW004")


def test_rng04_recusa_quando_ja_tem_pedido_em_aberto_do_software():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_sem_pedido_em_aberto_do_software(["SW002", "SW003"], "SW003")
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG04", "M02")


# --- RNG06: limite de pedidos em curso ---


def test_rng06_aceita_quando_tem_2_pedidos_em_curso():
    verificar_limite_pedidos_em_curso(2, 3)


def test_rng06_recusa_quando_atinge_o_limite_de_pedidos_em_curso():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_limite_pedidos_em_curso(3, 3)
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG06", "M01")
    assert "3 pedidos em curso" in erro.value.mensagem


# --- RNG01: em que estado nasce o pedido ---


def test_rng01_pedido_de_quem_tem_responsavel_fica_pendente():
    assert estado_inicial({"perfil": "Colaborador", "id_responsavel": "U010"}) == "Pendente de aprovação"


def test_rng01_sem_responsavel_vai_logo_para_os_tecnicos():
    assert estado_inicial({"perfil": "Responsável", "id_responsavel": None}) == "Aprovado"


def test_rng01_pedido_de_um_tecnico_e_aprovado_automaticamente():
    assert estado_inicial({"perfil": "Técnico", "id_responsavel": "U020"}) == "Aprovado"


# --- UC04: quem decide e em que estado ---

PEDIDO_DA_ANA = {"id_colaborador": "U001", "id_responsavel": "U010", "id_tecnico": None, "estado": "Pendente de aprovação"}


def test_uc04_o_responsavel_do_pedido_pode_decidir():
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U010", "Responsável")) is True


def test_uc04_tecnico_e_administrador_podem_decidir_como_substitutos():
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U030", "Técnico")) is True
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U040", "Administrador")) is True


def test_uc04_outro_responsavel_ou_colaborador_nao_decide():
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U011", "Responsável")) is False
    assert pode_decidir_pedido(PEDIDO_DA_ANA, utilizador("U002")) is False


def test_rng02_ninguem_trata_o_proprio_pedido():
    pedido_do_tecnico = {**PEDIDO_DA_ANA, "id_colaborador": "U030"}
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_nao_e_o_proprio_pedido(pedido_do_tecnico, utilizador("U030", "Técnico"))
    assert erro.value.codigo_regra == "RNG02"


def test_rng01_cada_passo_so_no_estado_certo():
    verificar_estado(PEDIDO_DA_ANA, "Pendente de aprovação", "Já não está pendente.")
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_estado({**PEDIDO_DA_ANA, "estado": "Aprovado"}, "Pendente de aprovação", "Já não está pendente.")
    assert (erro.value.codigo_regra, erro.value.mensagem) == ("RNG01", "Já não está pendente.")


@pytest.mark.parametrize("categoria", ["Sem justificação", "Alternativa existente", "Custo/licenças", "Segurança"])
def test_rng03_aceita_motivos_de_rejeicao(categoria):
    verificar_motivo_de_rejeicao({"categoria": categoria})


@pytest.mark.parametrize("motivo", [None, {"categoria": "Regra automática"}, {"categoria": "Revogação"}])
def test_rng03_recusa_motivo_inexistente_automatico_ou_de_revogacao(motivo):
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_motivo_de_rejeicao(motivo)
    assert erro.value.codigo_regra == "RNG03"


# --- Entrega pelo técnico ---


def test_so_tecnicos_e_administradores_entregam():
    assert pode_entregar(utilizador("U030", "Técnico")) is True
    assert pode_entregar(utilizador("U040", "Administrador")) is True
    assert pode_entregar(utilizador("U010", "Responsável")) is False


def test_so_quem_assumiu_o_pedido_o_entrega():
    em_execucao = {**PEDIDO_DA_ANA, "estado": "Em execução", "id_tecnico": "U030"}
    verificar_quem_executa(em_execucao, utilizador("U030", "Técnico"))
    verificar_quem_executa(em_execucao, utilizador("U040", "Administrador"))
    with pytest.raises(RegraVioladaErro):
        verificar_quem_executa(em_execucao, utilizador("U104", "Técnico"))


# --- RNG05: na entrega, só uma chave Ativa, dentro da validade e livre ---


def licenca(id_licenca, estado="Ativa", validade=date(2027, 12, 31)):
    """Cria uma licença de teste com os campos que a regra usa."""
    return {"id_licenca": id_licenca, "estado": estado, "data_fim_validade": validade}


def test_rng05_escolhe_a_licenca_livre_com_id_mais_baixo():
    escolhida = escolher_licenca_livre([licenca("L0033"), licenca("L0031")], HOJE)
    assert escolhida["id_licenca"] == "L0031"


@pytest.mark.parametrize("estado", ["Expirada", "Revogada"])
def test_rng05_licenca_expirada_ou_revogada_nunca_e_escolhida(estado):
    escolhida = escolher_licenca_livre([licenca("L0021"), licenca("L0020", estado=estado)], HOJE)
    assert escolhida["id_licenca"] == "L0021"


def test_rng05_licenca_fora_da_validade_nunca_e_escolhida():
    with pytest.raises(RegraVioladaErro):
        escolher_licenca_livre([licenca("L0001", validade=date(2026, 11, 29))], HOJE)


def test_rng05_aceita_licenca_que_expira_hoje():
    assert escolher_licenca_livre([licenca("L0001", validade=HOJE)], HOJE)["id_licenca"] == "L0001"


def test_rng05_recusa_quando_nao_ha_licencas_livres():
    with pytest.raises(RegraVioladaErro) as erro:
        escolher_licenca_livre([], HOJE)
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG05", "M03")


# --- RNG08: revogar uma chave ---


def test_rng08_so_se_revoga_uma_chave_ativa():
    verificar_chave_revogavel({"estado": "Concluído", "id_licenca": "L0020"})
    for pedido in [
        {"estado": "Revogado", "id_licenca": "L0020"},
        {"estado": "Concluído", "id_licenca": None},  # instalação, sem chave
        {"estado": "Aprovado", "id_licenca": None},
    ]:
        with pytest.raises(RegraVioladaErro) as erro:
            verificar_chave_revogavel(pedido)
        assert erro.value.codigo_regra == "RNG08"


def test_rng08_motivo_tem_de_ser_da_categoria_revogacao():
    verificar_motivo_de_revogacao({"categoria": "Revogação"})
    for motivo in [None, {"categoria": "Sem justificação"}, {"categoria": "Regra automática"}]:
        with pytest.raises(RegraVioladaErro):
            verificar_motivo_de_revogacao(motivo)


# --- UC10: criar uma chave (administração, para testar) ---

SAP = {"nome": "SAP GUI", "requer_licenca": True}


def test_uc10_aceita_chave_nova_de_software_com_licenca_e_validade_futura():
    verificar_nova_licenca(SAP, date(2027, 12, 31), HOJE)
    verificar_nova_licenca(SAP, HOJE, HOJE)  # válida até ao fim do dia de hoje


def test_uc10_recusa_chave_de_software_que_nao_usa_chave():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_nova_licenca({"nome": "Notepad++", "requer_licenca": False}, date(2027, 12, 31), HOJE)
    assert "não usa chaves" in erro.value.mensagem


def test_uc10_recusa_chave_ja_fora_da_validade():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_nova_licenca(SAP, date(2026, 11, 29), HOJE)
    assert "validade" in erro.value.mensagem
