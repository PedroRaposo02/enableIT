"""Configuração do backend (camada de lógica): lê as variáveis de ambiente.

Os valores vêm do ficheiro `.env` através do Docker Compose. Aqui só se leem;
nunca se escrevem segredos no código.
"""

import os


def ler_variavel(nome: str, valor_por_omissao: str | None = None) -> str:
    """Lê uma variável de ambiente.

    Args:
        nome: nome da variável (ex.: "BD_HOST").
        valor_por_omissao: valor a usar se a variável não existir.

    Returns:
        O valor da variável, em texto.

    Raises:
        RuntimeError: se a variável não existir e não houver valor por omissão.
    """
    valor = os.environ.get(nome, valor_por_omissao)
    if valor is None:
        raise RuntimeError(f"Falta a variável de ambiente {nome}.")
    return valor


# Ligação ao PostgreSQL. O Compose passa estes valores a partir de POSTGRES_* do .env.
BD_HOST = ler_variavel("BD_HOST", "db")
BD_PORTA = int(ler_variavel("BD_PORTA", "5432"))
BD_NOME = ler_variavel("BD_NOME", "enableit")
BD_UTILIZADOR = ler_variavel("BD_UTILIZADOR", "enableit")
BD_PALAVRA_PASSE = ler_variavel("BD_PALAVRA_PASSE", "")

# Sessão: segredo para assinar o JWT e se o cookie leva Secure (só em HTTPS, no servidor).
JWT_SEGREDO = ler_variavel("JWT_SEGREDO")
COOKIE_SECURE = ler_variavel("COOKIE_SECURE", "false").lower() == "true"

# RNG07: domínio do email da empresa.
EMPRESA_DOMINIO = ler_variavel("EMPRESA_DOMINIO", "empresa.pt")

# RNG06: limite de pedidos em curso por colaborador (Pendente, Aprovado ou Em execução).
# As chaves ativas não têm limite.
MAX_PEDIDOS_EM_CURSO = int(ler_variavel("MAX_PEDIDOS_EM_CURSO", "3"))
