// Página «As minhas chaves» (camada de apresentação), UC03.
// Em cima, as chaves ativas como etiquetas (com o código). Em baixo, todos os pedidos e o histórico de cada um.
import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listarMeusPedidos, obterHistorico, type LinhaHistorico, type MeuPedido } from '../api.ts'
import Estado from '../componentes/Estado.tsx'
import EtiquetaChave from '../componentes/EtiquetaChave.tsx'
import './MinhasChaves.css'

/**
 * Traduz o estado guardado na base de dados para o rótulo do ecrã.
 * @param estado - estado da fact_pedido (ex.: "Concluído").
 * @param temCodigo - se o pedido tem uma chave entregue.
 * @returns «À espera de aprovação», «Aprovado», «Em execução», «Ativa», «Instalado», «Revogada»,
 *   «Recusado» ou o próprio estado.
 */
export function rotuloEstado(estado: string, temCodigo: boolean): string {
  if (estado === 'Pendente de aprovação') return 'À espera de aprovação'
  if (estado === 'Concluído') return temCodigo ? 'Ativa' : 'Instalado'
  if (estado === 'Revogado') return 'Revogada'
  if (estado === 'Rejeitado') return 'Recusado'
  return estado
}

/** Formata uma data ISO no formato português (dia/mês/ano). */
export function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-PT')
}

/** O histórico de um pedido: cada alteração, da mais antiga para a mais recente. */
function Historico({ linhas }: { linhas: LinhaHistorico[] }) {
  return (
    <ol className="historico">
      {linhas.map((linha) => (
        <li key={linha.timestamp}>
          <span className="historico-quando">{new Date(linha.timestamp).toLocaleString('pt-PT')}</span>
          <span>
            <strong>{linha.estado}</strong> por {linha.autor}
          </span>
          {linha.motivo && <span className="historico-comentario">Motivo: {linha.motivo}</span>}
          {linha.comentario && <span className="historico-comentario">«{linha.comentario}»</span>}
        </li>
      ))}
    </ol>
  )
}

/** As chaves ativas, como etiquetas. */
function ChavesAtivas({ pedidos }: { pedidos: MeuPedido[] }) {
  const ativas = pedidos.filter((p) => p.codigo !== null)
  if (ativas.length === 0) {
    return (
      <p className="vazio">
        Ainda não tem chaves ativas. <Link to="/pedir">Pedir uma chave</Link>
      </p>
    )
  }
  return (
    <div className="etiquetas">
      {ativas.map((p) => (
        <EtiquetaChave
          key={p.id_pedido}
          software={p.software}
          codigo={p.codigo!}
          detalhe={`Pedida a ${formatarData(p.data_pedido)}`}
          aviso={p.licenca_expirada ? 'A licença desta chave já passou a validade.' : undefined}
        />
      ))}
    </div>
  )
}

/** Ecrã com as chaves ativas e a lista de pedidos. */
function MinhasChaves() {
  const [pedidos, setPedidos] = useState<MeuPedido[] | null>(null)
  const [erro, setErro] = useState('')
  // Histórico aberto: o número do pedido e as suas linhas.
  const [aberto, setAberto] = useState<{ id: number; linhas: LinhaHistorico[] } | null>(null)

  useEffect(() => {
    listarMeusPedidos()
      .then(setPedidos)
      .catch(() => setErro('Não foi possível carregar as suas chaves. Recarregue a página.'))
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
      <ChavesAtivas pedidos={pedidos} />

      {pedidos.length > 0 && (
        <div className="bloco">
          <h2>Os meus pedidos</h2>
          <div className="tabela">
            <table>
              <thead>
                <tr>
                  <th>Software</th>
                  <th className="coluna-opcional">Pedido em</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pedidos.map((pedido) => (
                  <Fragment key={pedido.id_pedido}>
                    <tr>
                      <td>{pedido.software}</td>
                      <td className="coluna-opcional">{formatarData(pedido.data_pedido)}</td>
                      <td>
                        <Estado texto={rotuloEstado(pedido.estado, pedido.codigo !== null)} />
                      </td>
                      <td className="celula-acao">
                        <button
                          type="button"
                          className="botao-secundario botao-pequeno"
                          aria-expanded={aberto?.id === pedido.id_pedido}
                          onClick={() => alternarHistorico(pedido.id_pedido)}
                        >
                          {aberto?.id === pedido.id_pedido ? 'Fechar histórico' : 'Histórico'}
                        </button>
                      </td>
                    </tr>
                    {aberto?.id === pedido.id_pedido && (
                      <tr className="linha-historico">
                        <td colSpan={4}>
                          <Historico linhas={aberto.linhas} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}

export default MinhasChaves
