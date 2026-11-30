"""Regras de negócio do enableIT (camada de lógica), uma função por regra.

São funções puras: recebem os dados já lidos da base de dados e decidem.
Não fazem SQL nem HTTP, por isso testam-se sem base de dados (tests/test_regras.py).
Quando uma regra falha, levantam `RegraVioladaErro`; a API transforma-o num 409.
"""

from datetime import date


class RegraVioladaErro(Exception):
    """Uma regra de negócio não deixou continuar.

    Attributes:
        codigo_regra: código da regra (ex.: "RNG06").
        id_motivo_recusa: motivo a gravar na fact_pedido (ex.: "M01"), ou None se não se grava.
        mensagem: texto para mostrar ao utilizador.
    """

    def __init__(self, codigo_regra: str, id_motivo_recusa: str | None, mensagem: str):
        super().__init__(mensagem)
        self.codigo_regra = codigo_regra
        self.id_motivo_recusa = id_motivo_recusa
        self.mensagem = mensagem


def verificar_email_da_empresa(email: str, dominio: str) -> None:
    """RNG07: só entra quem tem email da empresa.

    Args:
        email: email escrito no login, já em minúsculas.
        dominio: domínio da empresa (ex.: "empresa.pt").

    Raises:
        RegraVioladaErro: se o email não terminar em "@<dominio>".
    """
    # Compara com «@» incluído, para «x@falsaempresa.pt» não passar.
    if not email.endswith("@" + dominio):
        raise RegraVioladaErro("RNG07", None, f"Use o email da empresa (@{dominio}).")


def verificar_software_pedivel(software: dict) -> None:
    """RNG09: só se pedem chaves de software disponível e que precisa de licença.

    Args:
        software: linha da dim_software, com "disponivel" e "requer_licenca".

    Raises:
        RegraVioladaErro: com o motivo M04, se o software não estiver disponível ou não precisar de chave.
    """
    if not software["disponivel"] or not software["requer_licenca"]:
        raise RegraVioladaErro(
            "RNG09", "M04", "Este software não está disponível ou não precisa de chave."
        )


def verificar_sem_pedido_em_aberto_do_software(softwares_em_aberto: list[str], id_software: str) -> None:
    """RNG04: um só pedido em aberto por software (à espera de aprovação ou com a chave ativa).

    Args:
        softwares_em_aberto: ids do software de que o colaborador tem um pedido em aberto.
        id_software: software pedido agora.

    Raises:
        RegraVioladaErro: com o motivo M02, se já tiver um pedido em aberto deste software.
    """
    if id_software in softwares_em_aberto:
        raise RegraVioladaErro(
            "RNG04", "M02", "Já tem uma chave ativa ou um pedido à espera de aprovação para este software."
        )


def verificar_limite_pedidos_pendentes(pedidos_pendentes: int, maximo: int) -> None:
    """RNG06: limite de pedidos à espera de aprovação por colaborador.

    As chaves ativas não têm limite: o que se limita são os pedidos novos em espera.

    Args:
        pedidos_pendentes: quantos pedidos do colaborador estão à espera de aprovação.
        maximo: o limite (MAX_PEDIDOS_PENDENTES, por omissão 3).

    Raises:
        RegraVioladaErro: com o motivo M01, se já tiver chegado ao limite.
    """
    if pedidos_pendentes >= maximo:
        raise RegraVioladaErro(
            "RNG06", "M01",
            f"Já tem {maximo} pedidos à espera de aprovação. Espere que sejam decididos para pedir mais.",
        )


def escolher_licenca_livre(licencas_livres: list[dict], hoje: date) -> dict:
    """RNG05: só se entrega uma chave Ativa, dentro da validade e livre.

    Args:
        licencas_livres: licenças do software que não estão em uso, com
            "id_licenca", "estado" e "data_fim_validade".
        hoje: a data de hoje (vem de fora, para a função ser pura e fácil de testar).

    Returns:
        A licença válida com o id_licenca mais baixo (UC02, passo 5).

    Raises:
        RegraVioladaErro: com o motivo M03, se não houver nenhuma licença válida.
    """
    validas = [
        licenca
        for licenca in licencas_livres
        if licenca["estado"] == "Ativa" and licenca["data_fim_validade"] >= hoje
    ]
    if not validas:
        raise RegraVioladaErro("RNG05", "M03", "Não há chaves disponíveis para este software.")
    return min(validas, key=lambda licenca: licenca["id_licenca"])


