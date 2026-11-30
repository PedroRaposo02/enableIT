"""Rotas de autenticação (camada de lógica: HTTP): entrar, sair e quem sou eu (UC01)."""

from fastapi import APIRouter, Depends, Response

from app import config, seguranca, servicos
from app.modelos import DadosLogin

router = APIRouter(prefix="/api/auth", tags=["autenticação"])


@router.post(
    "/login",
    summary="Entrar na aplicação",
    description=(
        "UC01 (RF01, RNG07). Recebe o email da empresa e a palavra-passe. Se estiverem certos, "
        "abre a sessão num cookie `sessao` (httpOnly, SameSite=Strict, 8 horas). "
        "Responde 409 (RNG07) se o email não for da empresa e 401 com uma mensagem genérica "
        "se o email ou a palavra-passe estiverem errados."
    ),
)
def login(dados: DadosLogin, resposta: Response) -> dict:
    """Autentica e grava o token da sessão no cookie. Devolve o utilizador."""
    utilizador = servicos.autenticar(dados.email, dados.palavra_passe)
    resposta.set_cookie(
        seguranca.NOME_COOKIE,
        seguranca.criar_token(utilizador),
        max_age=int(seguranca.DURACAO_SESSAO.total_seconds()),
        httponly=True,  # o JavaScript da página não consegue ler o token
        samesite="strict",  # o browser não envia o cookie em pedidos vindos de outros sites
        secure=config.COOKIE_SECURE,  # só por HTTPS, no servidor
    )
    return utilizador


@router.post(
    "/logout",
    summary="Sair da aplicação",
    description="Apaga o cookie da sessão.",
)
def logout(resposta: Response) -> dict:
    """Fecha a sessão apagando o cookie."""
    resposta.delete_cookie(seguranca.NOME_COOKIE, httponly=True, samesite="strict", secure=config.COOKIE_SECURE)
    return {"mensagem": "Sessão terminada."}


@router.get(
    "/eu",
    summary="Utilizador da sessão",
    description="Devolve o id, nome, email, perfil e se tem pessoas a seu cargo (`e_responsavel`). 401 sem sessão.",
)
def eu(utilizador: dict = Depends(seguranca.utilizador_atual)) -> dict:
    """Devolve os dados do utilizador que está no token da sessão."""
    return utilizador
