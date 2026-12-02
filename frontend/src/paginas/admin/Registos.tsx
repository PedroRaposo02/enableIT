// Administração · Registos de atividade (camada de apresentação), UC08.
// Cada linha é uma alteração de um pedido (RNF03), das mais recentes para as mais antigas.
import { useEffect, useState } from 'react'
import {
  listarRegistos,
  listarSoftwareAdmin,
  listarUtilizadoresAdmin,
  type FiltrosRegistos,
  type PaginaRegistos,
  type SoftwareAdmin,
  type UtilizadorAdmin,
} from '../../api.ts'
import Estado from '../../componentes/Estado.tsx'

// Os estados da fact_pedido, pela ordem do fluxo (os mesmos do CHECK em db/01_schema.sql).
const ESTADOS = ['Pendente de aprovação', 'Aprovado', 'Em execução', 'Concluído', 'Rejeitado', 'Revogado']
const SEM_FILTROS: FiltrosRegistos = { id_utilizador: '', id_software: '', estado: '', desde: '', ate: '' }

/** Tabela dos registos, com filtros por utilizador, software, estado e datas, e paginação. */
function Registos() {
  const [filtros, setFiltros] = useState(SEM_FILTROS)
  const [pagina, setPagina] = useState(1)
  const [resultado, setResultado] = useState<PaginaRegistos | null>(null)
  const [utilizadores, setUtilizadores] = useState<UtilizadorAdmin[]>([])
  const [software, setSoftware] = useState<SoftwareAdmin[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => {
    listarUtilizadoresAdmin().then(setUtilizadores).catch(() => {})
    listarSoftwareAdmin().then(setSoftware).catch(() => {})
  }, [])

  useEffect(() => {
    // Cada filtro novo faz um pedido novo. Se a resposta de um pedido antigo chegar depois,
    // é ignorada: senão a tabela podia ficar com registos que não batem com os filtros escolhidos.
    let atual = true
    listarRegistos(filtros, pagina)
      .then((resposta) => atual && setResultado(resposta))
      .catch(() => atual && setErro('Não foi possível carregar os registos.'))
    return () => {
      atual = false // os filtros mudaram: este pedido já não interessa
    }
  }, [filtros, pagina])

  /** Muda um filtro e volta à primeira página. */
  function filtrar(nome: keyof FiltrosRegistos, valor: string) {
    setFiltros({ ...filtros, [nome]: valor })
    setPagina(1)
  }

  const ultimaPagina = resultado ? Math.max(1, Math.ceil(resultado.total / resultado.por_pagina)) : 1

  return (
    <>
      <div className="filtros">
        <label>
          Colaborador
          <select value={filtros.id_utilizador} onChange={(e) => filtrar('id_utilizador', e.target.value)}>
            <option value="">Todos</option>
            {utilizadores.map((u) => <option key={u.id_utilizador} value={u.id_utilizador}>{u.nome}</option>)}
          </select>
        </label>
        <label>
          Software
          <select value={filtros.id_software} onChange={(e) => filtrar('id_software', e.target.value)}>
            <option value="">Todos</option>
            {software.map((s) => <option key={s.id_software} value={s.id_software}>{s.nome}</option>)}
          </select>
        </label>
        <label>
          Estado
          <select value={filtros.estado} onChange={(e) => filtrar('estado', e.target.value)}>
            <option value="">Todos</option>
            {ESTADOS.map((estado) => <option key={estado} value={estado}>{estado}</option>)}
          </select>
        </label>
        <label>
          Desde
          <input type="date" value={filtros.desde} onChange={(e) => filtrar('desde', e.target.value)} />
        </label>
        <label>
          Até
          <input type="date" value={filtros.ate} onChange={(e) => filtrar('ate', e.target.value)} />
        </label>
        <button type="button" className="botao-secundario" onClick={() => { setFiltros(SEM_FILTROS); setPagina(1) }}>
          Limpar filtros
        </button>
      </div>

      {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}
      {resultado && resultado.total === 0 && <p className="vazio">Não há registos com estes filtros.</p>}
      {resultado && resultado.total > 0 && (
        <>
          {/* 5 colunas, para caber na página sem barra de scroll horizontal: o que é do mesmo
              assunto fica na mesma célula (o software com o pedido e a chave; o estado com o motivo e o comentário). */}
          <div className="tabela">
            <table className="tabela-registos">
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Pedido</th>
                  <th>Colaborador</th>
                  <th>Estado e motivo</th>
                  <th>Feito por</th>
                </tr>
              </thead>
              <tbody>
                {resultado.registos.map((r) => (
                  <tr key={`${r.id_pedido}-${r.timestamp}`}>
                    <td className="registo-quando">
                      {new Date(r.timestamp).toLocaleDateString('pt-PT')}
                      <span className="secundario">{new Date(r.timestamp).toLocaleTimeString('pt-PT')}</span>
                    </td>
                    <td>
                      {r.software}
                      <span className="secundario">
                        Pedido {r.id_pedido}
                        {r.id_licenca && ` · chave ${r.id_licenca}`}
                      </span>
                    </td>
                    <td>{r.colaborador}</td>
                    <td>
                      <Estado texto={r.estado} />
                      {r.motivo && <span className="secundario">{r.motivo}</span>}
                      {r.comentario && <span className="secundario">«{r.comentario}»</span>}
                    </td>
                    <td>{r.autor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="paginacao">
            <button type="button" className="botao-secundario" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>
              Anterior
            </button>
            <span>Página {pagina} de {ultimaPagina} · {resultado.total} registos</span>
            <button type="button" className="botao-secundario" disabled={pagina >= ultimaPagina} onClick={() => setPagina(pagina + 1)}>
              Seguinte
            </button>
          </div>
        </>
      )}
    </>
  )
}

export default Registos
