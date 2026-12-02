"""Regras de negócio do enableIT (camada de lógica), uma função por regra.

São funções puras: recebem os dados já lidos da base de dados e decidem.
Não fazem SQL nem HTTP, por isso testam-se sem base de dados (tests/test_regras.py).
Quando uma regra falha, levantam `RegraVioladaErro`; a API transforma-o num 409.

O fluxo de um pedido: Pendente de aprovação → Aprovado → Em execução → Concluído
(ou Rejeitado em qualquer passo; Revogado depois de Concluído).
"""

from datetime import date

PENDENTE = "Pendente de aprovação"
APROVADO = "Aprovado"
EM_EXECUCAO = "Em execução"
CONCLUIDO = "Concluído"
EM_CURSO = (PENDENTE, APROVADO, EM_EXECUCAO)  # pedidos que ainda não terminaram

# RNG03: categorias de motivos que servem para rejeitar um pedido.
CATEGORIAS_DE_REJEICAO = ("Sem justificação", "Alternativa existente", "Custo/licenças", "Segurança")

# Quem pode decidir em substituição do responsável e quem entrega as chaves.
PERFIS_DO_SUPORTE = ("Técnico", "Administrador")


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

    Raises:
        RegraVioladaErro: se o email não terminar em "@<dominio>".
    """
    # Compara com «@» incluído, para «x@falsaempresa.pt» não passar.
    if not email.endswith("@" + dominio):
        raise RegraVioladaErro("RNG07", None, f"Use o email da empresa (@{dominio}).")


# --- Ao pedir (UC02) ---


def verificar_software_pedivel(software: dict) -> None:
    """RNG09: só se pede software disponível. O software sem licença pede-se como instalação.

    Raises:
        RegraVioladaErro: com o motivo M04, se o software não estiver disponível.
    """
    if not software["disponivel"]:
        raise RegraVioladaErro("RNG09", "M04", "Este software não está disponível para pedidos.")


def tipo_do_pedido(software: dict) -> str:
    """«Ativação» para software com chave, «Instalação» para software sem chave."""
    return "Ativação" if software["requer_licenca"] else "Instalação"


def verificar_sem_pedido_em_aberto_do_software(softwares_em_aberto: list[str], id_software: str) -> None:
    """RNG04: um só pedido em aberto por software (em curso, ou com a chave ativa / já instalado).

    Raises:
        RegraVioladaErro: com o motivo M02, se já tiver um pedido em aberto deste software.
    """
    if id_software in softwares_em_aberto:
        raise RegraVioladaErro("RNG04", "M02", "Já tem este programa ou um pedido dele em curso.")


def verificar_limite_pedidos_em_curso(pedidos_em_curso: int, maximo: int) -> None:
    """RNG06: no máximo `maximo` pedidos em curso (à espera de aprovação, aprovados ou em execução).

    As chaves ativas não têm limite: o que se limita são os pedidos ainda por terminar.

    Raises:
        RegraVioladaErro: com o motivo M01, se já tiver chegado ao limite.
    """
    if pedidos_em_curso >= maximo:
        raise RegraVioladaErro(
            "RNG06", "M01", f"Já tem {maximo} pedidos em curso. Espere que algum termine para pedir mais."
        )


def estado_inicial(colaborador: dict) -> str:
    """RNG01: em que estado nasce um pedido novo.

    Args:
        colaborador: com "perfil" e "id_responsavel".

    Returns:
        «Aprovado» (vai logo para os técnicos) se quem pede for técnico ou não tiver responsável;
        senão «Pendente de aprovação» (vai para o responsável).
    """
    if colaborador["perfil"] == "Técnico" or colaborador["id_responsavel"] is None:
        return APROVADO
    return PENDENTE


# --- Ao aprovar ou rejeitar (UC04) ---


def pode_decidir_pedido(pedido: dict, utilizador: dict) -> bool:
    """UC04: pode aprovar ou rejeitar? O responsável do pedido e, como substitutos, técnicos e admins."""
    return pedido["id_responsavel"] == utilizador["id_utilizador"] or utilizador["perfil"] in PERFIS_DO_SUPORTE


def verificar_nao_e_o_proprio_pedido(pedido: dict, utilizador: dict) -> None:
    """RNG02: ninguém aprova, rejeita nem entrega os seus próprios pedidos.

    Raises:
        RegraVioladaErro: se o pedido for do próprio utilizador.
    """
    if pedido["id_colaborador"] == utilizador["id_utilizador"]:
        raise RegraVioladaErro("RNG02", None, "Não pode tratar dos seus próprios pedidos.")


def verificar_estado(pedido: dict, esperado: str, mensagem: str) -> None:
    """RNG01: cada passo só se faz no estado certo (ex.: só se aprova um pedido pendente).

    Raises:
        RegraVioladaErro: se o pedido não estiver no estado esperado.
    """
    if pedido["estado"] != esperado:
        raise RegraVioladaErro("RNG01", None, mensagem)


def verificar_motivo_de_rejeicao(motivo: dict | None) -> None:
    """RNG03: um pedido rejeitado tem de ter um motivo de rejeição.

    Raises:
        RegraVioladaErro: se o motivo não existir ou não for de rejeição.
    """
    if motivo is None or motivo["categoria"] not in CATEGORIAS_DE_REJEICAO:
        raise RegraVioladaErro("RNG03", None, "Escolha um motivo de rejeição da lista.")


# --- Na entrega pelo técnico ---


def pode_entregar(utilizador: dict) -> bool:
    """Só técnicos e administradores assumem e entregam pedidos aprovados."""
    return utilizador["perfil"] in PERFIS_DO_SUPORTE


def verificar_quem_executa(pedido: dict, utilizador: dict) -> None:
    """Um pedido em execução só é entregue ou rejeitado por quem o assumiu (ou por um admin).

    Raises:
        RegraVioladaErro: se outro técnico tiver assumido o pedido.
    """
    if pedido["id_tecnico"] != utilizador["id_utilizador"] and utilizador["perfil"] != "Administrador":
        raise RegraVioladaErro("RNG01", None, "Este pedido está a ser tratado por outro técnico.")


def escolher_licenca_livre(licencas_livres: list[dict], hoje: date) -> dict:
    """RNG05: só se entrega uma chave Ativa, dentro da validade e livre (a de número mais baixo).

    Raises:
        RegraVioladaErro: com o motivo M03, se não houver nenhuma licença válida.
    """
    validas = [
        licenca
        for licenca in licencas_livres
        if licenca["estado"] == "Ativa" and licenca["data_fim_validade"] >= hoje
    ]
    if not validas:
        raise RegraVioladaErro("RNG05", "M03", "Não há chaves livres deste programa: o pedido foi recusado.")
    return min(validas, key=lambda licenca: licenca["id_licenca"])


# --- Revogação (UC11) ---


def verificar_chave_revogavel(pedido: dict) -> None:
    """RNG08: só se revoga um pedido com a chave ativa (estado «Concluído» e com licença).

    Raises:
        RegraVioladaErro: se o pedido não tiver uma chave ativa.
    """
    if pedido["estado"] != CONCLUIDO or pedido["id_licenca"] is None:
        raise RegraVioladaErro("RNG08", None, "Este pedido não tem uma chave ativa para revogar.")


def verificar_motivo_de_revogacao(motivo: dict | None) -> None:
    """RNG08: a revogação exige um motivo da categoria «Revogação».

    Raises:
        RegraVioladaErro: se o motivo não existir ou for de outra categoria.
    """
    if motivo is None or motivo["categoria"] != "Revogação":
        raise RegraVioladaErro("RNG08", None, "Escolha um motivo de revogação da lista.")


# --- Criar uma chave (UC10, administração) ---


def verificar_nova_licenca(software: dict, data_fim_validade: date, hoje: date) -> None:
    """UC10: só se cria uma chave para software que usa chaves, e ainda dentro da validade.

    Args:
        software: linha da dim_software (usa `nome` e `requer_licenca`).
        data_fim_validade: até quando a chave nova é válida.
        hoje: a data de hoje (vem de fora, para a função ser pura e fácil de testar).

    Raises:
        RegraVioladaErro: se o software não usar chaves ou a validade já tiver passado.
    """
    if not software["requer_licenca"]:
        raise RegraVioladaErro("UC10", None, f"O {software['nome']} não usa chaves: instala-se sem chave.")
    if data_fim_validade < hoje:
        raise RegraVioladaErro("UC10", None, "A validade tem de ser hoje ou uma data futura.")
