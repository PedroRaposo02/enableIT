// Página «Aprovações» (camada de apresentação), UC04.
// O responsável vê os pedidos da sua equipa. Técnicos e administradores podem ligar o filtro
// «Todos os pendentes» para decidir como substitutos (por exemplo, se o responsável não estiver).
import { useEffect, useState } from 'react'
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
  return falha instanceof ErroApi ? falha.message : 'Não foi possível concluir a operação. Tente outra vez.'
}

/**
 * Ecrã com os pedidos à espera de aprovação.
 * @param utilizador - quem tem a sessão (só técnicos e admins veem o filtro «Todos os pendentes»).
 */
function Aprovacoes({ utilizador }: { utilizador: Utilizador }) {
  // Só técnicos e administradores decidem em substituição do responsável (o backend confirma).
  const eSubstituto = utilizador.perfil === 'Técnico' || utilizador.perfil === 'Administrador'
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
      <p className="introducao">
        Pedidos à espera da sua decisão. Ao aprovar, o pedido segue para o Suporte IT, que entrega a chave.
      </p>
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
      {pendentes && pendentes.length === 0 && <p className="vazio">Não há pedidos à espera da sua aprovação.</p>}
      {pendentes && pendentes.length > 0 && (
        <ul className="pendentes">
          {pendentes.map((p) => (
            <li key={p.id_pedido} className="pendente" aria-label={`Pedido de ${p.colaborador}`}>
              <div className="pendente-topo">
                <p className="pendente-titulo">
                  <strong>{p.colaborador}</strong> pede o <strong>{p.software}</strong>
                </p>
                <p className="secundario">
                  {new Date(p.data_pedido).toLocaleDateString('pt-PT')}
                  {todos && p.aprovador && `, responsável: ${p.aprovador}`}
                </p>
              </div>
              <blockquote className="pendente-justificacao">{p.justificacao}</blockquote>
              {aRejeitar === p.id_pedido ? (
                <FormularioMotivo
                  motivos={motivos}
                  textoConfirmar={`Rejeitar o pedido de ${p.colaborador}`}
                  aoCancelar={() => setARejeitar(null)}
                  aoConfirmar={(idMotivo, comentario) =>
                    decidir(() => rejeitarPedido(p.id_pedido, idMotivo, comentario), `Pedido de ${p.colaborador} rejeitado.`)
                  }
                />
              ) : (
                <div className="pendente-acoes">
                  <button
                    type="button"
                    onClick={() => decidir(() => aprovarPedido(p.id_pedido), `Pedido de ${p.colaborador} aprovado. Segue para o Suporte IT.`)}
                  >
                    Aprovar
                  </button>
                  <button type="button" className="botao-secundario" onClick={() => setARejeitar(p.id_pedido)}>
                    Rejeitar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Aprovacoes
