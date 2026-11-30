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
        O utilizador (id_utilizador, nome, email, perfil, e_responsavel), sem o hash.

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


def aplicar_regras(ligacao, id_colaborador: str, software: dict, id_pedido: int | None = None) -> dict:
    """Aplica as regras do UC02 pela ordem do passo 4 e devolve a licença livre a entregar.

    O colaborador e o software já têm de estar trancados (ver repositorio.trancar_*).

    Usa-se ao pedir e outra vez ao aprovar (com `id_pedido`, para o próprio pedido não contar).

    Raises:
        RegraVioladaErro: a primeira regra que falhar.
    """
    regras.verificar_software_pedivel(software)  # RNG09
    em_aberto = repositorio.listar_pedidos_em_aberto(ligacao, id_colaborador, id_pedido)
    softwares_em_aberto = [p["id_software"] for p in em_aberto]
    regras.verificar_sem_pedido_em_aberto_do_software(softwares_em_aberto, software["id_software"])  # RNG04
    pendentes = sum(1 for p in em_aberto if p["estado"] == "Pendente de aprovação")
    regras.verificar_limite_pedidos_pendentes(pendentes, config.MAX_PEDIDOS_PENDENTES)  # RNG06
    livres = repositorio.listar_licencas_livres(ligacao, software["id_software"])
    return regras.escolher_licenca_livre(livres, date.today())  # RNG05


def pedir_chave(id_colaborador: str, id_software: str, justificacao: str) -> dict:
    """UC02: pede uma chave.

    Se o colaborador tiver responsável, o pedido fica à espera de aprovação (RNG01).
    Se estiver no topo da hierarquia, a chave é entregue logo.
    Se uma regra falhar, grava-se uma linha «Rejeitado» com o motivo e levanta-se o erro.

    Returns:
        {"id_pedido", "estado", "codigo", "aprovador"}. O código só vem se a chave for entregue logo.

    Raises:
        HTTPException 404: se o software não existir.
        RegraVioladaErro: se uma regra recusar o pedido (a recusa fica gravada).
    """
    with bd.abrir_ligacao() as ligacao:
        # Tranca o colaborador primeiro: os pedidos dele em simultâneo esperam uns pelos outros.
        colaborador = repositorio.trancar_utilizador(ligacao, id_colaborador)
        software = repositorio.trancar_software(ligacao, id_software)
        if software is None:
            raise HTTPException(status_code=404, detail="Esse software não existe.")

        linha = {
            "id_colaborador": id_colaborador,
            "id_responsavel": colaborador["id_responsavel"],
            "id_software": id_software,
            "comentario": justificacao,
            "id_motivo_recusa": None,
        }
        try:
            licenca = aplicar_regras(ligacao, id_colaborador, software)
        except regras.RegraVioladaErro as erro:
            # A recusa também fica registada, com o motivo automático, para o administrador a ver.
            repositorio.inserir_pedido_novo(
                ligacao, {**linha, "id_licenca": None, "id_motivo_recusa": erro.id_motivo_recusa, "estado": "Rejeitado"}
            )
            ligacao.commit()
            raise

        if regras.precisa_de_aprovacao(colaborador, software):  # RNG01
            estado, id_licenca, codigo, aprovador = "Pendente de aprovação", None, None, colaborador["nome_responsavel"]
        else:
            estado, id_licenca, codigo, aprovador = "Concluído", licenca["id_licenca"], licenca["codigo"], None
        id_pedido = repositorio.inserir_pedido_novo(ligacao, {**linha, "id_licenca": id_licenca, "estado": estado})
    return {"id_pedido": id_pedido, "estado": estado, "codigo": codigo, "aprovador": aprovador}


