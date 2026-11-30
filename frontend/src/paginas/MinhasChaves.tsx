// Página «As minhas chaves» (camada de apresentação), UC03.
// Mostra cada pedido com o estado atual e, a pedido, o histórico completo.
import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listarMeusPedidos, obterHistorico, type LinhaHistorico, type MeuPedido } from '../api.ts'
import BotaoCopiar from '../componentes/BotaoCopiar.tsx'
import './MinhasChaves.css'

/**
 * Traduz o estado guardado na base de dados para o rótulo do ecrã.
 * @param estado - estado da fact_pedido (ex.: "Concluído").
 * @param temCodigo - se o pedido tem uma chave entregue.
 * @returns «À espera de aprovação», «Ativa», «Revogada», «Recusado» ou o próprio estado.
 */
export function rotuloEstado(estado: string, temCodigo: boolean): string {
  if (estado === 'Pendente de aprovação') return 'À espera de aprovação'
  if (estado === 'Concluído' && temCodigo) return 'Ativa'
  if (estado === 'Revogado') return 'Revogada'
  if (estado === 'Rejeitado') return 'Recusado'
  return estado
}

/** Formata uma data ISO no formato português (dia/mês/ano). */
function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-PT')
}

/** Célula do código: escondido por omissão, com «Mostrar» e «Copiar». */
function CelulaCodigo({ codigo }: { codigo: string | null }) {
  const [visivel, setVisivel] = useState(false)
  if (!codigo) return <span>—</span>
  return (
    <span className="celula-codigo">
      <code>{visivel ? codigo : '•••••-•••••-•••••-•••••'}</code>
      <button type="button" onClick={() => setVisivel(!visivel)}>
        {visivel ? 'Esconder' : 'Mostrar'}
      </button>
      <BotaoCopiar texto={codigo} />
    </span>
  )
}

/** Linhas do histórico de um pedido, por baixo da linha do pedido. */
function Historico({ linhas }: { linhas: LinhaHistorico[] }) {
  return (
    <ul className="historico">
      {linhas.map((linha) => (
        <li key={linha.timestamp}>
          {new Date(linha.timestamp).toLocaleString('pt-PT')} · <strong>{linha.estado}</strong> por {linha.autor}
          {linha.motivo && ` · Motivo: ${linha.motivo}`}
          {linha.comentario && ` · «${linha.comentario}»`}
        </li>
      ))}
    </ul>
  )
}

/** Ecrã com a tabela dos pedidos do utilizador. */
function MinhasChaves() {
  const [pedidos, setPedidos] = useState<MeuPedido[] | null>(null)
  const [erro, setErro] = useState('')
  // Histórico aberto: o número do pedido e as suas linhas.
  const [aberto, setAberto] = useState<{ id: number; linhas: LinhaHistorico[] } | null>(null)

  useEffect(() => {
    listarMeusPedidos()
      .then(setPedidos)
      .catch(() => setErro('Não foi possível carregar as suas chaves.'))
  }, [])

  async function alternarHistorico(idPedido: number) {
    if (aberto?.id === idPedido) return setAberto(null)
    try {
      setAberto({ id: idPedido, linhas: await obterHistorico(idPedido) })
    } catch {
      setErro('Não foi possível carregar o histórico.')
    }
  }

  if (erro) return <p className="aviso aviso-erro">{erro}</p>
  if (!pedidos) return null

  return (
    <section>
      <h1>As minhas chaves</h1>
      {pedidos.length === 0 ? (
        <p>
          Ainda não pediu nenhuma chave. <Link to="/pedir">Pedir uma chave</Link>
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Software</th>
              <th>Código</th>
              <th>Data</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((pedido) => {
              const estado = rotuloEstado(pedido.estado, pedido.codigo !== null)
              return (
                <Fragment key={pedido.id_pedido}>
                  <tr>
                    <td>{pedido.software}</td>
                    <td>
                      <CelulaCodigo codigo={pedido.codigo} />
                    </td>
                    <td>{formatarData(pedido.data_pedido)}</td>
                    <td>
                      {estado}
                      {estado === 'Ativa' && pedido.licenca_expirada && (
                        <p className="aviso-expirada">A licença desta chave já passou a validade.</p>
                      )}
                    </td>
                    <td>
                      <button type="button" onClick={() => alternarHistorico(pedido.id_pedido)}>
                        {aberto?.id === pedido.id_pedido ? 'Fechar histórico' : 'Histórico'}
                      </button>
                    </td>
                  </tr>
                  {aberto?.id === pedido.id_pedido && (
                    <tr>
                      <td colSpan={5}>
                        <Historico linhas={aberto.linhas} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default MinhasChaves
