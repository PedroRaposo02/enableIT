"""Testes da rota GET /api/saude (camada de lógica: HTTP).

Correm dentro do contentor do backend, com a base de dados do Compose ligada.
"""

from fastapi.testclient import TestClient

from app import bd
from app.main import app

cliente = TestClient(app)


def test_saude_responde_ok_quando_a_base_de_dados_responde():
    resposta = cliente.get("/api/saude")
    assert resposta.status_code == 200
    assert resposta.json() == {"estado": "ok"}


def test_saude_responde_503_sem_detalhes_quando_a_base_de_dados_falha(monkeypatch):
    # Simula a base de dados em baixo, sem a desligar a sério.
    monkeypatch.setattr(bd, "base_dados_responde", lambda: False)
    resposta = cliente.get("/api/saude")
    assert resposta.status_code == 503
    assert resposta.json() == {"estado": "erro"}