def trancar_pedido_para_decidir(ligacao, id_pedido: int, utilizador: dict) -> dict:
    """Lê um pedido pendente e confirma que o utilizador o pode decidir (UC04).

    Tranca primeiro o colaborador dono do pedido, para dois aprovadores ao mesmo
    tempo não decidirem o mesmo pedido duas vezes.

    Raises:
        HTTPException 404: se o pedido não existir.
        HTTPException 403: se o utilizador não for o responsável, um técnico ou um administrador.
        RegraVioladaErro: RNG02 (o próprio pedido) ou RNG01 (já não está pendente).
    """
    pedido = repositorio.obter_pedido_atual(ligacao, id_pedido)
    if pedido is None:
        raise HTTPException(status_code=404, detail="Esse pedido não existe.")
    if not regras.pode_decidir_pedido(pedido, utilizador):
        raise HTTPException(status_code=403, detail="Só o responsável, um técnico ou um administrador pode decidir este pedido.")
    regras.verificar_nao_e_o_proprio_pedido(pedido, utilizador)  # RNG02
    repositorio.trancar_utilizador(ligacao, pedido["id_colaborador"])
    # Lê outra vez depois do trancamento: outro aprovador pode ter acabado de o decidir.
    pedido = repositorio.obter_pedido_atual(ligacao, id_pedido)
    regras.verificar_pedido_pendente(pedido)  # RNG01
    return pedido


def aprovar_pedido(id_pedido: int, utilizador: dict) -> dict:
    """UC04: aprova o pedido e entrega a chave logo.

    As regras voltam a ser aplicadas (por exemplo, a chave livre pode ter acabado entretanto).
    Se falharem, o pedido fica «Rejeitado» com o motivo automático.

    Returns:
        {"id_pedido", "estado": "Concluído"}.

    Raises:
        HTTPException 403/404, RegraVioladaErro: ver `trancar_pedido_para_decidir` e `aplicar_regras`.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido_para_decidir(ligacao, id_pedido, utilizador)
        software = repositorio.trancar_software(ligacao, pedido["id_software"])
        decisao = {"id_autor": utilizador["id_utilizador"], "comentario": None, "id_motivo_recusa": None}
        try:
            licenca = aplicar_regras(ligacao, pedido["id_colaborador"], software, id_pedido)
        except regras.RegraVioladaErro as erro:
            repositorio.inserir_decisao(
                ligacao, pedido, {**decisao, "id_licenca": None, "id_motivo_recusa": erro.id_motivo_recusa, "estado": "Rejeitado"}
            )
            ligacao.commit()
            raise
        repositorio.inserir_decisao(ligacao, pedido, {**decisao, "id_licenca": licenca["id_licenca"], "estado": "Concluído"})
    return {"id_pedido": id_pedido, "estado": "Concluído"}


def rejeitar_pedido(id_pedido: int, utilizador: dict, id_motivo_recusa: str, comentario: str | None) -> dict:
    """UC04: rejeita o pedido com um motivo de rejeição (RNG03).

    Returns:
        {"id_pedido", "estado": "Rejeitado"}.

    Raises:
        HTTPException 403/404, RegraVioladaErro: ver `trancar_pedido_para_decidir`;
            RNG03 se o motivo não servir para rejeitar.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido_para_decidir(ligacao, id_pedido, utilizador)
        regras.verificar_motivo_de_rejeicao(repositorio.obter_motivo(ligacao, id_motivo_recusa))  # RNG03
        repositorio.inserir_decisao(ligacao, pedido, {
            "id_licenca": None,
            "id_motivo_recusa": id_motivo_recusa,
            "id_autor": utilizador["id_utilizador"],
            "comentario": comentario,
            "estado": "Rejeitado",
        })
    return {"id_pedido": id_pedido, "estado": "Rejeitado"}


def listar_aprovacoes(utilizador: dict, todos: bool) -> list[dict]:
    """UC04: pedidos à espera da decisão do utilizador.

    Args:
        todos: True para ver todos os pendentes (só técnicos e administradores, como substitutos).

    Raises:
        HTTPException 403: se um colaborador pedir `todos`.
    """
    if todos and utilizador["perfil"] not in regras.PERFIS_SUBSTITUTOS:
        raise HTTPException(status_code=403, detail="Só técnicos e administradores podem ver todos os pendentes.")
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_pendentes(ligacao, utilizador["id_utilizador"], so_os_meus=not todos)


def listar_motivos_de_rejeicao() -> list[dict]:
    """Motivos que o aprovador pode escolher ao rejeitar (RNG03)."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_motivos_por_categoria(ligacao, list(regras.CATEGORIAS_DE_REJEICAO))


def listar_software(id_colaborador: str) -> list[dict]:
    """Software disponível para pedir (UC02, passo 2), com o que o colaborador já tem ou já pediu."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_software_disponivel(ligacao, id_colaborador)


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


