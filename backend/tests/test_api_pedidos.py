"""Testes de pedir chave e consultar pedidos via API (UC02, UC03).

Seguem os passos do guião de demonstração (ver docs/sobre-o-projeto.md).
A aprovação dos pedidos (UC04) está em test_api_aprovacoes.py.
"""

from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient

from app import servicos
from app.main import app
from app.regras import RegraVioladaErro


def sessao_de(email: str) -> TestClient:
    """Devolve um cliente da API já com a sessão do utilizador aberta."""
    cliente = TestClient(app)
    resposta = cliente.post("/api/auth/login", json={"email": email, "palavra_passe": "Demo1234!"})
    assert resposta.status_code == 200
    return cliente


def pedir(cliente: TestClient, id_software: str, justificacao: str = "Preciso para o trabalho."):
    return cliente.post("/api/pedidos", json={"id_software": id_software, "justificacao": justificacao})


def ultima_linha_do_colaborador(consultar, id_colaborador: str) -> tuple:
    [linha] = consultar(
        "SELECT id_software, id_licenca, id_motivo_recusa, id_autor, id_responsavel, tipo, comentario, estado "
        "FROM fact_pedido WHERE id_colaborador = %s ORDER BY id_registo DESC LIMIT 1",
        (id_colaborador,),
    )
    return linha


# --- UC02: pedir chave ---


def test_guiao_passo_2_rng01_pedido_da_ana_fica_a_espera_do_rui(consultar):
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW004")
    assert resposta.status_code == 201
    corpo = resposta.json()
    assert corpo["id_pedido"] >= 1100
    assert (corpo["estado"], corpo["codigo"], corpo["aprovador"]) == ("Pendente de aprovação", None, "Rui Costa")
    assert ultima_linha_do_colaborador(consultar, "U001") == (
        "SW004", None, None, "U001", "U010", "Ativação", "Preciso para o trabalho.", "Pendente de aprovação",
    )


def test_guiao_passo_3_rng06_pedido_pendente_conta_para_o_limite(consultar):
    ana = sessao_de("ana.silva@empresa.pt")
    assert pedir(ana, "SW004").status_code == 201  # 2 chaves ativas + 1 pendente = 3
    resposta = pedir(ana, "SW005")
    assert resposta.status_code == 409
    assert resposta.json() == {
        "codigo_regra": "RNG06",
        "mensagem": "Atingiu o limite de 3 chaves (ativas ou à espera de aprovação).",
    }
    # A recusa fica gravada com o motivo automático.
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[0], linha[1], linha[2], linha[7]) == ("SW005", None, "M01", "Rejeitado")


def test_guiao_passo_8_rng05_carla_e_recusada_no_sap_sem_chaves(consultar):
    # A Carla não tem chave SAP; as duas que existem estão com o Rui e o Bruno.
    resposta = pedir(sessao_de("carla.mendes@empresa.pt"), "SW001")
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG05"
    linha = ultima_linha_do_colaborador(consultar, "U003")
    assert (linha[2], linha[7]) == ("M03", "Rejeitado")


def test_guiao_passo_9_rng01_topo_da_hierarquia_recebe_a_chave_logo(consultar):
    resposta = pedir(sessao_de("helena.reis@empresa.pt"), "SW003")
    assert resposta.status_code == 201
    corpo = resposta.json()
    assert (corpo["estado"], corpo["codigo"], corpo["aprovador"]) == (
        "Concluído", "S794U-7MW86-HTGPQ-AF7X4", None,  # L0040: a livre com o id mais baixo
    )
    linha = ultima_linha_do_colaborador(consultar, "U020")
    assert (linha[1], linha[3], linha[4], linha[7]) == ("L0040", "U020", None, "Concluído")


def test_rng04_ana_nao_recebe_segunda_chave_do_power_bi(consultar):
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW003")
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG04"
    assert ultima_linha_do_colaborador(consultar, "U001")[2] == "M02"


def test_rng04_nao_pode_ter_dois_pedidos_pendentes_do_mesmo_software(bd_teste):
    bruno = sessao_de("bruno.lopes@empresa.pt")
    assert pedir(bruno, "SW004").status_code == 201
    resposta = pedir(bruno, "SW004")
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG04"


def test_rng09_software_sem_chave_ou_indisponivel_e_recusado(consultar):
    carla = sessao_de("carla.mendes@empresa.pt")
    for id_software in ["SW006", "SW007"]:  # Notepad++ (sem chave) e AutoCAD (indisponível)
        resposta = pedir(carla, id_software)
        assert resposta.status_code == 409
        assert resposta.json()["codigo_regra"] == "RNG09"
        assert ultima_linha_do_colaborador(consultar, "U003")[2] == "M04"


