"""Segurança (camada de lógica): palavras-passe, token da sessão e perfil.

- As palavras-passe só se guardam em hash bcrypt (RF01).
- A sessão é um JWT assinado com JWT_SEGREDO, guardado no cookie `sessao` (8 horas).
- `utilizador_atual` e `so_admin` são dependências do FastAPI: as rotas pedem-nas
  para exigir sessão (RNF01) e perfil de administrador (RNF02).
"""

from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Cookie, HTTPException

from app import config

NOME_COOKIE = "sessao"
DURACAO_SESSAO = timedelta(hours=8)


def verificar_palavra_passe(palavra_passe: str, hash_guardado: str) -> bool:
    """Confirma se a palavra-passe corresponde ao hash bcrypt guardado.

    Args:
        palavra_passe: a palavra-passe escrita no login.
        hash_guardado: o valor de dim_utilizador.palavra_passe_hash.

    Returns:
        True se corresponder, False caso contrário.
    """
    return bcrypt.checkpw(palavra_passe.encode("utf-8"), hash_guardado.encode("utf-8"))


def criar_token(utilizador: dict) -> str:
    """Cria o JWT da sessão com os dados do utilizador que a aplicação precisa.

    Args:
        utilizador: linha da dim_utilizador (id_utilizador, nome, email, perfil, e_responsavel).

    Returns:
        O token assinado, para ir no cookie `sessao`.
    """
    dados = {
        "sub": utilizador["id_utilizador"],
        "nome": utilizador["nome"],
        "email": utilizador["email"],
        "perfil": utilizador["perfil"],
        "e_responsavel": utilizador["e_responsavel"],
        "exp": datetime.now(timezone.utc) + DURACAO_SESSAO,
    }
    return jwt.encode(dados, config.JWT_SEGREDO, algorithm="HS256")


def utilizador_atual(sessao: str | None = Cookie(default=None)) -> dict:
    """Dependência FastAPI: devolve o utilizador da sessão (RNF01).

    Args:
        sessao: o valor do cookie `sessao` (o FastAPI lê-o do pedido).

    Returns:
        Dicionário com id_utilizador, nome, email, perfil e e_responsavel (se tem alguém a seu cargo).

    Raises:
        HTTPException 401: se não houver sessão, ou se o token for inválido ou tiver expirado.
    """
    if not sessao:
        raise HTTPException(status_code=401, detail="Tem de entrar na aplicação.")
    try:
        dados = jwt.decode(sessao, config.JWT_SEGREDO, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="A sessão expirou. Entre outra vez.")
    return {
        "id_utilizador": dados["sub"],
        "nome": dados["nome"],
        "email": dados["email"],
        "perfil": dados["perfil"],
        "e_responsavel": dados["e_responsavel"],
    }


def so_admin(sessao: str | None = Cookie(default=None)) -> dict:
    """Dependência FastAPI: só deixa passar administradores (RNF02).

    Returns:
        O utilizador da sessão, se for administrador.

    Raises:
        HTTPException 401: sem sessão válida.
        HTTPException 403: se o perfil não for Administrador.
    """
    utilizador = utilizador_atual(sessao)
    if utilizador["perfil"] != "Administrador":
        raise HTTPException(status_code=403, detail="Só os administradores podem fazer isto.")
    return utilizador
