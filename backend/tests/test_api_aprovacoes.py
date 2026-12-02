"""Testes da aprovação e rejeição de pedidos via API (UC04, RNG01, RNG02, RNG03)."""

from concurrent.futures import ThreadPoolExecutor

from app import servicos
from app.regras import RegraVioladaErro
from tests.test_api_pedidos import pedir, sessao_de, ultima_linha_do_colaborador

RUI = {"id_utilizador": "U010", "perfil": "Responsável"}
MARTA = {"id_utilizador": "U040", "perfil": "Administrador"}


def pedido_pendente(email: str, id_software: str = "SW004") -> int:
    """Cria um pedido pendente e devolve o número dele."""
    resposta = pedir(sessao_de(email), id_software)
    assert resposta.json()["estado"] == "Pendente de aprovação"
    return resposta.json()["id_pedido"]


def aprovar(email: str, id_pedido: int):
    return sessao_de(email).post(f"/api/aprovacoes/{id_pedido}/aprovar")


def rejeitar(email: str, id_pedido: int, id_motivo: str, comentario: str | None = None):
    return sessao_de(email).post(
        f"/api/aprovacoes/{id_pedido}/rejeitar",
        json={"id_motivo_recusa": id_motivo, "comentario": comentario},
    )


# --- Listar ---


def test_uc04_rui_ve_o_pedido_da_ana_nas_aprovacoes(bd_teste):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    [pedido] = sessao_de("rui.costa@empresa.pt").get("/api/aprovacoes").json()
    assert pedido["id_pedido"] == id_pedido
    assert (pedido["colaborador"], pedido["software"], pedido["aprovador"]) == (
        "Ana Silva", "Visual Studio Professional", "Rui Costa",
    )
    assert pedido["justificacao"] == "Preciso para o trabalho."


def test_uc04_outro_responsavel_nao_ve_o_pedido(bd_teste):
    pedido_pendente("ana.silva@empresa.pt")
    assert sessao_de("sara.nunes@empresa.pt").get("/api/aprovacoes").json() == []


def test_uc04_tecnico_ve_todos_os_pendentes_com_o_filtro(bd_teste):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    pedro = sessao_de("pedro.santos@empresa.pt")
    assert pedro.get("/api/aprovacoes").json() == []
    assert [p["id_pedido"] for p in pedro.get("/api/aprovacoes?todos=true").json()] == [id_pedido]


def test_rnf02_colaborador_nao_pode_ver_todos_os_pendentes(bd_teste):
    assert sessao_de("ana.silva@empresa.pt").get("/api/aprovacoes?todos=true").status_code == 403


def test_motivos_de_rejeicao_sao_so_os_da_rng03(bd_teste):
    motivos = sessao_de("rui.costa@empresa.pt").get("/api/aprovacoes/motivos").json()
    assert [m["id_motivo_recusa"] for m in motivos] == ["M20", "M21", "M22", "M23"]


# --- Aprovar ---


def test_guiao_passo_5_rui_aprova_e_o_pedido_segue_para_os_tecnicos(consultar):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    resposta = aprovar("rui.costa@empresa.pt", id_pedido)
    assert resposta.status_code == 200
    assert resposta.json() == {"id_pedido": id_pedido, "estado": "Aprovado"}
    # O responsável só aprova: não há chave nesta linha.
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[0], linha[1], linha[3], linha[7]) == ("SW004", None, "U010", "Aprovado")
    [mais_recente] = sessao_de("ana.silva@empresa.pt").get("/api/pedidos/meus").json()[:1]
    assert (mais_recente["estado"], mais_recente["codigo"]) == ("Aprovado", None)


def test_tecnico_aprova_como_substituto(consultar):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    assert aprovar("pedro.santos@empresa.pt", id_pedido).status_code == 200
    assert ultima_linha_do_colaborador(consultar, "U001")[3] == "U030"


def test_uc04_colaborador_ou_outro_responsavel_nao_aprova(bd_teste):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    assert aprovar("bruno.lopes@empresa.pt", id_pedido).status_code == 403
    assert aprovar("sara.nunes@empresa.pt", id_pedido).status_code == 403


def test_rng02_pedido_de_um_responsavel_vai_para_o_superior(bd_teste):
    pedido_pendente("rui.costa@empresa.pt")
    [pedido] = sessao_de("helena.reis@empresa.pt").get("/api/aprovacoes").json()
    assert (pedido["colaborador"], pedido["aprovador"]) == ("Rui Costa", "Helena Reis")


def test_rng02_administradora_nao_aprova_o_proprio_pedido(bd_teste):
    id_pedido = pedido_pendente("marta.pinto@empresa.pt")  # vai para a Helena
    resposta = aprovar("marta.pinto@empresa.pt", id_pedido)
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG02"
    assert aprovar("helena.reis@empresa.pt", id_pedido).status_code == 200


def test_rng01_pedido_ja_decidido_nao_se_aprova_outra_vez(bd_teste):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    assert aprovar("rui.costa@empresa.pt", id_pedido).status_code == 200
    resposta = aprovar("marta.pinto@empresa.pt", id_pedido)
    assert resposta.status_code == 409
    assert resposta.json()["codigo_regra"] == "RNG01"


def test_aprovar_pedido_que_nao_existe_da_404(bd_teste):
    assert aprovar("marta.pinto@empresa.pt", 9999).status_code == 404


# --- Rejeitar ---


def test_rng03_rui_rejeita_com_motivo_e_comentario(consultar):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    resposta = rejeitar("rui.costa@empresa.pt", id_pedido, "M21", "Use o VS Code.")
    assert resposta.json() == {"id_pedido": id_pedido, "estado": "Rejeitado"}
    linha = ultima_linha_do_colaborador(consultar, "U001")
    assert (linha[2], linha[3], linha[6], linha[7]) == ("M21", "U010", "Use o VS Code.", "Rejeitado")


def test_rng03_motivo_de_revogacao_ou_inexistente_nao_serve_para_rejeitar(bd_teste):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    for motivo in ["M11", "M01", "M99"]:
        resposta = rejeitar("rui.costa@empresa.pt", id_pedido, motivo)
        assert resposta.status_code == 409
        assert resposta.json()["codigo_regra"] == "RNG03"


def test_rejeitar_sem_permissao_da_403(bd_teste):
    id_pedido = pedido_pendente("ana.silva@empresa.pt")
    assert rejeitar("bruno.lopes@empresa.pt", id_pedido, "M20").status_code == 403


def test_dois_aprovadores_ao_mesmo_tempo_so_um_decide(bd_teste):
    id_pedido = servicos.pedir_chave("U001", "SW004", "Teste.")["id_pedido"]

    def aprovar_como(aprovador):
        try:
            return servicos.aprovar_pedido(id_pedido, aprovador)["estado"]
        except RegraVioladaErro as erro:
            return erro.codigo_regra

    with ThreadPoolExecutor(max_workers=2) as executor:
        assert sorted(executor.map(aprovar_como, [RUI, MARTA])) == ["Aprovado", "RNG01"]
