"""Rotas de administração (camada de lógica: HTTP), só para administradores (RNF02).

Consultar utilizadores, software, chaves e registos de atividade (UC08, UC09, UC10)
criar chaves novas (para testar) e revogar chaves (UC11). Todas usam a dependência `so_admin`: os outros perfis recebem 403.
"""

from datetime import date

from fastapi import APIRouter, Depends, Query, status

from app import seguranca, servicos
from app.modelos import DadosNovaLicenca, DadosRevogacao

router = APIRouter(prefix="/api/admin", tags=["administração"])


@router.get("/utilizadores", summary="Utilizadores", description="UC09. Nome, email, departamento, perfil, responsável e n.º de chaves ativas.")
def utilizadores(admin: dict = Depends(seguranca.so_admin)) -> list[dict]:
    """Lista todos os utilizadores."""
    return servicos.listar_utilizadores()


@router.get(
    "/utilizadores/{id_utilizador}",
    summary="Ficha de um utilizador",
    description="Os dados do utilizador e todos os pedidos dele, com o código das chaves ativas. 404 se não existir.",
)
def ficha_utilizador(id_utilizador: str, admin: dict = Depends(seguranca.so_admin)) -> dict:
    """Devolve a ficha do utilizador (para ver e revogar as chaves dele)."""
    return servicos.obter_ficha_utilizador(id_utilizador)


@router.get(
    "/software",
    summary="Software com totais",
    description="UC10. Todo o software (também o indisponível), com o total de chaves, as livres, as em uso, as expiradas e as revogadas.",
)
def software(admin: dict = Depends(seguranca.so_admin)) -> list[dict]:
    """Lista o software com os totais de chaves."""
    return servicos.listar_software_admin()


@router.get(
    "/licencas",
    summary="Chaves",
    description="UC10. Todas as chaves, com o estado, a validade e «em uso por». `id_pedido` é o pedido a revogar.",
)
def licencas(admin: dict = Depends(seguranca.so_admin)) -> list[dict]:
    """Lista todas as chaves."""
    return servicos.listar_licencas()


@router.post(
    "/licencas",
    status_code=status.HTTP_201_CREATED,
    summary="Criar chave",
    description=(
        "UC10, para testar. Recebe `{id_software, codigo, data_fim_validade}`. O id (L0100, L0101...) é gerado "
        "pela base de dados e a chave nasce «Ativa» e livre. 409 se o software não usar chaves, se a validade "
        "já tiver passado ou se o código já existir; 404 se o software não existir."
    ),
)
def criar_licenca(dados: DadosNovaLicenca, admin: dict = Depends(seguranca.so_admin)) -> dict:
    """Cria uma chave nova."""
    return servicos.criar_licenca(dados.id_software, dados.codigo, dados.data_fim_validade)


@router.get(
    "/motivos",
    summary="Motivos de uma categoria",
    description="Por exemplo `?categoria=Revogação`, para a lista do diálogo «Revogar» (RNG08).",
)
def motivos(categoria: str, admin: dict = Depends(seguranca.so_admin)) -> list[dict]:
    """Lista os motivos da categoria pedida."""
    return servicos.listar_motivos(categoria)


@router.get(
    "/registos",
    summary="Registos de atividade",
    description=(
        "UC08 (RF08, RNF03). Linhas da fact_pedido, das mais recentes para as mais antigas, 50 por página. "
        "Filtros opcionais: `id_utilizador` (o colaborador), `id_software`, `estado`, `desde` e `ate` (datas AAAA-MM-DD)."
    ),
)
def registos(
    id_utilizador: str | None = None,
    id_software: str | None = None,
    estado: str | None = None,
    desde: date | None = None,
    ate: date | None = None,
    pagina: int = Query(default=1, ge=1),
    admin: dict = Depends(seguranca.so_admin),
) -> dict:
    """Lista os registos de atividade com os filtros pedidos."""
    filtros = {"id_utilizador": id_utilizador, "id_software": id_software, "estado": estado, "desde": desde, "ate": ate}
    return servicos.listar_registos(filtros, pagina)


@router.post(
    "/pedidos/{id_pedido}/revogar",
    summary="Revogar chave",
    description=(
        "UC11 (RNG08). Recebe `{id_motivo_recusa, comentario?}`; o motivo tem de ser da categoria «Revogação». "
        "Grava uma linha «Revogado» com a licença, e a chave fica «Revogada»: nunca volta a ser entregue. "
        "409 se o pedido não tiver chave ativa."
    ),
)
def revogar(id_pedido: int, dados: DadosRevogacao, admin: dict = Depends(seguranca.so_admin)) -> dict:
    """Revoga a chave do pedido."""
    return servicos.revogar_chave(id_pedido, admin, dados.id_motivo_recusa, dados.comentario)
