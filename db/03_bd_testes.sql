-- Cria a base de dados dos testes do backend (camada de dados).
-- Corre só no primeiro arranque do PostgreSQL, depois de 01_schema.sql e 02_seed.sql.
-- Fica vazia: antes de cada teste, a fixture `bd_teste` (backend/tests/conftest.py)
-- apaga-a e volta a correr 01_schema.sql e 02_seed.sql nela.
-- Assim os testes nunca mexem nos dados da base `enableit`.

CREATE DATABASE enableit_test;

COMMENT ON DATABASE enableit_test IS 'Base de dados dos testes automáticos (pytest). Os dados são recriados antes de cada teste.';
