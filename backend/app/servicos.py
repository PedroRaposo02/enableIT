"""Casos de uso (camada de lógica): leem os dados, decidem com regras.py e gravam.

Cada função empresta uma ligação do pool. Tudo o que está dentro de
`with bd.abrir_ligacao()` é uma só transação: no fim faz commit, e se houver
um erro faz rollback.

O fluxo de um pedido (ver regras.py): o colaborador pede → o responsável aprova →
um técnico assume → o técnico entrega a chave (ou marca como instalado).
"""

from datetime import date

import psycopg
from fastapi import HTTPException

from app import bd, config, regras, repositorio, seguranca


def autenticar(email: str, palavra_passe: str) -> dict:
    """UC01: confirma o email e a palavra-passe.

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


# --- Pedir (UC02) ---


def aplicar_regras_do_pedido(ligacao, id_colaborador: str, software: dict) -> None:
    """Aplica as regras do UC02 por esta ordem: RNG09 → RNG04 → RNG06.

    Não há verificação de chaves livres aqui: quem pede não sabe se há chaves (RNG05 só na entrega).

    Raises:
        RegraVioladaErro: a primeira regra que falhar.
    """
    regras.verificar_software_pedivel(software)  # RNG09
    em_aberto = repositorio.listar_pedidos_em_aberto(ligacao, id_colaborador)
    regras.verificar_sem_pedido_em_aberto_do_software([p["id_software"] for p in em_aberto], software["id_software"])  # RNG04
    em_curso = sum(1 for p in em_aberto if p["estado"] in regras.EM_CURSO)
    regras.verificar_limite_pedidos_em_curso(em_curso, config.MAX_PEDIDOS_PENDENTES)  # RNG06


def pedir_chave(id_colaborador: str, id_software: str, justificacao: str) -> dict:
    """UC02: pede uma chave (ou a instalação de um programa sem chave).

    O pedido fica à espera do responsável (RNG01). Se quem pede não tiver responsável, ou for
    técnico, fica logo «Aprovado» e vai para os técnicos. Se uma regra falhar, grava-se uma
    linha «Rejeitado» com o motivo e levanta-se o erro.

    Returns:
        {"id_pedido", "estado", "aprovador"} (aprovador = nome do responsável, se for para ele).

    Raises:
        HTTPException 404: se o software não existir.
        RegraVioladaErro: se uma regra recusar o pedido (a recusa fica gravada).
    """
    with bd.abrir_ligacao() as ligacao:
        # Tranca o colaborador: os pedidos dele em simultâneo esperam uns pelos outros (RNG04, RNG06).
        colaborador = repositorio.trancar_utilizador(ligacao, id_colaborador)
        software = repositorio.trancar_software(ligacao, id_software)
        if software is None:
            raise HTTPException(status_code=404, detail="Esse software não existe.")
        linha = {
            "id_colaborador": id_colaborador,
            "id_responsavel": colaborador["id_responsavel"],
            "id_software": id_software,
            "tipo": regras.tipo_do_pedido(software),
            "comentario": justificacao,
            "id_motivo_recusa": None,
        }
        try:
            aplicar_regras_do_pedido(ligacao, id_colaborador, software)
        except regras.RegraVioladaErro as erro:
            # A recusa também fica registada, com o motivo automático, para o administrador a ver.
            repositorio.inserir_pedido_novo(ligacao, {**linha, "id_motivo_recusa": erro.id_motivo_recusa, "estado": "Rejeitado"})
            ligacao.commit()
            raise
        estado = regras.estado_inicial(colaborador)  # RNG01
        id_pedido = repositorio.inserir_pedido_novo(ligacao, {**linha, "estado": estado})
    aprovador = colaborador["nome_responsavel"] if estado == regras.PENDENTE else None
    return {"id_pedido": id_pedido, "estado": estado, "aprovador": aprovador}


# --- Aprovar ou rejeitar (UC04) ---


def trancar_pedido(ligacao, id_pedido: int) -> dict:
    """Lê um pedido e tranca o colaborador dono dele.

    Dois técnicos (ou dois aprovadores) ao mesmo tempo esperam um pelo outro, e o segundo
    já vê o que o primeiro fez: o mesmo passo nunca se faz duas vezes.

    Raises:
        HTTPException 404: se o pedido não existir.
    """
    pedido = repositorio.obter_pedido_atual(ligacao, id_pedido)
    if pedido is None:
        raise HTTPException(status_code=404, detail="Esse pedido não existe.")
    repositorio.trancar_utilizador(ligacao, pedido["id_colaborador"])
    # Lê outra vez depois do trancamento: outra pessoa pode ter acabado de mexer no pedido.
    return repositorio.obter_pedido_atual(ligacao, id_pedido)


def trancar_pedido_para_decidir(ligacao, id_pedido: int, utilizador: dict) -> dict:
    """Lê um pedido pendente e confirma que o utilizador o pode decidir (UC04).

    Raises:
        HTTPException 403: se não for o responsável, um técnico ou um administrador.
        RegraVioladaErro: RNG02 (o próprio pedido) ou RNG01 (já não está pendente).
    """
    pedido = trancar_pedido(ligacao, id_pedido)
    if not regras.pode_decidir_pedido(pedido, utilizador):
        raise HTTPException(status_code=403, detail="Só o responsável, um técnico ou um administrador pode decidir este pedido.")
    regras.verificar_nao_e_o_proprio_pedido(pedido, utilizador)  # RNG02
    regras.verificar_estado(pedido, regras.PENDENTE, "Este pedido já não está à espera de aprovação.")  # RNG01
    return pedido


def aprovar_pedido(id_pedido: int, utilizador: dict) -> dict:
    """UC04: aprova o pedido. Segue para os técnicos, que entregam a chave.

    Returns:
        {"id_pedido", "estado": "Aprovado"}.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido_para_decidir(ligacao, id_pedido, utilizador)
        repositorio.inserir_decisao(ligacao, pedido, {"id_autor": utilizador["id_utilizador"], "estado": regras.APROVADO})
    return {"id_pedido": id_pedido, "estado": regras.APROVADO}


