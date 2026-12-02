"""Modelos Pydantic (camada de lógica: HTTP): o que entra na API.

O Pydantic valida cada pedido antes de chegar às rotas (RNF04). Se faltar um campo
ou vier vazio, a API responde 400 e nada é gravado.
"""

from datetime import date

from pydantic import BaseModel, Field, field_validator


class DadosLogin(BaseModel):
    """Corpo de POST /api/auth/login (UC01)."""

    email: str = Field(min_length=3, max_length=150)
    palavra_passe: str = Field(min_length=1, max_length=200)

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, email: str) -> str:
        """Tira os espaços e passa a minúsculas, como está guardado na dim_utilizador."""
        return email.strip().lower()


class DadosPedidoChave(BaseModel):
    """Corpo de POST /api/pedidos (UC02). Software e justificação são obrigatórios (RNF04)."""

    id_software: str = Field(min_length=1, max_length=10)
    justificacao: str = Field(max_length=500)

    @field_validator("justificacao")
    @classmethod
    def justificacao_nao_vazia(cls, justificacao: str) -> str:
        """Recusa justificações só com espaços."""
        justificacao = justificacao.strip()
        if not justificacao:
            raise ValueError("A justificação é obrigatória.")
        return justificacao


class DadosRejeicao(BaseModel):
    """Corpo de POST /api/aprovacoes/{id_pedido}/rejeitar (UC04). O motivo é obrigatório (RNG03)."""

    id_motivo_recusa: str = Field(min_length=1, max_length=10)
    comentario: str | None = Field(default=None, max_length=500)


class DadosRevogacao(BaseModel):
    """Corpo de POST /api/admin/pedidos/{id_pedido}/revogar (UC11). O motivo é obrigatório (RNG08)."""

    id_motivo_recusa: str = Field(min_length=1, max_length=10)
    comentario: str | None = Field(default=None, max_length=500)


class DadosNovaLicenca(BaseModel):
    """Corpo de POST /api/admin/licencas (UC10): o software, o código da chave e a validade."""

    id_software: str = Field(min_length=1, max_length=10)
    codigo: str = Field(max_length=100)
    data_fim_validade: date

    @field_validator("codigo")
    @classmethod
    def codigo_nao_vazio(cls, codigo: str) -> str:
        """Tira os espaços à volta e recusa um código vazio."""
        codigo = codigo.strip()
        if len(codigo) < 5:
            raise ValueError("O código da chave tem de ter pelo menos 5 caracteres.")
        return codigo
