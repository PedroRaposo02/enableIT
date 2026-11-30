// Administração · Ficha de um utilizador (camada de apresentação).
// Os dados da pessoa, as chaves ativas (com «Revogar», UC11) e todos os pedidos dela.
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ErroApi, listarMotivosRevogacao, obterFichaUtilizador, revogarChave, type FichaUtilizador, type Motivo, type MeuPedido } from '../../api.ts'
import Estado from '../../componentes/Estado.tsx'
import EtiquetaChave from '../../componentes/EtiquetaChave.tsx'
import FormularioMotivo from '../../componentes/FormularioMotivo.tsx'
import { formatarData, rotuloEstado } from '../MinhasChaves.tsx'

/** Tabela com todos os pedidos da pessoa, do mais recente para o mais antigo. */
function TabelaPedidos({ pedidos }: { pedidos: MeuPedido[] }) {
  if (pedidos.length === 0) return <p className="vazio">Esta pessoa ainda não fez nenhum pedido.</p>
  return (
    <div className="tabela">
      <table>
        <thead>
          <tr>
            <th>Pedido</th>
            <th>Software</th>
            <th className="coluna-opcional">Pedido em</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {pedidos.map((p) => (
            <tr key={p.id_pedido}>
              <td>{p.id_pedido}</td>
              <td>{p.software}</td>
              <td className="coluna-opcional">{formatarData(p.data_pedido)}</td>
              <td>
                <Estado texto={rotuloEstado(p.estado, p.codigo !== null)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Ficha do utilizador: dados, chaves ativas (com «Revogar») e pedidos. */
function Utilizador() {
  const { idUtilizador = '' } = useParams()
  const [ficha, setFicha] = useState<FichaUtilizador | null>(null)
  const [motivos, setMotivos] = useState<Motivo[]>([])
  const [aRevogar, setARevogar] = useState<MeuPedido | null>(null)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  const carregar = useCallback(() => {
    obterFichaUtilizador(idUtilizador)
      .then(setFicha)
      .catch((falha) => setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível carregar a ficha.'))
  }, [idUtilizador])

  useEffect(() => {
    carregar()
    listarMotivosRevogacao().then(setMotivos).catch(() => {})
  }, [carregar])

  /** UC11: revoga a chave e recarrega a ficha (a chave passa a «Revogada»). */
  async function revogar(pedido: MeuPedido, idMotivo: string, comentario: string) {
    setAviso('')
    setErro('')
    try {
      await revogarChave(pedido.id_pedido, idMotivo, comentario)
      setAviso(`Chave do ${pedido.software} revogada. Já está livre para outro pedido.`)
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível revogar a chave.')
    }
    setARevogar(null)
    carregar()
  }

  if (erro && !ficha) return <p className="aviso aviso-erro">{erro}</p>
  if (!ficha) return null
  const { utilizador, pedidos } = ficha
  const ativas = pedidos.filter((p) => p.codigo !== null)

  return (
    <>
      <p>
        <Link to="..">Voltar aos utilizadores</Link>
      </p>
      <h2>{utilizador.nome}</h2>
      <dl className="ficha">
        <dt>Email</dt>
        <dd>{utilizador.email}</dd>
        <dt>Departamento</dt>
        <dd>{utilizador.departamento}</dd>
        <dt>Perfil</dt>
        <dd>{utilizador.perfil}</dd>
        <dt>Responsável</dt>
        <dd>{utilizador.responsavel ?? 'Nenhum (topo da hierarquia)'}</dd>
      </dl>

      {aviso && <p className="aviso aviso-sucesso" role="status">{aviso}</p>}
      {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}

      <h3 className="ficha-titulo">Chaves ativas ({ativas.length})</h3>
      {ativas.length === 0 && <p className="vazio">Sem chaves ativas.</p>}
      <div className="ficha-etiquetas">
        {ativas.map((p) => (
          <EtiquetaChave
            key={p.id_pedido}
            software={p.software}
            codigo={p.codigo!}
            detalhe={`Pedida a ${formatarData(p.data_pedido)}`}
            acao={
              <button type="button" className="botao-secundario botao-pequeno" onClick={() => setARevogar(p)}>
                Revogar
              </button>
            }
          />
        ))}
      </div>
      {aRevogar && (
        <FormularioMotivo
          motivos={motivos}
          textoConfirmar={`Revogar a chave do ${aRevogar.software}`}
          aoCancelar={() => setARevogar(null)}
          aoConfirmar={(idMotivo, comentario) => revogar(aRevogar, idMotivo, comentario)}
        />
      )}

      <h3 className="ficha-titulo">Pedidos</h3>
      <TabelaPedidos pedidos={pedidos} />
    </>
  )
}

export default Utilizador
