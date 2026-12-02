"""Testes de pedir e de consultar pedidos via API (UC02, UC03).

A aprovação está em test_api_aprovacoes.py e a entrega pelo técnico em test_api_entregas.py.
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


# --- UC02: pedir ---


def test_guiao_passo_2_rng01_pedido_da_ana_fica_a_espera_do_rui(consultar):
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW004")
    assert resposta.status_code == 201
    corpo = resposta.json()
    assert corpo["id_pedido"] >= 1100
    assert (corpo["estado"], corpo["aprovador"]) == ("Pendente de aprovação", "Rui Costa")
    assert ultima_linha_do_colaborador(consultar, "U001") == (
        "SW004", None, None, "U001", "U010", "Ativação", "Preciso para o trabalho.", "Pendente de aprovação",
    )


def test_rng01_sem_responsavel_o_pedido_vai_logo_para_os_tecnicos(consultar):
    resposta = pedir(sessao_de("helena.reis@empresa.pt"), "SW003")
    assert resposta.json()["estado"] == "Aprovado"
    assert resposta.json()["aprovador"] is None
    assert ultima_linha_do_colaborador(consultar, "U020")[7] == "Aprovado"


def test_rng01_o_pedido_de_um_tecnico_e_aprovado_automaticamente(bd_teste):
    resposta = pedir(sessao_de("pedro.santos@empresa.pt"), "SW004")
    assert resposta.json()["estado"] == "Aprovado"


def test_rng05_nao_se_recusa_ao_pedir_por_falta_de_chaves(bd_teste):
    # O SAP GUI não tem chaves livres, mas quem pede não sabe: o pedido segue normalmente.
    resposta = pedir(sessao_de("carla.mendes@empresa.pt"), "SW001")
    assert resposta.status_code == 201
    assert resposta.json()["estado"] == "Pendente de aprovação"


def test_rng09_software_sem_licenca_pede_se_como_instalacao(consultar):
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW006")  # Notepad++
    assert resposta.status_code == 201
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[0], linha[5], linha[7]) == ("SW006", "Instalação", "Pendente de aprovação")


def test_rng09_software_indisponivel_e_recusado(consultar):
    resposta = pedir(sessao_de("carla.mendes@empresa.pt"), "SW007")  # AutoCAD
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG09"
    assert ultima_linha_do_colaborador(consultar, "U003")[2] == "M04"


def test_guiao_passo_3_rng04_nao_pede_outra_vez_o_que_ja_pediu(consultar):
    ana = sessao_de("ana.silva@empresa.pt")
    assert pedir(ana, "SW004").status_code == 201
    resposta = pedir(ana, "SW004")
    assert resposta.status_code == 409
    assert resposta.json() == {"codigo_regra": "RNG04", "mensagem": "Já tem este programa ou um pedido dele em curso."}
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[0], linha[2], linha[7]) == ("SW004", "M02", "Rejeitado")


def test_rng04_ana_nao_pede_o_power_bi_que_ja_tem(bd_teste):
    assert pedir(sessao_de("ana.silva@empresa.pt"), "SW003").json()["codigo_regra"] == "RNG04"


def test_guiao_passo_9_rng06_no_maximo_3_pedidos_em_curso(consultar):
    carla = sessao_de("carla.mendes@empresa.pt")
    for id_software in ["SW002", "SW003", "SW004"]:
        assert pedir(carla, id_software).json()["estado"] == "Pendente de aprovação"
    resposta = pedir(carla, "SW005")
    assert resposta.status_code == 409
    assert resposta.json() == {
        "codigo_regra": "RNG06",
        "mensagem": "Já tem 3 pedidos em curso. Espere que algum termine para pedir mais.",
    }
    linha = ultima_linha_do_colaborador(consultar, "U003")
    assert (linha[0], linha[2], linha[7]) == ("SW005", "M01", "Rejeitado")


def test_rng06_pedidos_aprovados_tambem_contam_como_em_curso(bd_teste):
    # A Helena (sem responsável) faz pedidos que nascem «Aprovado»: também contam para o limite.
    helena = sessao_de("helena.reis@empresa.pt")
    for id_software in ["SW002", "SW003", "SW004"]:
        assert pedir(helena, id_software).json()["estado"] == "Aprovado"
    assert pedir(helena, "SW005").json()["codigo_regra"] == "RNG06"


def test_rnf04_justificacao_vazia_da_400_e_nao_grava_nada(consultar):
    [(antes,)] = consultar("SELECT count(*) FROM fact_pedido")
    resposta = pedir(sessao_de("ana.silva@empresa.pt"), "SW004", justificacao="   ")
    assert resposta.status_code == 400
    assert consultar("SELECT count(*) FROM fact_pedido") == [(antes,)]


def test_software_que_nao_existe_da_404(bd_teste):
    assert pedir(sessao_de("ana.silva@empresa.pt"), "SW999").status_code == 404


def test_pedir_sem_sessao_da_401(bd_teste):
    assert pedir(TestClient(app), "SW004").status_code == 401


def pedir_ao_mesmo_tempo(id_colaborador: str, softwares: list[str]) -> list[str]:
    """Faz vários pedidos do mesmo colaborador em simultâneo; devolve o estado ou a regra de cada um."""

    def um_pedido(id_software):
        try:
            return servicos.pedir_chave(id_colaborador, id_software, "Teste de concorrência.")["estado"]
        except RegraVioladaErro as erro:
            return erro.codigo_regra

    with ThreadPoolExecutor(max_workers=len(softwares)) as executor:
        return sorted(executor.map(um_pedido, softwares))


def test_rng04_o_mesmo_pedido_duas_vezes_ao_mesmo_tempo_so_passa_uma(bd_teste):
    assert pedir_ao_mesmo_tempo("U001", ["SW004", "SW004"]) == ["Pendente de aprovação", "RNG04"]


def test_rng06_dois_pedidos_em_simultaneo_nao_passam_o_limite(bd_teste):
    servicos.pedir_chave("U003", "SW002", "Teste.")
    servicos.pedir_chave("U003", "SW003", "Teste.")
    assert pedir_ao_mesmo_tempo("U003", ["SW004", "SW005"]) == ["Pendente de aprovação", "RNG06"]


# --- Consultas ---


def test_software_lista_o_disponivel_sem_nada_sobre_chaves(bd_teste):
    resposta = sessao_de("ana.silva@empresa.pt").get("/api/software")
    assert resposta.status_code == 200
    por_id = {s["id_software"]: s for s in resposta.json()}
    assert sorted(por_id) == ["SW001", "SW002", "SW003", "SW004", "SW005", "SW006"]  # sem o AutoCAD
    assert por_id["SW006"]["requer_licenca"] is False
    # RNG04: o ecrã avisa logo o que a pessoa já tem, para não o pedir outra vez.
    assert (por_id["SW002"]["em_aberto"], por_id["SW003"]["em_aberto"], por_id["SW004"]["em_aberto"]) == ("tem", "tem", None)
    # Quem pede não tem nenhuma indicação sobre chaves livres.
    assert all("chaves_livres" not in software for software in resposta.json())


def test_rng04_a_lista_de_software_marca_o_que_ja_foi_pedido(bd_teste):
    ana = sessao_de("ana.silva@empresa.pt")
    pedir(ana, "SW004")
    por_id = {s["id_software"]: s for s in ana.get("/api/software").json()}
    assert por_id["SW004"]["em_aberto"] == "pedido"


def test_uc03_as_minhas_chaves_mostra_os_pedidos_da_ana(bd_teste):
    resposta = sessao_de("ana.silva@empresa.pt").get("/api/pedidos/meus")
    assert resposta.status_code == 200
    pedidos = {p["id_pedido"]: p for p in resposta.json()}
    assert sorted(pedidos) == [1024, 1027]
    assert (pedidos[1024]["software"], pedidos[1024]["codigo"], pedidos[1024]["estado"]) == (
        "Power BI Pro", "MGWTE-UWLSS-EA4S4-ADGRB", "Concluído",
    )
    assert pedidos[1024]["licenca_expirada"] is False


def test_uc03_pedido_por_entregar_aparece_sem_codigo(bd_teste):
    ana = sessao_de("ana.silva@empresa.pt")
    pedir(ana, "SW004")
    [mais_recente] = ana.get("/api/pedidos/meus").json()[:1]
    assert (mais_recente["software"], mais_recente["estado"], mais_recente["codigo"]) == (
        "Visual Studio Professional", "Pendente de aprovação", None,
    )


def test_uc03_chave_revogada_aparece_sem_codigo(bd_teste):
    pedidos = {p["id_pedido"]: p for p in sessao_de("carla.mendes@empresa.pt").get("/api/pedidos/meus").json()}
    assert (pedidos[1029]["estado"], pedidos[1029]["codigo"]) == ("Revogado", None)


def test_uc03_historico_mostra_todas_as_linhas_do_pedido(bd_teste):
    resposta = sessao_de("carla.mendes@empresa.pt").get("/api/pedidos/1029/historico")
    assert resposta.status_code == 200
    linhas = resposta.json()
    assert [linha["estado"] for linha in linhas] == ["Pendente de aprovação", "Aprovado", "Em execução", "Concluído", "Revogado"]
    assert [linha["autor"] for linha in linhas] == ["Carla Mendes", "Sara Nunes", "Pedro Santos", "Pedro Santos", "Marta Pinto"]
    assert linhas[4]["motivo"] == "Já não precisa do software"


def test_historico_de_outro_colaborador_da_403(bd_teste):
    assert sessao_de("ana.silva@empresa.pt").get("/api/pedidos/1029/historico").status_code == 403


def test_historico_e_visivel_para_o_administrador(bd_teste):
    assert sessao_de("marta.pinto@empresa.pt").get("/api/pedidos/1029/historico").status_code == 200


def test_historico_de_pedido_que_nao_existe_da_404(bd_teste):
    assert sessao_de("marta.pinto@empresa.pt").get("/api/pedidos/9999/historico").status_code == 404
