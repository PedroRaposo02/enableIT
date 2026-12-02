"""Rotas das entregas (camada de lógica: HTTP): o técnico assume e entrega os pedidos aprovados.

Só técnicos e administradores (403 aos outros). Ninguém trata os seus próprios pedidos (RNG02).
"""

from fastapi import APIRouter, Depends

from app import seguranca, servicos
from app.modelos import DadosRejeicao

router = APIRouter(prefix="/api/entregas", tags=["entregas"])


@router.get(
    "",
    summary="Pedidos para entregar",
    description=(
        "Pedidos «Aprovado» (por assumir) e «Em execução», do mais antigo para o mais recente, com as "
        "chaves livres de cada programa. Só técnicos e administradores."
    ),
)
def listar(utilizador: dict = Depends(seguranca.utilizador_atual)) -> list[dict]:
    """Lista os pedidos que os técnicos têm de tratar."""
    return servicos.listar_entregas(utilizador)


@router.post(
    "/{id_pedido}/assumir",
    summary="Assumir pedido",
    description="O técnico assume um pedido «Aprovado»: passa a «Em execução», com ele como técnico.",
)
def assumir(id_pedido: int, utilizador: dict = Depends(seguranca.utilizador_atual)) -> dict:
    """Assume o pedido."""
    return servicos.assumir_pedido(id_pedido, utilizador)


@router.post(
    "/{id_pedido}/entregar",
    summary="Entregar chave (ou marcar como instalado)",
    description=(
        "Só quem assumiu o pedido (ou um admin). Dá a chave livre com o número mais baixo (RNG05) e o pedido "
        "fica «Concluído»; nos programas sem chave, marca como instalado. Sem chaves livres, o pedido fica "
        "«Rejeitado» (M03) e a resposta é 409."
    ),
)
def entregar(id_pedido: int, utilizador: dict = Depends(seguranca.utilizador_atual)) -> dict:
    """Entrega a chave ao colaborador."""
    return servicos.entregar_pedido(id_pedido, utilizador)


@router.post(
    "/{id_pedido}/rejeitar",
    summary="Rejeitar na entrega",
    description="O técnico rejeita um pedido aprovado ou em execução, com um motivo de rejeição (RNG03).",
)
def rejeitar(id_pedido: int, dados: DadosRejeicao, utilizador: dict = Depends(seguranca.utilizador_atual)) -> dict:
    """Rejeita o pedido."""
    return servicos.rejeitar_na_entrega(id_pedido, utilizador, dados.id_motivo_recusa, dados.comentario)
