"""Testes da autenticação via API (UC01, RF01, RNG07, RNF01, RNF02)."""

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.main import app
from app.seguranca import so_admin


def entrar(cliente: TestClient, email: str, palavra_passe: str = "Demo1234!"):
    """Faz login e devolve a resposta (o cliente guarda o cookie da sessão)."""
    return cliente.post("/api/auth/login", json={"email": email, "palavra_passe": palavra_passe})


def test_uc01_login_certo_abre_sessao_com_cookie_seguro(bd_teste):
    cliente = TestClient(app)
    resposta = entrar(cliente, "ana.silva@empresa.pt")
    assert resposta.status_code == 200
    assert resposta.json()["perfil"] == "Colaborador"
    cookie = resposta.headers["set-cookie"]
    assert cookie.startswith("sessao=")
    assert "HttpOnly" in cookie
    assert "SameSite=strict" in cookie


def test_uc01_email_com_maiusculas_e_espacos_tambem_entra(bd_teste):
    resposta = entrar(TestClient(app), "  Ana.Silva@Empresa.pt ")
    assert resposta.status_code == 200


def test_uc01_palavra_passe_errada_da_mensagem_generica(bd_teste):
    resposta = entrar(TestClient(app), "ana.silva@empresa.pt", "errada")
    assert resposta.status_code == 401
    assert resposta.json() == {"mensagem": "Email ou palavra-passe incorretos."}


def test_uc01_email_desconhecido_da_a_mesma_mensagem_generica(bd_teste):
    resposta = entrar(TestClient(app), "ninguem@empresa.pt")
    assert resposta.status_code == 401
    assert resposta.json() == {"mensagem": "Email ou palavra-passe incorretos."}


def test_rng07_email_de_outro_dominio_e_recusado(bd_teste):
    resposta = entrar(TestClient(app), "ana@gmail.com")
    assert resposta.status_code == 409
    assert resposta.json() == {
        "codigo_regra": "RNG07",
        "mensagem": "Use o email da empresa (@empresa.pt).",
    }


def test_login_sem_campos_da_400(bd_teste):
    resposta = TestClient(app).post("/api/auth/login", json={"email": "ana.silva@empresa.pt"})
    assert resposta.status_code == 400


def test_rnf01_rota_protegida_sem_sessao_da_401(bd_teste):
    assert TestClient(app).get("/api/auth/eu").status_code == 401


def test_rnf01_cookie_falsificado_da_401(bd_teste):
    cliente = TestClient(app, cookies={"sessao": "isto.nao.e-um-jwt"})
    assert cliente.get("/api/auth/eu").status_code == 401


def test_eu_devolve_o_utilizador_da_sessao(bd_teste):
    cliente = TestClient(app)
    entrar(cliente, "marta.pinto@empresa.pt")
    resposta = cliente.get("/api/auth/eu")
    assert resposta.status_code == 200
    assert resposta.json() == {
        "id_utilizador": "U040",
        "nome": "Marta Pinto",
        "email": "marta.pinto@empresa.pt",
        "perfil": "Administrador",
        "e_responsavel": False,
    }


def test_eu_diz_se_o_utilizador_e_responsavel_de_alguem(bd_teste):
    cliente = TestClient(app)
    entrar(cliente, "rui.costa@empresa.pt")
    assert cliente.get("/api/auth/eu").json()["e_responsavel"] is True


def test_logout_fecha_a_sessao(bd_teste):
    cliente = TestClient(app)
    entrar(cliente, "ana.silva@empresa.pt")
    assert cliente.post("/api/auth/logout").status_code == 200
    assert cliente.get("/api/auth/eu").status_code == 401


# --- RNF02: as rotas de administração verificam o perfil no backend ---
# As rotas de admin só chegam na Fase 3; aqui testa-se a dependência so_admin numa app mínima.

app_admin = FastAPI()


@app_admin.get("/so-admin")
def rota_so_admin(utilizador: dict = Depends(so_admin)) -> dict:
    return {"ok": True}


def cliente_admin_com_sessao_de(email: str) -> TestClient:
    """Entra na app principal e usa o mesmo cookie na app mínima."""
    cliente = TestClient(app)
    entrar(cliente, email)
    return TestClient(app_admin, cookies={"sessao": cliente.cookies["sessao"]})


def test_rnf02_colaborador_numa_rota_de_admin_da_403(bd_teste):
    resposta = cliente_admin_com_sessao_de("ana.silva@empresa.pt").get("/so-admin")
    assert resposta.status_code == 403


def test_rnf02_administrador_entra_na_rota_de_admin(bd_teste):
    resposta = cliente_admin_com_sessao_de("marta.pinto@empresa.pt").get("/so-admin")
    assert resposta.status_code == 200


# --- Contas de teste (admin, responsável, colaborador e técnico) ---


def test_contas_de_teste_entram_e_tem_a_hierarquia_certa(bd_teste):
    perfis = {}
    for email in ["admin", "responsavel", "colaborador", "tecnico"]:
        cliente = TestClient(app)
        assert entrar(cliente, f"{email}@empresa.pt").status_code == 200
        perfis[email] = cliente.get("/api/auth/eu").json()
    assert [perfis[e]["perfil"] for e in ["admin", "responsavel", "colaborador", "tecnico"]] == [
        "Administrador", "Colaborador", "Colaborador", "Técnico",
    ]
    assert perfis["responsavel"]["e_responsavel"] is True


def test_pedido_do_colaborador_de_teste_vai_para_o_responsavel_de_teste(bd_teste):
    cliente = TestClient(app)
    entrar(cliente, "colaborador@empresa.pt")
    resposta = cliente.post("/api/pedidos", json={"id_software": "SW004", "justificacao": "Teste."})
    assert resposta.json()["aprovador"] == "Responsável Teste"