# --- Aprovação (UC04) ---

# RNG03: categorias de motivos que servem para rejeitar um pedido.
CATEGORIAS_DE_REJEICAO = ("Sem justificação", "Alternativa existente", "Custo/licenças", "Segurança")

PERFIS_SUBSTITUTOS = ("Técnico", "Administrador")


def precisa_de_aprovacao(colaborador: dict, software: dict) -> bool:
    """RNG01: o pedido fica à espera de aprovação?

    Args:
        colaborador: linha da dim_utilizador, com "id_responsavel".
        software: linha da dim_software, com "requer_aprovacao".

    Returns:
        True se o software precisar de aprovação e o colaborador tiver responsável.
        Quem está no topo da hierarquia (sem responsável) recebe a chave logo.
    """
    return software["requer_aprovacao"] and colaborador["id_responsavel"] is not None


def pode_decidir_pedido(pedido: dict, utilizador: dict) -> bool:
    """UC04: o utilizador pode aprovar ou rejeitar este pedido?

    Pode o responsável do pedido (`id_responsavel`) e, como substitutos, qualquer
    técnico ou administrador (por exemplo, se o responsável não estiver).

    Args:
        pedido: estado atual do pedido, com "id_responsavel".
        utilizador: utilizador da sessão, com "id_utilizador" e "perfil".
    """
    return pedido["id_responsavel"] == utilizador["id_utilizador"] or utilizador["perfil"] in PERFIS_SUBSTITUTOS


def verificar_nao_e_o_proprio_pedido(pedido: dict, utilizador: dict) -> None:
    """RNG02: ninguém aprova nem rejeita os seus próprios pedidos.

    Raises:
        RegraVioladaErro: se o pedido for do próprio utilizador.
    """
    if pedido["id_colaborador"] == utilizador["id_utilizador"]:
        raise RegraVioladaErro("RNG02", None, "Não pode aprovar nem rejeitar os seus próprios pedidos.")


def verificar_pedido_pendente(pedido: dict) -> None:
    """RNG01: só se decide um pedido que está à espera de aprovação.

    Raises:
        RegraVioladaErro: se o pedido já foi aprovado, rejeitado ou revogado.
    """
    if pedido["estado"] != "Pendente de aprovação":
        raise RegraVioladaErro("RNG01", None, "Este pedido já não está à espera de aprovação.")


def verificar_motivo_de_rejeicao(motivo: dict | None) -> None:
    """RNG03: um pedido rejeitado tem de ter um motivo de rejeição.

    Args:
        motivo: linha da dim_motivo_recusa escolhida, ou None se não existir.

    Raises:
        RegraVioladaErro: se o motivo não existir ou for de outra categoria
            (os automáticos e os de revogação não servem para rejeitar).
    """
    if motivo is None or motivo["categoria"] not in CATEGORIAS_DE_REJEICAO:
        raise RegraVioladaErro("RNG03", None, "Escolha um motivo de rejeição da lista.")


# --- Revogação (UC11) ---


def verificar_chave_revogavel(pedido: dict) -> None:
    """RNG08: só se revoga um pedido com a chave ativa (estado «Concluído» e com licença).

    Raises:
        RegraVioladaErro: se o pedido não tiver uma chave ativa (pendente, rejeitado ou já revogado).
    """
    if pedido["estado"] != "Concluído" or pedido["id_licenca"] is None:
        raise RegraVioladaErro("RNG08", None, "Este pedido não tem uma chave ativa para revogar.")


def verificar_motivo_de_revogacao(motivo: dict | None) -> None:
    """RNG08: a revogação exige um motivo da categoria «Revogação».

    Raises:
        RegraVioladaErro: se o motivo não existir ou for de outra categoria.
    """
    if motivo is None or motivo["categoria"] != "Revogação":
        raise RegraVioladaErro("RNG08", None, "Escolha um motivo de revogação da lista.")
