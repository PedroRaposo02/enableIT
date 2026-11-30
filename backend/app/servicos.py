"""Casos de uso (camada de lógica): leem os dados, decidem com regras.py e gravam.

Cada função abre a sua ligação à base de dados. Tudo o que está dentro de
`with bd.abrir_ligacao()` é uma só transação: no fim faz commit, e se houver
um erro faz rollback.
"""

from datetime import date

from fastapi import HTTPException

from app import bd, config, regras, repositorio, seguranca


def autenticar(email: str, palavra_passe: str) -> dict:
    """UC01: confirma o email e a palavra-passe.

    Args:
        email: email do login, já em minúsculas.
        palavra_passe: palavra-passe escrita.

    Returns:
        O utilizador (id_utilizador, nome, email, perfil), sem o hash.

    Raises:
        RegraVioladaErro: RNG07, se o email não for da empresa.
        HTTPException 401: se o email não existir ou a palavra-passe estiver errada.
            A mensagem é a mesma nos dois casos, para não dizer qual falhou.
    """
    regras.verificar_email_da_empresa(email, config.EMPRESA_DOMINIO)
    with bd.abrir_ligacao() as ligacao:
        utilizador = repositorio.obter_utilizador_por_email(ligacao, email)
    if utilizador is None or not seguranca.verificar_palavra_passe(
        palavra_passe, utilizador.pop("palavra_passe_hash")
    ):
        raise HTTPException(status_code=401, detail="Email ou palavra-passe incorretos.")
    return utilizador


def pedir_chave(id_colaborador: str, id_software: str, justificacao: str) -> dict:
    """UC02: pede uma chave e, se as regras deixarem, entrega-a.

    As regras aplicam-se por esta ordem: RNG09 → RNG04 → RNG06 → RNG05.
    Se uma falhar, grava-se uma linha «Rejeitado» com o motivo e levanta-se o erro.

    Returns:
        {"id_pedido", "codigo"} da chave entregue.

    Raises:
        HTTPException 404: se o software não existir.
        RegraVioladaErro: se uma regra recusar o pedido (a recusa fica gravada).
    """
    with bd.abrir_ligacao() as ligacao:
        # Tranca o colaborador primeiro: os pedidos dele em simultâneo esperam uns pelos outros.
        colaborador = repositorio.trancar_utilizador(ligacao, id_colaborador)
        software = repositorio.obter_software(ligacao, id_software)
        if software is None:
            raise HTTPException(status_code=404, detail="Esse software não existe.")

        linha = {
            "id_colaborador": id_colaborador,
            "id_responsavel": colaborador["id_responsavel"],
            "id_software": id_software,
            "comentario": justificacao,
        }
        try:
            licenca = aplicar_regras_do_pedido(ligacao, id_colaborador, software)
        except regras.RegraVioladaErro as erro:
            # A recusa também fica registada, com o motivo automático, para o administrador a ver.
            repositorio.inserir_pedido_novo(
                ligacao, {**linha, "id_licenca": None, "id_motivo_recusa": erro.id_motivo_recusa, "estado": "Rejeitado"}
            )
            ligacao.commit()
            raise

        id_pedido = repositorio.inserir_pedido_novo(
            ligacao, {**linha, "id_licenca": licenca["id_licenca"], "id_motivo_recusa": None, "estado": "Concluído"}
        )
    return {"id_pedido": id_pedido, "codigo": licenca["codigo"]}


def aplicar_regras_do_pedido(ligacao, id_colaborador: str, software: dict) -> dict:
    """Aplica as regras do UC02 pela ordem do passo 4 e devolve a licença a entregar.

    Raises:
        RegraVioladaErro: a primeira regra que falhar.
    """
    regras.verificar_software_pedivel(software)  # RNG09
    com_chave = repositorio.listar_software_com_chave_ativa(ligacao, id_colaborador)
    regras.verificar_sem_chave_ativa_do_software(com_chave, software["id_software"])  # RNG04
    regras.verificar_limite_chaves(len(com_chave), config.MAX_CHAVES_ATIVAS)  # RNG06
    livres = repositorio.trancar_licenca_livre(ligacao, software["id_software"])
    return regras.escolher_licenca_livre(livres, date.today())  # RNG05


def listar_software() -> list[dict]:
    """Software disponível com as chaves livres (UC02, passo 2)."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_software_disponivel(ligacao)


def listar_meus_pedidos(id_colaborador: str) -> list[dict]:
    """UC03: as chaves e os pedidos do colaborador."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_pedidos_do_colaborador(ligacao, id_colaborador)


def obter_historico(id_pedido: int, utilizador: dict) -> list[dict]:
    """UC03: todas as linhas de um pedido. Só o dono ou um administrador as podem ver.

    Raises:
        HTTPException 404: se o pedido não existir.
        HTTPException 403: se o utilizador não for o dono nem administrador.
    """
    with bd.abrir_ligacao() as ligacao:
        dono = repositorio.obter_dono_do_pedido(ligacao, id_pedido)
        if dono is None:
            raise HTTPException(status_code=404, detail="Esse pedido não existe.")
        if dono != utilizador["id_utilizador"] and utilizador["perfil"] != "Administrador":
            raise HTTPException(status_code=403, detail="Este pedido não é seu.")
        return repositorio.listar_historico(ligacao, id_pedido)
