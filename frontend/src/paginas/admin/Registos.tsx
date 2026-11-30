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

const ESTADOS = ['Pendente de aprovação', 'Concluído', 'Rejeitado', 'Revogado']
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
    listarRegistos(filtros, pagina)
      .then(setResultado)
      .catch(() => setErro('Não foi possível carregar os registos.'))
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
          <div className="tabela">
          <table>
            <thead>
              <tr>
                <th>Data e hora</th>
                <th>Pedido</th>
                <th>Colaborador</th>
                <th>Software</th>
                <th>Chave</th>
                <th>Estado</th>
                <th>Motivo</th>
                <th>Comentário</th>
                <th>Autor</th>
              </tr>
            </thead>
            <tbody>
              {resultado.registos.map((r) => (
                <tr key={`${r.id_pedido}-${r.timestamp}`}>
                  <td>{new Date(r.timestamp).toLocaleString('pt-PT')}</td>
                  <td>{r.id_pedido}</td>
                  <td>{r.colaborador}</td>
                  <td>{r.software}</td>
                  <td>{r.id_licenca ?? '—'}</td>
                  <td><Estado texto={r.estado} /></td>
                  <td>{r.motivo ?? '—'}</td>
                  <td>{r.comentario ?? '—'}</td>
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