def test_rnf04_justificacao_vazia_da_400_e_nao_grava_nada(consultar):
    [(antes,)] = consultar("SELECT count(*) FROM fact_pedido")
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW004", justificacao="   ")
    assert resposta.status_code == 400
    assert consultar("SELECT count(*) FROM fact_pedido") == [(antes,)]


def test_software_que_nao_existe_da_404(bd_teste):
    assert pedir(sessao_de("ana.silva@empresa.pt"), "SW999").status_code == 404


def test_pedir_sem_sessao_da_401(bd_teste):
    assert pedir(TestClient(app), "SW004").status_code == 401


def test_rng06_dois_pedidos_em_simultaneo_nao_passam_o_limite(bd_teste):
    # A Ana tem 2 chaves; pede duas ao mesmo tempo: só uma pode ficar pendente.
    def um_pedido(id_software):
        try:
            return servicos.pedir_chave("U001", id_software, "Teste de concorrência.")["estado"]
        except RegraVioladaErro as erro:
            return erro.codigo_regra

    with ThreadPoolExecutor(max_workers=2) as executor:
        resultados = sorted(executor.map(um_pedido, ["SW004", "SW005"]))
    assert resultados == ["Pendente de aprovação", "RNG06"]


# --- Consultas ---


def test_software_lista_o_disponivel_com_as_chaves_livres(bd_teste):
    resposta = sessao_de("ana.silva@empresa.pt").get("/api/software")
    assert resposta.status_code == 200
    por_id = {s["id_software"]: s for s in resposta.json()}
    assert sorted(por_id) == ["SW001", "SW002", "SW003", "SW004", "SW005", "SW006"]  # sem o AutoCAD
    assert por_id["SW001"]["chaves_livres"] == 0
    assert por_id["SW002"]["chaves_livres"] == 1  # a L0022 está expirada
    assert por_id["SW003"]["chaves_livres"] == 4
    assert por_id["SW006"]["requer_licenca"] is False


def test_uc03_as_minhas_chaves_mostra_os_pedidos_da_ana(bd_teste):
    resposta = sessao_de("ana.silva@empresa.pt").get("/api/pedidos/meus")
    assert resposta.status_code == 200
    pedidos = {p["id_pedido"]: p for p in resposta.json()}
    assert sorted(pedidos) == [1024, 1027]
    assert pedidos[1024]["software"] == "Power BI Pro"
    assert pedidos[1024]["codigo"] == "MGWTE-UWLSS-EA4S4-ADGRB"
    assert pedidos[1024]["estado"] == "Concluído"
    assert pedidos[1024]["licenca_expirada"] is False


def test_uc03_pedido_pendente_aparece_sem_codigo(bd_teste):
    ana = sessao_de("ana.silva@empresa.pt")
    pedir(ana, "SW004")
    [mais_recente] = ana.get("/api/pedidos/meus").json()[:1]
    assert (mais_recente["software"], mais_recente["estado"], mais_recente["codigo"]) == (
        "Visual Studio Professional", "Pendente de aprovação", None,
    )


def test_uc03_chave_revogada_aparece_sem_codigo(bd_teste):
    [pedido] = sessao_de("carla.mendes@empresa.pt").get("/api/pedidos/meus").json()[1:]
    assert (pedido["id_pedido"], pedido["estado"], pedido["codigo"]) == (1029, "Revogado", None)


def test_uc03_historico_mostra_todas_as_linhas_do_pedido(bd_teste):
    resposta = sessao_de("carla.mendes@empresa.pt").get("/api/pedidos/1029/historico")
    assert resposta.status_code == 200
    linhas = resposta.json()
    assert [linha["estado"] for linha in linhas] == ["Pendente de aprovação", "Concluído", "Revogado"]
    assert [linha["autor"] for linha in linhas] == ["Carla Mendes", "Sara Nunes", "Marta Pinto"]
    assert linhas[2]["motivo"] == "Já não precisa do software"


def test_historico_de_outro_colaborador_da_403(bd_teste):
    assert sessao_de("ana.silva@empresa.pt").get("/api/pedidos/1029/historico").status_code == 403


def test_historico_e_visivel_para_o_administrador(bd_teste):
    assert sessao_de("marta.pinto@empresa.pt").get("/api/pedidos/1029/historico").status_code == 200


def test_historico_de_pedido_que_nao_existe_da_404(bd_teste):
    assert sessao_de("marta.pinto@empresa.pt").get("/api/pedidos/9999/historico").status_code == 404
