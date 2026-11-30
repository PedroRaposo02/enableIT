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


def verificar_sem_chave_ativa_do_software(softwares_com_chave_ativa: list[str], id_software: str) -> None:
    """RNG04: um colaborador não pode ter duas chaves ativas do mesmo software.

    Args:
        softwares_com_chave_ativa: ids do software de que o colaborador já tem chave ativa.
        id_software: software pedido agora.

    Raises:
        RegraVioladaErro: com o motivo M02, se já tiver uma chave ativa deste software.
    """
    if id_software in softwares_com_chave_ativa:
        raise RegraVioladaErro("RNG04", "M02", "Já tem uma chave ativa para este software.")


def verificar_limite_chaves(chaves_ativas: int, maximo: int) -> None:
    """RNG06: limite de chaves ativas por colaborador.

    Args:
        chaves_ativas: quantas chaves ativas o colaborador tem agora.
        maximo: o limite (MAX_CHAVES_ATIVAS, por omissão 3).

    Raises:
        RegraVioladaErro: com o motivo M01, se já tiver o máximo de chaves ativas.
    """
    if chaves_ativas >= maximo:
        raise RegraVioladaErro(
            "RNG06", "M01", f"Atingiu o limite de {maximo} chaves ativas."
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
