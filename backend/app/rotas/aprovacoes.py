"""Rotas das aprovações (camada de lógica: HTTP): aprovar e rejeitar pedidos (UC04)."""

from fastapi import APIRouter, Depends

from app import seguranca, servicos
from app.modelos import DadosRejeicao

router = APIRouter(prefix="/api/aprovacoes", tags=["aprovações"])


@router.get(
    "",
    summary="Pedidos à espera de aprovação",
    description=(
        "UC04. Devolve os pedidos pendentes em que o utilizador da sessão é o responsável. "
        "Com `todos=true` (só técnicos e administradores, 403 aos outros) devolve todos os pendentes, "
        "para poderem decidir como substitutos. Os pedidos do próprio utilizador nunca aparecem (RNG02)."
    ),
)
def listar(todos: bool = False, utilizador: dict = Depends(seguranca.utilizador_atual)) -> list[dict]:
    """Lista os pedidos que o utilizador pode decidir."""
    return servicos.listar_aprovacoes(utilizador, todos)


@router.get(
    "/motivos",
    summary="Motivos de rejeição",
    description="Os motivos que se podem escolher ao rejeitar um pedido (RNG03).",
)
def motivos(utilizador: dict = Depends(seguranca.utilizador_atual)) -> list[dict]:
    """Lista os motivos de rejeição."""
    return servicos.listar_motivos_de_rejeicao()


@router.post(
    "/{id_pedido}/aprovar",
    summary="Aprovar pedido",
    description=(
        "UC04 (RNG01, RNG02). Só o responsável do pedido, um técnico ou um administrador (403 aos outros); "
        "ninguém aprova os seus próprios pedidos (409 RNG02). As regras do pedido voltam a ser aplicadas "
        "e a chave é entregue logo; se uma falhar, o pedido fica «Rejeitado» e a resposta é 409."
    ),
)
def aprovar(id_pedido: int, utilizador: dict = Depends(seguranca.utilizador_atual)) -> dict:
    """Aprova o pedido e entrega a chave ao colaborador."""
    return servicos.aprovar_pedido(id_pedido, utilizador)


@router.post(
    "/{id_pedido}/rejeitar",
    summary="Rejeitar pedido",
    description=(
        "UC04 (RNG02, RNG03). Recebe `{id_motivo_recusa, comentario?}`. O motivo tem de ser um "
        "motivo de rejeição (409 RNG03 se não for). O pedido fica fechado como «Rejeitado»."
    ),
)
def rejeitar(id_pedido: int, dados: DadosRejeicao, utilizador: dict = Depends(seguranca.utilizador_atual)) -> dict:
    """Rejeita o pedido com o motivo escolhido."""
    return servicos.rejeitar_pedido(id_pedido, utilizador, dados.id_motivo_recusa, dados.comentario)
