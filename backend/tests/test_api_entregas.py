"""Testes da entrega pelo técnico via API: assumir, entregar a chave (ou instalar) e rejeitar (RNG05)."""

from concurrent.futures import ThreadPoolExecutor

from app import servicos
from app.regras import RegraVioladaErro
from tests.test_api_pedidos import pedir, sessao_de, ultima_linha_do_colaborador

PEDRO = {"id_utilizador": "U030", "perfil": "Técnico"}
TECNICO_TESTE = {"id_utilizador": "U104", "perfil": "Técnico"}
MARTA = {"id_utilizador": "U040", "perfil": "Administrador"}


def pedido_aprovado(email: str = "ana.silva@empresa.pt", id_software: str = "SW004") -> int:
    """Cria um pedido e aprova-o (pela administradora, como substituta). Devolve o número."""
    id_pedido = pedir(sessao_de(email), id_software).json()["id_pedido"]
    if sessao_de("marta.pinto@empresa.pt").post(f"/api/aprovacoes/{id_pedido}/aprovar").status_code != 200:
        raise AssertionError("não aprovou")
    return id_pedido


def acao(email: str, id_pedido: int, nome: str, corpo: dict | None = None):
    return sessao_de(email).post(f"/api/entregas/{id_pedido}/{nome}", json=corpo)


# --- Listar ---


def test_tecnico_ve_os_pedidos_aprovados_com_as_chaves_livres(bd_teste):
    id_pedido = pedido_aprovado()
    [pedido] = sessao_de("pedro.santos@empresa.pt").get("/api/entregas").json()
    assert (pedido["id_pedido"], pedido["estado"], pedido["colaborador"], pedido["software"]) == (
        id_pedido, "Aprovado", "Ana Silva", "Visual Studio Professional",
    )
    assert pedido["chaves_livres"] == 3
    assert pedido["justificacao"] == "Preciso para o trabalho."


def test_rnf02_colaborador_e_responsavel_nao_veem_as_entregas(bd_teste):
    assert sessao_de("ana.silva@empresa.pt").get("/api/entregas").status_code == 403
    assert sessao_de("rui.costa@empresa.pt").get("/api/entregas").status_code == 403


def test_rng02_tecnico_nao_ve_os_seus_proprios_pedidos(bd_teste):
    pedir(sessao_de("pedro.santos@empresa.pt"), "SW004")  # nasce «Aprovado»
    assert sessao_de("pedro.santos@empresa.pt").get("/api/entregas").json() == []
    assert len(sessao_de("tecnico@empresa.pt").get("/api/entregas").json()) == 1


# --- Assumir e entregar ---


def test_guiao_tecnico_assume_e_entrega_a_chave(consultar):
    id_pedido = pedido_aprovado()
    assert acao("pedro.santos@empresa.pt", id_pedido, "assumir").json() == {"id_pedido": id_pedido, "estado": "Em execução"}
    resposta = acao("pedro.santos@empresa.pt", id_pedido, "entregar")
    assert resposta.json() == {"id_pedido": id_pedido, "estado": "Concluído"}
    [(tecnico, licenca, estado)] = consultar(
        "SELECT id_tecnico, id_licenca, estado FROM v_pedido_atual WHERE id_pedido = %s", (id_pedido,)
    )
    assert (tecnico, licenca, estado) == ("U030", "L0031", "Concluído")  # a livre com o id mais baixo
    [pedido] = sessao_de("ana.silva@empresa.pt").get("/api/pedidos/meus").json()[:1]
    assert pedido["codigo"] == "F4LJV-42KN2-AG2ED-YYBB8"


def test_instalacao_de_software_sem_chave_fica_concluida_sem_codigo(consultar):
    id_pedido = pedido_aprovado(id_software="SW006")  # Notepad++
    acao("pedro.santos@empresa.pt", id_pedido, "assumir")
    assert acao("pedro.santos@empresa.pt", id_pedido, "entregar").status_code == 200
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[0], linha[1], linha[5], linha[7]) == ("SW006", None, "Instalação", "Concluído")


def test_rng05_sem_chaves_livres_o_pedido_e_recusado_na_entrega(consultar):
    id_pedido = pedido_aprovado("carla.mendes@empresa.pt", "SW001")  # SAP GUI: as duas chaves em uso
    acao("pedro.santos@empresa.pt", id_pedido, "assumir")
    resposta = acao("pedro.santos@empresa.pt", id_pedido, "entregar")
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG05"
    linha = ultima_linha_do_colaborador(consultar, "U003")
    assert (linha[2], linha[3], linha[7]) == ("M03", "U030", "Rejeitado")


