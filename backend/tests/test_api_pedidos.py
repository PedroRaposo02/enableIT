"""Testes de pedir chave e consultar pedidos via API (UC02, UC03).

Seguem os passos do guião de demonstração (ver docs/sobre-o-projeto.md).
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


def test_guiao_passo_2_ana_pede_o_visual_studio_e_recebe_o_codigo(consultar):
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW004")
    assert resposta.status_code == 201
    corpo = resposta.json()
    assert corpo["id_pedido"] >= 1100
    assert corpo["codigo"] == "F4LJV-42KN2-AG2ED-YYBB8"  # L0031: a livre com o id mais baixo
    assert ultima_linha_do_colaborador(consultar, "U001") == (
        "SW004", "L0031", None, "U001", "U010", "Ativação", "Preciso para o trabalho.", "Concluído",
    )


def test_guiao_passo_3_rng06_ana_e_recusada_no_pycharm_por_limite(consultar):
    ana = sessao_de("ana.silva@empresa.pt")
    assert pedir(ana, "SW004").status_code == 201  # fica com 3 de 3
    resposta = pedir(ana, "SW005")
    assert resposta.status_code == 409
    assert resposta.json() == {"codigo_regra": "RNG06", "mensagem": "Atingiu o limite de 3 chaves ativas."}
    # A recusa fica gravada com o motivo automático.
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[0], linha[1], linha[2], linha[7]) == ("SW005", None, "M01", "Rejeitado")


def test_guiao_passo_7_rng05_carla_e_recusada_no_sap_sem_chaves(consultar):
    # A Carla não tem chave SAP; as duas que existem estão com o Rui e o Bruno.
    resposta = pedir(sessao_de("carla.mendes@empresa.pt"), "SW001")
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG05"
    linha = ultima_linha_do_colaborador(consultar, "U003")
    assert (linha[2], linha[7]) == ("M03", "Rejeitado")


def test_rng04_ana_nao_recebe_segunda_chave_do_power_bi(consultar):
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW003")
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG04"
    assert ultima_linha_do_colaborador(consultar, "U001")[2] == "M02"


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


# --- Concorrência: pedidos ao mesmo tempo ---


def pedir_em_paralelo(pedidos: list[tuple[str, str]]) -> list:
    """Corre vários pedir_chave ao mesmo tempo, cada um na sua ligação à BD.

    Returns:
        Para cada pedido, o código da chave ou o código da regra que o recusou.
    """

    def um_pedido(pedido):
        id_colaborador, id_software = pedido
        try:
            return servicos.pedir_chave(id_colaborador, id_software, "Teste de concorrência.")["codigo"]
        except RegraVioladaErro as erro:
            return erro.codigo_regra

    with ThreadPoolExecutor(max_workers=len(pedidos)) as executor:
        return list(executor.map(um_pedido, pedidos))


def test_pedidos_em_simultaneo_nunca_recebem_a_mesma_licenca(bd_teste):
    # O Power BI tem 4 chaves livres; 6 pessoas pedem-no ao mesmo tempo.
    pessoas = ["U002", "U003", "U004", "U010", "U011", "U020"]
    resultados = pedir_em_paralelo([(pessoa, "SW003") for pessoa in pessoas])
    codigos = [r for r in resultados if not r.startswith("RNG")]
    assert len(codigos) == 4
    assert len(set(codigos)) == 4  # todas diferentes
    assert sorted(r for r in resultados if r.startswith("RNG")) == ["RNG05", "RNG05"]


def test_rng06_dois_pedidos_em_simultaneo_nao_passam_o_limite(bd_teste, consultar):
    # A Ana tem 2 chaves; pede duas ao mesmo tempo: só uma pode passar.
    resultados = pedir_em_paralelo([("U001", "SW004"), ("U001", "SW005")])
    assert sorted(r.startswith("RNG") for r in resultados) == [False, True]
    assert "RNG06" in resultados
    [(ativas,)] = consultar(
        "SELECT count(*) FROM v_pedido_atual WHERE id_colaborador = 'U001' "
        "AND estado = 'Concluído' AND id_licenca IS NOT NULL"
    )
    assert ativas == 3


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


def test_uc03_chave_revogada_aparece_sem_codigo(bd_teste):
    [pedido] = sessao_de("carla.mendes@empresa.pt").get("/api/pedidos/meus").json()[1:]
    assert (pedido["id_pedido"], pedido["estado"], pedido["codigo"]) == (1029, "Revogado", None)


def test_uc03_historico_mostra_todas_as_linhas_do_pedido(bd_teste):
    resposta = sessao_de("carla.mendes@empresa.pt").get("/api/pedidos/1029/historico")
    assert resposta.status_code == 200
    linhas = resposta.json()
    assert [linha["estado"] for linha in linhas] == ["Concluído", "Revogado"]
    assert linhas[1]["autor"] == "Marta Pinto"
    assert linhas[1]["motivo"] == "Já não precisa do software"


def test_historico_de_outro_colaborador_da_403(bd_teste):
    assert sessao_de("ana.silva@empresa.pt").get("/api/pedidos/1029/historico").status_code == 403


def test_historico_e_visivel_para_o_administrador(bd_teste):
    assert sessao_de("marta.pinto@empresa.pt").get("/api/pedidos/1029/historico").status_code == 200


def test_historico_de_pedido_que_nao_existe_da_404(bd_teste):
    assert sessao_de("marta.pinto@empresa.pt").get("/api/pedidos/9999/historico").status_code == 404
