"""Cria a aplicação FastAPI e regista as rotas (camada de lógica: HTTP).

A documentação automática da API fica em /api/docs. Todas as rotas começam por /api,
porque o nginx do frontend encaminha /api para este backend.
"""

from fastapi import FastAPI
from fastapi.responses import JSONResponse

from app import bd

app = FastAPI(
    title="enableIT API",
    description="Key Controller: gestão de chaves de licenças de software (Grupo 2).",
    version="0.1.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)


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