def test_so_quem_assumiu_entrega(bd_teste):
    id_pedido = pedido_aprovado()
    acao("pedro.santos@empresa.pt", id_pedido, "assumir")
    resposta = acao("tecnico@empresa.pt", id_pedido, "entregar")
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG01"


def test_nao_se_entrega_um_pedido_que_ninguem_assumiu(bd_teste):
    id_pedido = pedido_aprovado()
    assert acao("pedro.santos@empresa.pt", id_pedido, "entregar").json()["codigo_regra"] == "RNG01"


def test_nao_se_assume_um_pedido_por_aprovar(bd_teste):
    id_pedido = pedir(sessao_de("ana.silva@empresa.pt"), "SW004").json()["id_pedido"]
    assert acao("pedro.santos@empresa.pt", id_pedido, "assumir").json()["codigo_regra"] == "RNG01"


def test_o_pedido_de_um_tecnico_e_entregue_por_outro_tecnico(bd_teste):
    id_pedido = pedir(sessao_de("pedro.santos@empresa.pt"), "SW004").json()["id_pedido"]
    resposta = acao("pedro.santos@empresa.pt", id_pedido, "assumir")
    assert resposta.json()["codigo_regra"] == "RNG02"
    assert acao("tecnico@empresa.pt", id_pedido, "assumir").status_code == 200
    assert acao("tecnico@empresa.pt", id_pedido, "entregar").status_code == 200


def test_rnf02_colaborador_nao_assume(bd_teste):
    id_pedido = pedido_aprovado()
    assert acao("bruno.lopes@empresa.pt", id_pedido, "assumir").status_code == 403


# --- Rejeitar na entrega ---


def test_tecnico_rejeita_com_motivo(consultar):
    id_pedido = pedido_aprovado()
    acao("pedro.santos@empresa.pt", id_pedido, "assumir")
    resposta = acao("pedro.santos@empresa.pt", id_pedido, "rejeitar", {"id_motivo_recusa": "M23", "comentario": "Versão sem suporte."})
    assert resposta.json() == {"id_pedido": id_pedido, "estado": "Rejeitado"}
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[2], linha[3], linha[6], linha[7]) == ("M23", "U030", "Versão sem suporte.", "Rejeitado")


def test_rejeitar_na_entrega_exige_motivo_de_rejeicao(bd_teste):
    id_pedido = pedido_aprovado()
    resposta = acao("pedro.santos@empresa.pt", id_pedido, "rejeitar", {"id_motivo_recusa": "M11"})
    assert resposta.json()["codigo_regra"] == "RNG03"


# --- Concorrência ---


def test_entregas_em_simultaneo_nunca_dao_a_mesma_chave(bd_teste, consultar):
    # O Power BI tem 4 chaves livres; 6 pedidos aprovados e assumidos são entregues ao mesmo tempo.
    pessoas = ["U002", "U003", "U004", "U010", "U011", "U101"]
    pedidos = []
    for pessoa in pessoas:
        id_pedido = servicos.pedir_chave(pessoa, "SW003", "Teste.")["id_pedido"]
        servicos.aprovar_pedido(id_pedido, MARTA)
        servicos.assumir_pedido(id_pedido, PEDRO)
        pedidos.append(id_pedido)

    def entregar(id_pedido):
        try:
            return servicos.entregar_pedido(id_pedido, PEDRO)["estado"]
        except RegraVioladaErro as erro:
            return erro.codigo_regra

    with ThreadPoolExecutor(max_workers=len(pedidos)) as executor:
        resultados = sorted(executor.map(entregar, pedidos))
    assert resultados == ["Concluído"] * 4 + ["RNG05"] * 2
    entregues = consultar(
        "SELECT id_licenca FROM v_pedido_atual WHERE id_pedido = ANY(%s) AND estado = 'Concluído'", (pedidos,)
    )
    assert len(set(entregues)) == 4


def test_dois_tecnicos_ao_mesmo_tempo_so_um_assume(bd_teste):
    id_pedido = pedido_aprovado()

    def assumir_como(tecnico):
        try:
            return servicos.assumir_pedido(id_pedido, tecnico)["estado"]
        except RegraVioladaErro as erro:
            return erro.codigo_regra

    with ThreadPoolExecutor(max_workers=2) as executor:
        assert sorted(executor.map(assumir_como, [PEDRO, TECNICO_TESTE])) == ["Em execução", "RNG01"]
