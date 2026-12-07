// Tabela de pedidos com o histórico de cada um (camada de apresentação), UC03.
// Usada em «As minhas chaves» (os pedidos de quem entrou) e na ficha do utilizador da administração.
// O histórico vem da API (GET /api/pedidos/{id}/historico), que só o mostra ao dono ou a um admin.
import { Fragment, useState } from 'react'
import { obterHistorico, type LinhaHistorico, type MeuPedido } from '../api.ts'
import Estado from './Estado.tsx'
import './TabelaPedidos.css'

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

/**
 * O histórico de um pedido: cada alteração, da mais antiga para a mais recente.
 * A primeira linha é sempre o pedido feito, com o estado em que ficou: pode nascer «Pendente de aprovação»,
 * logo «Aprovado» (sem responsável, ou pedido de um técnico) ou «Rejeitado» (quando uma regra o recusa).
 */
function Historico({ linhas }: { linhas: LinhaHistorico[] }) {
  return (
    <ol className="historico">
      {linhas.map((linha, posicao) => (
        <li key={linha.timestamp}>
          <span className="historico-quando">{new Date(linha.timestamp).toLocaleString('pt-PT')}</span>
          {posicao === 0 ? (
            <>
              <span>
                <strong>Pedido feito</strong> por {linha.autor}
              </span>
              <span className="historico-comentario">Ficou: {linha.estado}</span>
            </>
          ) : (
            <span>
              <strong>{linha.estado}</strong> por {linha.autor}
            </span>
          )}
          {linha.motivo && <span className="historico-comentario">Motivo: {linha.motivo}</span>}
          {linha.comentario && <span className="historico-comentario">«{linha.comentario}»</span>}
        </li>
      ))}
    </ol>
  )
}

type Props = {
  pedidos: MeuPedido[]
  mostrarNumero?: boolean // a administração mostra também o n.º do pedido
}

/** Tabela com os pedidos; «Histórico» abre (e fecha) as alterações de um pedido por baixo da linha. */
function TabelaPedidos({ pedidos, mostrarNumero = false }: Props) {
  // Histórico aberto: o número do pedido e as suas linhas (só um de cada vez).
  const [aberto, setAberto] = useState<{ id: number; linhas: LinhaHistorico[] } | null>(null)
  const [erro, setErro] = useState('')
  const colunas = mostrarNumero ? 5 : 4

  async function alternarHistorico(idPedido: number) {
    setErro('')
    if (aberto?.id === idPedido) return setAberto(null)
    try {
      setAberto({ id: idPedido, linhas: await obterHistorico(idPedido) })
    } catch {
      setErro('Não foi possível carregar o histórico. Tente outra vez.')
    }
  }

  return (
    <>
      {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}
      <div className="tabela">
        <table>
          <thead>
            <tr>
              {mostrarNumero && <th>Pedido</th>}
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
                  {mostrarNumero && <td>{pedido.id_pedido}</td>}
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
                    <td colSpan={colunas}>
                      <Historico linhas={aberto.linhas} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default TabelaPedidos
