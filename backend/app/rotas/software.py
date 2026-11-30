"""Rota da lista de software (camada de lógica: HTTP), UC02 passo 2."""

from fastapi import APIRouter, Depends

from app import seguranca, servicos

router = APIRouter(prefix="/api/software", tags=["software"])


@router.get(
    "",
    summary="Software disponível",
    description=(
        "Lista o software com `disponivel = true`, com o número de chaves livres de cada um. "
        "Se `requer_licenca` for false, o ecrã mostra «não precisa de chave» (RNG09). Exige sessão."
    ),
)
def listar_software(utilizador: dict = Depends(seguranca.utilizador_atual)) -> list[dict]:
    """Devolve o software que aparece no ecrã «Pedir chave»."""
    return servicos.listar_software()
