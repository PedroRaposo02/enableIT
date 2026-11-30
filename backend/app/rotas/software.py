"""Rota da lista de software (camada de lógica: HTTP), UC02 passo 2."""

from fastapi import APIRouter, Depends

from app import seguranca, servicos

router = APIRouter(prefix="/api/software", tags=["software"])


@router.get(
    "",
    summary="Software disponível",
    description=(
        "Lista o software com `disponivel = true`. `em_aberto` é «tem» ou «pedido» se o utilizador "
        "já tiver a chave ou já a tiver pedido (RNG04). Não mostra quantas chaves livres há (é só para "
        "administradores, em /api/admin/software). Se `requer_licenca` for false, o ecrã mostra "
        "«não precisa de chave» (RNG09). Exige sessão."
    ),
)
def listar_software(utilizador: dict = Depends(seguranca.utilizador_atual)) -> list[dict]:
    """Devolve o software que aparece no ecrã «Pedir chave»."""
    return servicos.listar_software(utilizador["id_utilizador"])
