"""O guião de demonstração completo, passo a passo, via API (ver docs/sobre-o-projeto.md).

É o mesmo percurso que se mostra na apresentação. Se este teste passar, a demonstração funciona.
"""

from fastapi.testclient import TestClient

from app.main import app
from tests.test_api_pedidos import pedir, sessao_de


def chaves_ativas(cliente: TestClient) -> list[str]:
    """Software das chaves ativas (com código) do utilizador da sessão."""
    return sorted(p["software"] for p in cliente.get("/api/pedidos/meus").json() if p["codigo"])


def test_guiao_de_demonstracao_completo(bd_teste):
    # 1. A Ana entra. Tem 2 chaves ativas.
    ana = sessao_de("ana.silva@empresa.pt")
    assert chaves_ativas(ana) == ["Adobe Acrobat Pro", "Power BI Pro"]

    # 2. Pede o Visual Studio: fica à espera do Rui.
    pedido_vs = pedir(ana, "SW004").json()
    assert (pedido_vs["estado"], pedido_vs["aprovador"]) == ("Pendente de aprovação", "Rui Costa")

    # 3. O ecrã mostra o Visual Studio como «já pedido»; se o pedisse outra vez, a API recusava.
    por_id = {s["id_software"]: s for s in ana.get("/api/software").json()}
    assert por_id["SW004"]["em_aberto"] == "pedido"
    assert pedir(ana, "SW004").json()["codigo_regra"] == "RNG04"

    # 4. Tenta entrar com um email de fora da empresa.
    resposta = TestClient(app).post("/api/auth/login", json={"email": "ana@gmail.com", "palavra_passe": "Demo1234!"})
    assert resposta.json()["codigo_regra"] == "RNG07"

    # 5. O Rui aprova o Visual Studio; a Ana passa a ter o código.
    rui = sessao_de("rui.costa@empresa.pt")
    assert rui.post(f"/api/aprovacoes/{pedido_vs['id_pedido']}/aprovar").status_code == 200
    assert "Visual Studio Professional" in chaves_ativas(ana)

    # 6. A Marta vê nos registos a aprovação do Rui, abre a ficha da Ana e revoga o Acrobat.
    marta = sessao_de("marta.pinto@empresa.pt")
    aprovacoes = marta.get("/api/admin/registos?id_utilizador=U001&estado=Concluído").json()["registos"]
    assert (aprovacoes[0]["software"], aprovacoes[0]["autor"]) == ("Visual Studio Professional", "Rui Costa")
    ficha = marta.get("/api/admin/utilizadores/U001").json()
    acrobat = next(p for p in ficha["pedidos"] if p["software"] == "Adobe Acrobat Pro")
    assert marta.post(f"/api/admin/pedidos/{acrobat['id_pedido']}/revogar", json={"id_motivo_recusa": "M11"}).status_code == 200
    assert chaves_ativas(ana) == ["Power BI Pro", "Visual Studio Professional"]

    # 7. A Ana pede o PyCharm; o Pedro (técnico) aprova em substituição do Rui.
    pedido_pycharm = pedir(ana, "SW005").json()
    pedro = sessao_de("pedro.santos@empresa.pt")
    pendentes = pedro.get("/api/aprovacoes?todos=true").json()
    assert [p["id_pedido"] for p in pendentes] == [pedido_pycharm["id_pedido"]]
    assert pedro.post(f"/api/aprovacoes/{pedido_pycharm['id_pedido']}/aprovar").status_code == 200
    assert "PyCharm Professional" in chaves_ativas(ana)

    # 8. A Carla pede o SAP GUI e não há chaves.
    carla = sessao_de("carla.mendes@empresa.pt")
    assert pedir(carla, "SW001").json()["codigo_regra"] == "RNG05"

    # 9. A Carla faz 3 pedidos, que ficam à espera; o 4.º é recusado pelo limite.
    for id_software in ["SW002", "SW003", "SW004"]:
        assert pedir(carla, id_software).json()["estado"] == "Pendente de aprovação"
    assert pedir(carla, "SW005").json()["codigo_regra"] == "RNG06"

    # 10. A Helena (topo) pede o Power BI e recebe o código logo.
    assert pedir(sessao_de("helena.reis@empresa.pt"), "SW003").json()["codigo"] is not None
