"""Cria a aplicação FastAPI e regista as rotas (camada de lógica: HTTP).

A documentação automática da API fica em /api/docs. Todas as rotas começam por /api,
porque o nginx do frontend encaminha /api para este backend.

Formato dos erros, sempre sem detalhes internos:
- 400, 401, 403, 404 → {"mensagem": "..."}
- 409 (regra de negócio) → {"codigo_regra": "...", "mensagem": "..."}
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app import bd
from app.regras import RegraVioladaErro
from app.rotas import admin, aprovacoes, auth, entregas, pedidos, software

app = FastAPI(
    title="enableIT API",
    description="Key Controller: gestão de chaves de licenças de software (Grupo 2).",
    version="0.5.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)

app.include_router(auth.router)
app.include_router(software.router)
app.include_router(pedidos.router)
app.include_router(aprovacoes.router)
app.include_router(entregas.router)
app.include_router(admin.router)


@app.exception_handler(RegraVioladaErro)
def erro_de_regra(pedido: Request, erro: RegraVioladaErro) -> JSONResponse:
    """Uma regra de negócio recusou o pedido: 409 com o código da regra."""
    return JSONResponse(status_code=409, content={"codigo_regra": erro.codigo_regra, "mensagem": erro.mensagem})


@app.exception_handler(RequestValidationError)
def erro_de_validacao(pedido: Request, erro: RequestValidationError) -> JSONResponse:
    """Os dados enviados não passaram na validação do Pydantic (RNF04): 400."""
    return JSONResponse(status_code=400, content={"mensagem": "Dados inválidos. Confirme os campos obrigatórios."})


@app.exception_handler(HTTPException)
def erro_http(pedido: Request, erro: HTTPException) -> JSONResponse:
    """Erros HTTP (401, 403, 404...) no formato {"mensagem": "..."}."""
    return JSONResponse(status_code=erro.status_code, content={"mensagem": erro.detail})


@app.get(
    "/api/saude",
    summary="Saúde da API",
    description=(
        "Diz se a API e a base de dados respondem. Não exige sessão. "
        'Devolve 200 com {"estado": "ok"}, ou 503 com {"estado": "erro"} '
        "se a base de dados não responder."
    ),
    tags=["saúde"],
)
def saude() -> JSONResponse:
    """Verifica a API e a base de dados.

    Returns:
        200 com {"estado": "ok"} se a base de dados responder;
        503 com {"estado": "erro"} se não responder (sem detalhes internos).
    """
    if bd.base_dados_responde():
        return JSONResponse(status_code=200, content={"estado": "ok"})
    return JSONResponse(status_code=503, content={"estado": "erro"})
