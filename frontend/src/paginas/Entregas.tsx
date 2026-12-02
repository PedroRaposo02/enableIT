// Página «Entregas» (camada de apresentação): o técnico assume os pedidos aprovados e entrega a chave.
// Só técnicos e administradores. Aqui (e só aqui) se vê quantas chaves livres há de cada programa.
import { useEffect, useState } from 'react'
import {
  assumirPedido,
  entregarPedido,
  ErroApi,
  listarEntregas,
  listarMotivosRejeicao,
  rejeitarNaEntrega,
  type Entrega,
  type Motivo,
  type Utilizador,
} from '../api.ts'
import FormularioMotivo from '../componentes/FormularioMotivo.tsx'
import './Aprovacoes.css'

/** Mensagem a mostrar quando um pedido à API falha. */
function mensagemDe(falha: unknown): string {
  return falha instanceof ErroApi ? falha.message : 'Não foi possível concluir a operação. Tente outra vez.'
}

/** O que há para entregar: as chaves livres, ou que é uma instalação sem chave. */
function textoDasChaves(entrega: Entrega): string {
  if (!entrega.requer_licenca) return 'Instalação, sem chave'
  if (entrega.chaves_livres === 0) return 'Sem chaves livres'
  return entrega.chaves_livres === 1 ? '1 chave livre' : `${entrega.chaves_livres} chaves livres`
}

/**
 * Aviso de um pedido em execução: quantas chaves livres há para entregar (RNG05).
 * Sem chaves, diz que não há nenhuma: o técnico espera que haja uma livre ou rejeita o pedido.
 */
function AvisoDasChaves({ entrega }: { entrega: Entrega }) {
  if (entrega.chaves_livres === 0) {
    return (
      <p role="note" className="aviso aviso-sem-chaves">
        Não há chaves disponíveis do {entrega.software}. Espere que fique uma livre, ou rejeite o pedido.
      </p>
    )
  }
  const quantas = entrega.chaves_livres === 1 ? 'Há 1 chave livre' : `Há ${entrega.chaves_livres} chaves livres`
  return (
    <p role="note" className="aviso aviso-chaves-livres">
      {quantas} do {entrega.software}. Ao entregar, o sistema escolhe uma delas.
    </p>
  )
}

type PropsCartao = {
  entrega: Entrega
  podeEntregar: boolean
  motivos: Motivo[]
  decidir: (acao: () => Promise<unknown>, textoSucesso: string) => void
}

/** Um pedido no ecrã: quem pede, o quê, para quê, e os botões do passo em que está. */
function CartaoEntrega({ entrega, podeEntregar, motivos, decidir }: PropsCartao) {
  const [aRejeitar, setARejeitar] = useState(false)
  const semChaves = entrega.requer_licenca && entrega.chaves_livres === 0
  const textoEntregar = entrega.requer_licenca ? 'Entregar chave' : 'Marcar como instalado'
  // Em execução, as chaves livres aparecem num aviso por cima dos botões (e não no canto).
  const emExecucaoComChave = entrega.estado === 'Em execução' && entrega.requer_licenca

  return (
    <li className="pendente" aria-label={`Pedido de ${entrega.colaborador}`}>
      <div className="pendente-topo">
        <p className="pendente-titulo">
          <strong>{entrega.colaborador}</strong> pede o <strong>{entrega.software}</strong>
        </p>
        {!emExecucaoComChave && (
          <p className={semChaves ? 'secundario aviso-chaves' : 'secundario'}>{textoDasChaves(entrega)}</p>
        )}
      </div>
      <blockquote className="pendente-justificacao">{entrega.justificacao}</blockquote>
      {entrega.tecnico && <p className="secundario">Assumido por {entrega.tecnico}.</p>}
      {emExecucaoComChave && <AvisoDasChaves entrega={entrega} />}
      {aRejeitar ? (
        <FormularioMotivo
          motivos={motivos}
          textoConfirmar={`Rejeitar o pedido de ${entrega.colaborador}`}
          aoCancelar={() => setARejeitar(false)}
          aoConfirmar={(idMotivo, comentario) =>
            decidir(() => rejeitarNaEntrega(entrega.id_pedido, idMotivo, comentario), `Pedido de ${entrega.colaborador} rejeitado.`)
          }
        />
      ) : (
        <div className="pendente-acoes">
          {entrega.estado === 'Aprovado' && (
            <button type="button" onClick={() => decidir(() => assumirPedido(entrega.id_pedido), `Assumiu o pedido de ${entrega.colaborador}.`)}>
              Assumir
            </button>
          )}
          {entrega.estado === 'Em execução' && podeEntregar && (
            <button
              type="button"
              disabled={semChaves}
              onClick={() => decidir(() => entregarPedido(entrega.id_pedido), `Pedido de ${entrega.colaborador} entregue.`)}
            >
              {textoEntregar}
            </button>
          )}
          {(entrega.estado === 'Aprovado' || podeEntregar) && (
            <button type="button" className="botao-secundario" onClick={() => setARejeitar(true)}>
              Rejeitar
            </button>
          )}
        </div>
      )}
    </li>
  )
}

/**
 * Ecrã com os pedidos por assumir e em execução.
 * @param utilizador - o técnico (ou admin) da sessão; só entrega o que assumiu (um admin entrega tudo).
 */
function Entregas({ utilizador }: { utilizador: Utilizador }) {
  const [entregas, setEntregas] = useState<Entrega[] | null>(null)
  const [motivos, setMotivos] = useState<Motivo[]>([])
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  function carregar() {
    listarEntregas()
      .then(setEntregas)
      .catch((falha) => setErro(mensagemDe(falha)))
  }

  useEffect(() => {
    carregar()
    listarMotivosRejeicao().then(setMotivos).catch(() => {})
  }, [])

  /** Corre a ação (assumir, entregar, rejeitar), mostra o resultado e recarrega a lista. */
  async function decidir(acao: () => Promise<unknown>, textoSucesso: string) {
    setAviso('')
    setErro('')
    try {
      await acao()
      setAviso(textoSucesso)
    } catch (falha) {
      setErro(mensagemDe(falha))
    }
    carregar()
  }

  const porAssumir = entregas?.filter((e) => e.estado === 'Aprovado') ?? []
  const emExecucao = entregas?.filter((e) => e.estado === 'Em execução') ?? []
  const podeEntregar = (e: Entrega) => e.id_tecnico === utilizador.id_utilizador || utilizador.perfil === 'Administrador'

  return (
    <section>
      <h1>Entregas</h1>
      <p className="introducao">Pedidos já aprovados. Assuma um pedido e entregue a chave (ou instale o programa).</p>
      {aviso && <p className="aviso aviso-sucesso" role="status">{aviso}</p>}
      {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}

      <h2>Por assumir ({porAssumir.length})</h2>
      {entregas && porAssumir.length === 0 && <p className="vazio">Não há pedidos por assumir.</p>}
      <ul className="pendentes">
        {porAssumir.map((e) => (
          <CartaoEntrega key={e.id_pedido} entrega={e} podeEntregar={podeEntregar(e)} motivos={motivos} decidir={decidir} />
        ))}
      </ul>

      <h2 className="bloco">Em execução ({emExecucao.length})</h2>
      {entregas && emExecucao.length === 0 && <p className="vazio">Não há pedidos em execução.</p>}
      <ul className="pendentes">
        {emExecucao.map((e) => (
          <CartaoEntrega key={e.id_pedido} entrega={e} podeEntregar={podeEntregar(e)} motivos={motivos} decidir={decidir} />
        ))}
      </ul>
    </section>
  )
}

export default Entregas