def rejeitar(ligacao, pedido: dict, utilizador: dict, id_motivo_recusa: str, comentario: str | None) -> None:
    """Grava a rejeição de um pedido com um motivo de rejeição (RNG03). O pedido fica fechado.

    Raises:
        RegraVioladaErro: RNG03 se o motivo não servir para rejeitar.
    """
    regras.verificar_motivo_de_rejeicao(repositorio.obter_motivo(ligacao, id_motivo_recusa))  # RNG03
    repositorio.inserir_decisao(ligacao, pedido, {
        "id_motivo_recusa": id_motivo_recusa,
        "id_autor": utilizador["id_utilizador"],
        "comentario": comentario,
        "estado": "Rejeitado",
    })


def rejeitar_pedido(id_pedido: int, utilizador: dict, id_motivo_recusa: str, comentario: str | None) -> dict:
    """UC04: o aprovador rejeita um pedido pendente.

    Returns:
        {"id_pedido", "estado": "Rejeitado"}.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido_para_decidir(ligacao, id_pedido, utilizador)
        rejeitar(ligacao, pedido, utilizador, id_motivo_recusa, comentario)
    return {"id_pedido": id_pedido, "estado": "Rejeitado"}


def listar_aprovacoes(utilizador: dict, todos: bool) -> list[dict]:
    """UC04: pedidos à espera da decisão do utilizador.

    Args:
        todos: True para ver todos os pendentes (só técnicos e administradores, como substitutos).

    Raises:
        HTTPException 403: se outro perfil pedir `todos`.
    """
    if todos and utilizador["perfil"] not in regras.PERFIS_DO_SUPORTE:
        raise HTTPException(status_code=403, detail="Só técnicos e administradores podem ver todos os pendentes.")
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_pendentes(ligacao, utilizador["id_utilizador"], so_os_meus=not todos)


def listar_motivos_de_rejeicao() -> list[dict]:
    """Motivos que se podem escolher ao rejeitar (RNG03)."""
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_motivos_por_categoria(ligacao, list(regras.CATEGORIAS_DE_REJEICAO))


# --- Entregas: o técnico assume e entrega ---


def trancar_pedido_para_entregar(ligacao, id_pedido: int, utilizador: dict, estado: str, mensagem: str) -> dict:
    """Lê um pedido no estado esperado e confirma que o técnico o pode tratar.

    Raises:
        HTTPException 403: se não for técnico nem administrador.
        RegraVioladaErro: RNG02 (o próprio pedido) ou RNG01 (estado errado).
    """
    if not regras.pode_entregar(utilizador):
        raise HTTPException(status_code=403, detail="Só técnicos e administradores entregam pedidos.")
    pedido = trancar_pedido(ligacao, id_pedido)
    regras.verificar_nao_e_o_proprio_pedido(pedido, utilizador)  # RNG02
    regras.verificar_estado(pedido, estado, mensagem)  # RNG01
    return pedido


def assumir_pedido(id_pedido: int, tecnico: dict) -> dict:
    """O técnico assume um pedido aprovado: passa a «Em execução», com ele como técnico.

    Returns:
        {"id_pedido", "estado": "Em execução"}.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido_para_entregar(ligacao, id_pedido, tecnico, regras.APROVADO, "Este pedido já foi assumido ou já não está aprovado.")
        repositorio.inserir_decisao(ligacao, pedido, {
            "id_tecnico": tecnico["id_utilizador"],
            "id_autor": tecnico["id_utilizador"],
            "estado": regras.EM_EXECUCAO,
        })
    return {"id_pedido": id_pedido, "estado": regras.EM_EXECUCAO}


