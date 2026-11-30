"""Testes das regras de negócio (camada de lógica).

As regras são funções puras: não usam a base de dados, por isso estes testes não
precisam dela. Cada teste diz no nome a regra que verifica.
"""

from datetime import date

import pytest

from app.regras import (
    RegraVioladaErro,
    escolher_licenca_livre,
    verificar_email_da_empresa,
    verificar_limite_chaves,
    verificar_sem_chave_ativa_do_software,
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


# --- RNG04: sem duas chaves ativas do mesmo software ---


def test_rng04_aceita_quando_nao_tem_chave_ativa_do_software():
    verificar_sem_chave_ativa_do_software(["SW002", "SW003"], "SW004")


def test_rng04_recusa_quando_ja_tem_chave_ativa_do_software():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_sem_chave_ativa_do_software(["SW002", "SW003"], "SW003")
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG04", "M02")


# --- RNG06: limite de chaves ativas ---


def test_rng06_aceita_quando_tem_2_de_3_chaves_ativas():
    verificar_limite_chaves(2, 3)


def test_rng06_recusa_quando_atinge_limite_de_chaves_ativas():
    with pytest.raises(RegraVioladaErro) as erro:
        verificar_limite_chaves(3, 3)
    assert (erro.value.codigo_regra, erro.value.id_motivo_recusa) == ("RNG06", "M01")
    assert "3" in erro.value.mensagem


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