# --- Administração (UC08, UC09, UC10, UC11) ---


def revogar_chave(id_pedido: int, administrador: dict, id_motivo_recusa: str, comentario: str | None) -> dict:
    """UC11: revoga a chave de um pedido e liberta a licença (RNG08).

    Grava uma linha nova «Revogado», sem licença, com o motivo e o administrador como autor.
    A licença fica livre sozinha, porque deixa de estar na linha atual de um pedido concluído.

    Returns:
        {"id_pedido", "estado": "Revogado"}.

    Raises:
        HTTPException 404: se o pedido não existir.
        RegraVioladaErro: RNG08, se o pedido não tiver chave ativa ou o motivo não for de revogação.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = repositorio.obter_pedido_atual(ligacao, id_pedido)
        if pedido is None:
            raise HTTPException(status_code=404, detail="Esse pedido não existe.")
        # Tranca o colaborador e lê outra vez, para não revogar duas vezes ao mesmo tempo.
        repositorio.trancar_utilizador(ligacao, pedido["id_colaborador"])
        pedido = repositorio.obter_pedido_atual(ligacao, id_pedido)
        regras.verificar_chave_revogavel(pedido)  # RNG08
        regras.verificar_motivo_de_revogacao(repositorio.obter_motivo(ligacao, id_motivo_recusa))  # RNG08
        repositorio.inserir_decisao(ligacao, pedido, {
            "id_licenca": None,
            "id_motivo_recusa": id_motivo_recusa,
            "id_autor": administrador["id_utilizador"],
            "comentario": comentario,
            "estado": "Revogado",
        })
    return {"id_pedido": id_pedido, "estado": "Revogado"}


def listar_utilizadores() -> list[dict]:
    """UC09: utilizadores com o responsável e o n.º de chaves ativas."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_utilizadores(ligacao)


def obter_ficha_utilizador(id_utilizador: str) -> dict:
    """Ficha de um utilizador para o administrador: os dados e todos os pedidos (com as chaves ativas).

    Raises:
        HTTPException 404: se o utilizador não existir.
    """
    with bd.abrir_ligacao() as ligacao:
        # São poucos utilizadores: reaproveita-se a lista do UC09 em vez de outra query.
        utilizador = next((u for u in repositorio.listar_utilizadores(ligacao) if u["id_utilizador"] == id_utilizador), None)
        if utilizador is None:
            raise HTTPException(status_code=404, detail="Esse utilizador não existe.")
        return {"utilizador": utilizador, "pedidos": repositorio.listar_pedidos_do_colaborador(ligacao, id_utilizador)}


def listar_software_admin() -> list[dict]:
    """UC10: todo o software com os totais de chaves."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_software_com_totais(ligacao)


def listar_licencas() -> list[dict]:
    """UC10: todas as chaves, com «em uso por»."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_licencas(ligacao)


def listar_motivos(categoria: str) -> list[dict]:
    """Motivos de uma categoria (ex.: «Revogação»)."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_motivos_por_categoria(ligacao, [categoria])


def listar_registos(filtros: dict, pagina: int) -> dict:
    """UC08: registos de atividade com filtros e paginação.

    Returns:
        {"registos": [...], "total", "pagina", "por_pagina"}.
    """
    with bd.abrir_ligacao() as ligacao:
        linhas = repositorio.listar_registos(ligacao, filtros, pagina)
    # O total vem em cada linha (count(*) OVER ()); numa página vazia, conta-se à parte.
    total = linhas[0].pop("total") if linhas else contar_registos(filtros)
    for linha in linhas:
        linha.pop("total", None)
    return {"registos": linhas, "total": total, "pagina": pagina, "por_pagina": repositorio.REGISTOS_POR_PAGINA}


def contar_registos(filtros: dict) -> int:
    """Quantos registos há com estes filtros (para uma página para lá do fim)."""
    with bd.abrir_ligacao() as ligacao:
        primeira = repositorio.listar_registos(ligacao, filtros, 1)
    return primeira[0]["total"] if primeira else 0