def entregar_pedido(id_pedido: int, tecnico: dict) -> dict:
    """O técnico entrega: dá a chave livre com o número mais baixo (RNG05), ou marca como instalado.

    Se não houver chave livre, o pedido fica «Rejeitado» com o motivo M03 e levanta-se o erro.

    Returns:
        {"id_pedido", "estado": "Concluído"}.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido_para_entregar(ligacao, id_pedido, tecnico, regras.EM_EXECUCAO, "Este pedido não está em execução.")
        regras.verificar_quem_executa(pedido, tecnico)
        # Tranca o software: duas entregas ao mesmo tempo nunca dão a mesma chave.
        software = repositorio.trancar_software(ligacao, pedido["id_software"])
        entrega = {"id_autor": tecnico["id_utilizador"], "estado": regras.CONCLUIDO, "id_licenca": None}
        if software["requer_licenca"]:
            try:
                livres = repositorio.listar_licencas_livres(ligacao, pedido["id_software"])
                entrega["id_licenca"] = regras.escolher_licenca_livre(livres, date.today())["id_licenca"]  # RNG05
            except regras.RegraVioladaErro as erro:
                repositorio.inserir_decisao(ligacao, pedido, {"id_autor": tecnico["id_utilizador"], "id_motivo_recusa": erro.id_motivo_recusa, "estado": "Rejeitado"})
                ligacao.commit()
                raise
        repositorio.inserir_decisao(ligacao, pedido, entrega)
    return {"id_pedido": id_pedido, "estado": regras.CONCLUIDO}


def rejeitar_na_entrega(id_pedido: int, tecnico: dict, id_motivo_recusa: str, comentario: str | None) -> dict:
    """O técnico rejeita um pedido aprovado ou em execução (ex.: risco de segurança).

    Returns:
        {"id_pedido", "estado": "Rejeitado"}.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido(ligacao, id_pedido)
        if not regras.pode_entregar(tecnico):
            raise HTTPException(status_code=403, detail="Só técnicos e administradores entregam pedidos.")
        regras.verificar_nao_e_o_proprio_pedido(pedido, tecnico)  # RNG02
        if pedido["estado"] not in (regras.APROVADO, regras.EM_EXECUCAO):
            raise regras.RegraVioladaErro("RNG01", None, "Este pedido já não está à espera de entrega.")
        if pedido["estado"] == regras.EM_EXECUCAO:
            regras.verificar_quem_executa(pedido, tecnico)
        rejeitar(ligacao, pedido, tecnico, id_motivo_recusa, comentario)
    return {"id_pedido": id_pedido, "estado": "Rejeitado"}


def listar_entregas(utilizador: dict) -> list[dict]:
    """Pedidos aprovados e em execução, para o ecrã «Entregas».

    Raises:
        HTTPException 403: se não for técnico nem administrador.
    """
    if not regras.pode_entregar(utilizador):
        raise HTTPException(status_code=403, detail="Só técnicos e administradores entregam pedidos.")
    with bd.abrir_ligacao() as ligacao:
        return repositorio.listar_para_entregar(ligacao, utilizador["id_utilizador"])


# --- Consultas do colaborador (UC02, UC03) ---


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
    """UC11: revoga a chave de um pedido (RNG08). A chave fica «Revogada» e nunca volta a ser entregue.

    Grava uma linha nova «Revogado», com a licença (para se saber qual foi), o motivo e o
    administrador como autor.

    Returns:
        {"id_pedido", "estado": "Revogado"}.

    Raises:
        HTTPException 404: se o pedido não existir.
        RegraVioladaErro: RNG08, se o pedido não tiver chave ativa ou o motivo não for de revogação.
    """
    with bd.abrir_ligacao() as ligacao:
        pedido = trancar_pedido(ligacao, id_pedido)
        regras.verificar_chave_revogavel(pedido)  # RNG08
        regras.verificar_motivo_de_revogacao(repositorio.obter_motivo(ligacao, id_motivo_recusa))  # RNG08
        repositorio.inserir_decisao(ligacao, pedido, {
            "id_motivo_recusa": id_motivo_recusa,
            "id_autor": administrador["id_utilizador"],
            "comentario": comentario,
            "estado": "Revogado",
        })
        repositorio.marcar_licenca_revogada(ligacao, pedido["id_licenca"])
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


def criar_licenca(id_software: str, codigo: str, data_fim_validade: date) -> dict:
    """UC10: cria uma chave nova para um software (na administração, para testar).

    O id da chave é gerado pela base de dados (L0100, L0101...). A chave nasce «Ativa» e livre.

    Returns:
        {"id_licenca", "software", "codigo", "estado", "data_fim_validade"}.

    Raises:
        HTTPException 404: se o software não existir.
        RegraVioladaErro: se o software não usar chaves, a validade já tiver passado
            ou já existir uma chave com o mesmo código.
    """
    with bd.abrir_ligacao() as ligacao:
        software = repositorio.trancar_software(ligacao, id_software)
        if software is None:
            raise HTTPException(status_code=404, detail="Esse software não existe.")
        regras.verificar_nova_licenca(software, data_fim_validade, date.today())
        try:
            licenca = repositorio.inserir_licenca(ligacao, id_software, codigo, data_fim_validade)
        except psycopg.errors.UniqueViolation:
            # O código é UNIQUE na dim_licenca: a base de dados recusa e a transação é desfeita.
            raise regras.RegraVioladaErro("UC10", None, "Já existe uma chave com este código.") from None
    return {**licenca, "software": software["nome"]}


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
