"""Testes da administração via API (UC08, UC09, UC10, UC11, RNG08, RNF02)."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date

import pytest

from app import repositorio, servicos
from app.regras import RegraVioladaErro

from tests.test_api_pedidos import sessao_de

ROTAS_DE_ADMIN = [
    "/api/admin/utilizadores",
    "/api/admin/software",
    "/api/admin/licencas",
    "/api/admin/registos",
    "/api/admin/motivos?categoria=Revogação",
]


def marta():
    return sessao_de("marta.pinto@empresa.pt")


def revogar(cliente, id_pedido: int, id_motivo: str = "M11", comentario: str | None = None):
    return cliente.post(
        f"/api/admin/pedidos/{id_pedido}/revogar",
        json={"id_motivo_recusa": id_motivo, "comentario": comentario},
    )


# --- RNF02: só administradores ---


@pytest.mark.parametrize("rota", ROTAS_DE_ADMIN)
def test_rnf02_colaborador_e_tecnico_recebem_403_nas_rotas_de_admin(bd_teste, rota):
    assert sessao_de("ana.silva@empresa.pt").get(rota).status_code == 403
    assert sessao_de("pedro.santos@empresa.pt").get(rota).status_code == 403


def test_rnf02_colaborador_nao_revoga(bd_teste):
    assert revogar(sessao_de("rui.costa@empresa.pt"), 1027).status_code == 403


# --- UC09 e UC10: consultas ---


def test_uc09_utilizadores_com_responsavel_e_chaves_ativas(bd_teste):
    por_email = {u["email"]: u for u in marta().get("/api/admin/utilizadores").json()}
    assert len(por_email) == 13
    ana = por_email["ana.silva@empresa.pt"]
    assert (ana["nome"], ana["departamento"], ana["perfil"], ana["responsavel"], ana["chaves_ativas"]) == (
        "Ana Silva", "Contabilidade", "Colaborador", "Rui Costa", 2,
    )
    assert por_email["helena.reis@empresa.pt"]["responsavel"] is None


def test_uc10_software_com_os_totais_de_chaves(bd_teste):
    por_id = {s["id_software"]: s for s in marta().get("/api/admin/software").json()}
    assert len(por_id) == 7  # inclui o AutoCAD, que está indisponível
    sap, acrobat = por_id["SW001"], por_id["SW002"]
    pycharm = por_id["SW005"]
    assert (sap["total"], sap["livres"], sap["em_uso"], sap["expiradas"], sap["revogadas"]) == (2, 0, 2, 0, 0)
    assert (acrobat["total"], acrobat["livres"], acrobat["em_uso"], acrobat["expiradas"]) == (3, 1, 1, 1)
    assert (pycharm["total"], pycharm["livres"], pycharm["revogadas"]) == (2, 1, 1)  # a L0050 foi revogada
    assert por_id["SW007"]["disponivel"] is False


def test_uc10_chaves_com_em_uso_por(bd_teste):
    por_id = {l["id_licenca"]: l for l in marta().get("/api/admin/licencas").json()}
    assert len(por_id) == 16
    l0042 = por_id["L0042"]
    assert (l0042["software"], l0042["em_uso_por"], l0042["id_pedido"]) == ("Power BI Pro", "Ana Silva", 1024)
    assert (por_id["L0050"]["estado"], por_id["L0050"]["em_uso_por"]) == ("Revogada", None)
    assert por_id["L0022"]["estado"] == "Expirada"


def test_motivos_de_revogacao(bd_teste):
    motivos = marta().get("/api/admin/motivos?categoria=Revogação").json()
    assert [m["id_motivo_recusa"] for m in motivos] == ["M10", "M11", "M12", "M13"]


# --- UC08: registos de atividade ---


def test_uc08_registos_do_mais_recente_para_o_mais_antigo(bd_teste):
    corpo = marta().get("/api/admin/registos").json()
    assert (corpo["total"], corpo["pagina"], corpo["por_pagina"]) == (29, 1, 50)
    primeiro = corpo["registos"][0]
    assert (primeiro["id_pedido"], primeiro["estado"], primeiro["motivo"]) == (
        1030, "Rejeitado", "Sem chaves disponíveis para este software",
    )
    # O técnico assumiu o pedido da Carla e não havia chaves livres.
    assert (primeiro["colaborador"], primeiro["software"], primeiro["autor"]) == ("Carla Mendes", "SAP GUI", "Pedro Santos")
    datas = [r["timestamp"] for r in corpo["registos"]]
    assert datas == sorted(datas, reverse=True)


@pytest.mark.parametrize(
    ("filtro", "total"),
    [
        ("id_utilizador=U003", 9),  # Carla: 1029 (5 linhas) e 1030 (4)
        ("id_software=SW001", 12),  # SAP: 1025, 1026 e 1030 (4 linhas cada)
        ("estado=Revogado", 1),
        ("desde=2026-11-20", 5),  # a revogação do 1029 e as 4 linhas do 1030
        ("ate=2026-11-03", 4),  # as 4 linhas do 1024
        ("id_utilizador=U003&estado=Rejeitado", 1),
    ],
)
def test_uc08_filtros_dos_registos(bd_teste, filtro, total):
    corpo = marta().get(f"/api/admin/registos?{filtro}").json()
    assert corpo["total"] == total
    assert len(corpo["registos"]) == total


def test_uc08_paginacao(bd_teste):
    corpo = marta().get("/api/admin/registos?pagina=2").json()
    assert (corpo["total"], corpo["pagina"], corpo["registos"]) == (29, 2, [])


def test_uc08_data_invalida_da_400(bd_teste):
    assert marta().get("/api/admin/registos?desde=ontem").status_code == 400


# --- UC11: revogar chave ---


def test_guiao_passo_6_marta_revoga_o_acrobat_da_ana(consultar):
    resposta = revogar(marta(), 1027, "M11", "Já não usa o Acrobat.")
    assert resposta.status_code == 200
    assert resposta.json() == {"id_pedido": 1027, "estado": "Revogado"}
    [linha] = consultar(
        "SELECT id_licenca, id_motivo_recusa, id_autor, comentario, estado FROM v_pedido_atual WHERE id_pedido = 1027"
    )
    assert linha == ("L0020", "M11", "U040", "Já não usa o Acrobat.", "Revogado")


def test_rng08_a_chave_revogada_fica_revogada_e_nao_volta_a_ser_entregue(bd_teste):
    cliente = marta()
    revogar(cliente, 1027)
    por_id = {l["id_licenca"]: l for l in cliente.get("/api/admin/licencas").json()}
    assert (por_id["L0020"]["estado"], por_id["L0020"]["em_uso_por"]) == ("Revogada", None)
    acrobat = {s["id_software"]: s for s in cliente.get("/api/admin/software").json()}["SW002"]
    assert (acrobat["livres"], acrobat["revogadas"]) == (1, 1)  # só a L0021 continua livre
    pedidos_da_ana = {p["id_pedido"]: p for p in sessao_de("ana.silva@empresa.pt").get("/api/pedidos/meus").json()}
    assert (pedidos_da_ana[1027]["estado"], pedidos_da_ana[1027]["codigo"]) == ("Revogado", None)


def test_rng08_nao_se_revoga_duas_vezes(bd_teste):
    cliente = marta()
    assert revogar(cliente, 1027).status_code == 200
    resposta = revogar(cliente, 1027)
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG08"


def test_rng08_motivo_de_outra_categoria_e_recusado(bd_teste):
    for motivo in ["M20", "M01", "M99"]:
        resposta = revogar(marta(), 1027, motivo)
        assert resposta.status_code == 409
        assert resposta.json()["codigo_regra"] == "RNG08"


def test_rng08_pedido_recusado_nao_tem_chave_para_revogar(bd_teste):
    assert revogar(marta(), 1030).json()["codigo_regra"] == "RNG08"


def test_revogar_pedido_que_nao_existe_da_404(bd_teste):
    assert revogar(marta(), 9999).status_code == 404


# --- Ficha do utilizador ---


def test_ficha_do_utilizador_mostra_os_dados_e_os_pedidos(bd_teste):
    ficha = marta().get("/api/admin/utilizadores/U001").json()
    assert (ficha["utilizador"]["nome"], ficha["utilizador"]["responsavel"]) == ("Ana Silva", "Rui Costa")
    pedidos = {p["id_pedido"]: p for p in ficha["pedidos"]}
    assert sorted(pedidos) == [1024, 1027]
    assert pedidos[1024]["codigo"] == "MGWTE-UWLSS-EA4S4-ADGRB"


def test_ficha_de_utilizador_que_nao_existe_da_404(bd_teste):
    assert marta().get("/api/admin/utilizadores/U999").status_code == 404


def test_rnf02_colaborador_nao_ve_a_ficha_de_outro(bd_teste):
    assert sessao_de("ana.silva@empresa.pt").get("/api/admin/utilizadores/U002").status_code == 403


def test_chaves_trazem_o_id_de_quem_as_usa(bd_teste):
    por_id = {l["id_licenca"]: l for l in marta().get("/api/admin/licencas").json()}
    assert por_id["L0042"]["id_utilizador"] == "U001"
    assert por_id["L0050"]["id_utilizador"] is None



# --- UC10: criar uma chave nova (para testar) ---


def criar_chave(cliente, id_software: str = "SW001", codigo: str = "TESTE-00001-AAAAA-BBBBB", validade: str = "2027-12-31"):
    return cliente.post("/api/admin/licencas", json={"id_software": id_software, "codigo": codigo, "data_fim_validade": validade})


def test_uc10_criar_chave_gera_o_id_e_a_chave_fica_livre(bd_teste):
    cliente = marta()
    primeira = criar_chave(cliente)
    segunda = criar_chave(cliente, codigo="TESTE-00002-AAAAA-BBBBB")
    assert primeira.status_code == 201
    assert (primeira.json()["id_licenca"], segunda.json()["id_licenca"]) == ("L0100", "L0101")
    assert (primeira.json()["software"], primeira.json()["estado"]) == ("SAP GUI", "Ativa")
    sap = next(s for s in cliente.get("/api/admin/software").json() if s["id_software"] == "SW001")
    assert (sap["total"], sap["livres"]) == (4, 2)  # o SAP GUI não tinha chaves livres


def test_uc10_criar_chave_recusa_software_sem_chave_codigo_repetido_e_validade_passada(bd_teste):
    cliente = marta()
    assert criar_chave(cliente, id_software="SW006").status_code == 409  # Notepad++ não usa chaves
    assert criar_chave(cliente, validade="2020-01-01").status_code == 409
    repetida = criar_chave(cliente, codigo="593S4-8BQJD-G58K8-QH78S")  # o código da L0020
    assert repetida.status_code == 409
    assert repetida.json()["mensagem"] == "Já existe uma chave com este código."
    assert criar_chave(cliente, id_software="SW999").status_code == 404


def test_uc10_criar_chave_valida_os_campos(bd_teste):
    assert criar_chave(marta(), codigo="   ").status_code == 400
    assert criar_chave(marta(), validade="amanhã").status_code == 400


def test_rnf02_so_o_administrador_cria_chaves(bd_teste):
    assert criar_chave(sessao_de("pedro.santos@empresa.pt")).status_code == 403
    assert criar_chave(sessao_de("ana.silva@empresa.pt")).status_code == 403


# --- Revogação e criação de chaves: transações e concorrência ---

MARTA = {"id_utilizador": "U040", "perfil": "Administrador"}


def test_rng08_revogacao_e_tudo_ou_nada(bd_teste, consultar, monkeypatch):
    # Se marcar a chave como «Revogada» falhar, a linha «Revogado» também não fica gravada.
    def falhar(*_):
        raise RuntimeError("falha simulada")

    monkeypatch.setattr(repositorio, "marcar_licenca_revogada", falhar)
    with pytest.raises(RuntimeError):
        servicos.revogar_chave(1027, MARTA, "M11", None)
    assert consultar("SELECT estado FROM v_pedido_atual WHERE id_pedido = 1027") == [("Concluído",)]
    assert consultar("SELECT estado FROM dim_licenca WHERE id_licenca = 'L0020'") == [("Ativa",)]


def test_rng08_duas_revogacoes_ao_mesmo_tempo_so_uma_passa(bd_teste):
    def revogar_agora(_):
        try:
            return servicos.revogar_chave(1027, MARTA, "M11", None)["estado"]
        except RegraVioladaErro as erro:
            return erro.codigo_regra

    with ThreadPoolExecutor(max_workers=2) as executor:
        assert sorted(executor.map(revogar_agora, range(2))) == ["RNG08", "Revogado"]


def test_uc10_chaves_criadas_ao_mesmo_tempo_tem_ids_diferentes(bd_teste):
    def criar(numero):
        return servicos.criar_licenca("SW001", f"TESTE-{numero:05d}-AAAAA-BBBBB", date(2027, 12, 31))["id_licenca"]

    with ThreadPoolExecutor(max_workers=6) as executor:
        ids = list(executor.map(criar, range(6)))
    assert sorted(ids) == ["L0100", "L0101", "L0102", "L0103", "L0104", "L0105"]
