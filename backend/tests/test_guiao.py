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

    # 5. O Rui aprova; o pedido segue para os técnicos (o Rui não vê a chave).
    rui = sessao_de("rui.costa@empresa.pt")
    assert rui.post(f"/api/aprovacoes/{pedido_vs['id_pedido']}/aprovar").json()["estado"] == "Aprovado"

    # 6. O Pedro (técnico) assume o pedido e entrega a chave; a Ana passa a ter o código.
    pedro = sessao_de("pedro.santos@empresa.pt")
    assert [p["id_pedido"] for p in pedro.get("/api/entregas").json()] == [pedido_vs["id_pedido"]]
    assert pedro.post(f"/api/entregas/{pedido_vs['id_pedido']}/assumir").json()["estado"] == "Em execução"
    assert pedro.post(f"/api/entregas/{pedido_vs['id_pedido']}/entregar").json()["estado"] == "Concluído"
    assert "Visual Studio Professional" in chaves_ativas(ana)

    # 7. A Marta vê nos registos a entrega, abre a ficha da Ana e revoga o Acrobat (fica «Revogada»).
    marta = sessao_de("marta.pinto@empresa.pt")
    concluidos = marta.get("/api/admin/registos?id_utilizador=U001&estado=Concluído").json()["registos"]
    assert (concluidos[0]["software"], concluidos[0]["autor"]) == ("Visual Studio Professional", "Pedro Santos")
    assert marta.post("/api/admin/pedidos/1027/revogar", json={"id_motivo_recusa": "M11"}).status_code == 200
    assert chaves_ativas(ana) == ["Power BI Pro", "Visual Studio Professional"]
    chaves = {l["id_licenca"]: l for l in marta.get("/api/admin/licencas").json()}
    assert chaves["L0020"]["estado"] == "Revogada"

    # 8. A Carla pede o SAP GUI; a Sara aprova; o técnico assume e não há chaves: fica recusado.
    carla = sessao_de("carla.mendes@empresa.pt")
    pedido_sap = pedir(carla, "SW001").json()["id_pedido"]
    sessao_de("sara.nunes@empresa.pt").post(f"/api/aprovacoes/{pedido_sap}/aprovar")
    pedro.post(f"/api/entregas/{pedido_sap}/assumir")
    assert pedro.post(f"/api/entregas/{pedido_sap}/entregar").json()["codigo_regra"] == "RNG05"

    # 9. A Carla faz 3 pedidos, que ficam em curso; o 4.º é recusado pelo limite.
    for id_software in ["SW002", "SW003", "SW004"]:
        assert pedir(carla, id_software).json()["estado"] == "Pendente de aprovação"
    assert pedir(carla, "SW005").json()["codigo_regra"] == "RNG06"

    # 10. A Helena (topo) pede o Power BI: vai logo para os técnicos.
    assert pedir(sessao_de("helena.reis@empresa.pt"), "SW003").json()["estado"] == "Aprovado"
