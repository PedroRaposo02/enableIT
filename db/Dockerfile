# Imagem da base de dados (camada de dados): PostgreSQL 17 com os scripts deste diretório.
# O PostgreSQL corre os ficheiros de /docker-entrypoint-initdb.d por ordem alfabética
# (01_schema.sql, 02_seed.sql, 03_bd_testes.sql), mas só quando o volume está vazio.
# Copiamos os scripts para a imagem em vez de os montar: assim funciona igual em qualquer
# máquina, incluindo Docker dentro de Docker e CI.
FROM postgres:17.12-alpine3.24
# O .dockerignore deixa entrar só os ficheiros .sql.
COPY . /docker-entrypoint-initdb.d/
