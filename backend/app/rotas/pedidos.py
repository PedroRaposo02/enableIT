"""Rotas dos pedidos do colaborador (camada de lógica: HTTP): pedir chave e consultar (UC02, UC03)."""

from fastapi import APIRouter, Depends

from app import seguranca, servicos
from app.modelos import DadosPedidoChave

router = APIRouter(prefix="/api/pedidos", tags=["pedidos"])


@router.post(
    "",
    status_code=201,
    summary="Pedir chave",
    description=(
        "UC02. Aplica as regras por esta ordem: RNG09 → RNG04 → RNG06. Se passarem e o colaborador tiver "
        "responsável, o pedido fica «Pendente de aprovação» (RNG01) e a resposta traz o nome do aprovador. "
        "Sem responsável, ou se quem pede for técnico, fica logo «Aprovado» e vai para os técnicos. "
        "Não diz nada sobre chaves livres. Se uma regra falhar, grava o pedido como «Rejeitado» com o "
        "motivo e responde 409 com `{codigo_regra, mensagem}`. Software e justificação são obrigatórios (RNF04)."
    ),
)
def pedir_chave(dados: DadosPedidoChave, utilizador: dict = Depends(seguranca.utilizador_atual)) -> dict:
    """Pede uma chave em nome do utilizador da sessão."""
    return servicos.pedir_chave(utilizador["id_utilizador"], dados.id_software, dados.justificacao)


@router.get(
    "/meus",
    summary="As minhas chaves",
    description=(
        "UC03. Estado atual de cada pedido do utilizador da sessão, do mais recente para o mais antigo. "
        "O código da chave só vem enquanto a chave está ativa."
    ),
)
def meus_pedidos(utilizador: dict = Depends(seguranca.utilizador_atual)) -> list[dict]:
    """Devolve os pedidos do utilizador da sessão."""
    return servicos.listar_meus_pedidos(utilizador["id_utilizador"])


@router.get(
    "/{id_pedido}/historico",
    summary="Histórico de um pedido",
    description="UC03. Todas as linhas do pedido na fact_pedido. Só para o dono do pedido ou um administrador (403 aos outros).",
)
def historico(id_pedido: int, utilizador: dict = Depends(seguranca.utilizador_atual)) -> list[dict]:
    """Devolve o histórico do pedido."""
    return servicos.obter_historico(id_pedido, utilizador)
