// Página «Aprovações» (camada de apresentação), UC04.
// O responsável vê os pedidos da sua equipa. Técnicos e administradores podem ligar o filtro
// «Todos os pendentes» para decidir como substitutos (por exemplo, se o responsável não estiver).
import { Fragment, useEffect, useState } from 'react'
import {
  aprovarPedido,
  ErroApi,
  listarAprovacoes,
  listarMotivosRejeicao,
  rejeitarPedido,
  type Motivo,
  type PedidoPendente,
  type Utilizador,
} from '../api.ts'
import FormularioMotivo from '../componentes/FormularioMotivo.tsx'
import './Aprovacoes.css'

/** Mensagem a mostrar quando um pedido à API falha. */
function mensagemDe(falha: unknown): string {
  return falha instanceof ErroApi ? falha.message : 'Não foi possível concluir a operação.'
}

/**
 * Ecrã com os pedidos à espera de aprovação.
 * @param utilizador - quem tem a sessão (só técnicos e admins veem o filtro «Todos os pendentes»).
 */
function Aprovacoes({ utilizador }: { utilizador: Utilizador }) {
  const eSubstituto = utilizador.perfil !== 'Colaborador'
  const [todos, setTodos] = useState(false)
  const [pendentes, setPendentes] = useState<PedidoPendente[] | null>(null)
  const [motivos, setMotivos] = useState<Motivo[]>([])
  const [aRejeitar, setARejeitar] = useState<number | null>(null)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  function carregar(verTodos: boolean) {
    listarAprovacoes(verTodos)
      .then(setPendentes)
      .catch((falha) => setErro(mensagemDe(falha)))
  }

  useEffect(() => carregar(todos), [todos])
  useEffect(() => {
    listarMotivosRejeicao().then(setMotivos).catch(() => {})
  }, [])

  /** Corre a decisão (aprovar ou rejeitar), mostra o resultado e recarrega a lista. */
  async function decidir(acao: () => Promise<unknown>, textoSucesso: string) {
    setAviso('')
    setErro('')
    try {
      await acao()
      setAviso(textoSucesso)
    } catch (falha) {
      setErro(mensagemDe(falha))
    }
    setARejeitar(null)
    carregar(todos)
  }

  return (
    <section>
      <h1>Aprovações</h1>
      {eSubstituto && (
        <label className="filtro-todos">
          <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} />
          Todos os pendentes (decidir em substituição do responsável)
        </label>
      )}
      {aviso && (
        <p className="aviso aviso-sucesso" role="status">
          {aviso}
        </p>
      )}
      {erro && (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      )}
      {pendentes && pendentes.length === 0 && <p>Não há pedidos à espera da sua aprovação.</p>}
      {pendentes && pendentes.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Colaborador</th>
              <th>Software</th>
              <th>Justificação</th>
              <th>Responsável</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {pendentes.map((p) => (
              <Fragment key={p.id_pedido}>
                <tr>
                  <td>{new Date(p.data_pedido).toLocaleDateString('pt-PT')}</td>
                  <td>{p.colaborador}</td>
                  <td>{p.software}</td>
                  <td>{p.justificacao}</td>
                  <td>{p.aprovador}</td>
                  <td className="acoes">
                    <button
                      type="button"
                      onClick={() => decidir(() => aprovarPedido(p.id_pedido), `Pedido de ${p.colaborador} aprovado. A chave foi entregue.`)}
                    >
                      Aprovar
                    </button>
                    <button type="button" className="botao-secundario" onClick={() => setARejeitar(p.id_pedido)}>
                      Rejeitar
                    </button>
                  </td>
                </tr>
                {aRejeitar === p.id_pedido && (
                  <tr>
                    <td colSpan={6}>
                      <FormularioMotivo
                        motivos={motivos}
                        textoConfirmar={`Rejeitar o pedido de ${p.colaborador}`}
                        aoCancelar={() => setARejeitar(null)}
                        aoConfirmar={(idMotivo, comentario) =>
                          decidir(() => rejeitarPedido(p.id_pedido, idMotivo, comentario), `Pedido de ${p.colaborador} rejeitado.`)
                        }
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default Aprovacoes
