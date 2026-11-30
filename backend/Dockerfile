# Imagem do backend (camada de lógica): FastAPI servida pelo Uvicorn na porta 8000.
FROM python:3.12.16-slim

# Não escrever ficheiros .pyc e mostrar os logs logo, sem buffer.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv

# Instalar primeiro as dependências, para o Docker reaproveitar esta camada quando só muda o código.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Código e testes (os testes correm dentro desta imagem: `docker compose run --rm backend pytest -v`).
COPY pytest.ini .
COPY app ./app
COPY tests ./tests
# Os scripts SQL de db/ (o contexto extra «db», definido no compose.yaml): os testes
# usam-nos para recriar a base de testes antes de cada teste.
COPY --from=db *.sql ./db/

# Correr com um utilizador sem privilégios, por segurança.
RUN useradd --create-home --uid 10001 enableit
USER enableit

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
