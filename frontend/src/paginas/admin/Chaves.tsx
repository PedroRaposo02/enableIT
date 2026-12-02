// Administração · Chaves (camada de apresentação), UC10 e UC11.
// Cada chave em uso tem o botão «Revogar», que pede o motivo e o comentário antes de confirmar.
// «Nova chave» abre o modal para criar uma chave (para testar).
import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ErroApi, listarLicencas, listarMotivosRevogacao, revogarChave, type Licenca, type Motivo } from '../../api.ts'
import Estado from '../../componentes/Estado.tsx'
import FormularioMotivo from '../../componentes/FormularioMotivo.tsx'
import NovaChave from './NovaChave.tsx'

/** Tabela com todas as chaves, quem as usa e o botão «Revogar». */
function Chaves() {
  const [lista, setLista] = useState<Licenca[]>([])
  const [motivos, setMotivos] = useState<Motivo[]>([])
  const [aRevogar, setARevogar] = useState<string | null>(null) // id_licenca com o formulário aberto
  const [aCriar, setACriar] = useState(false) // modal «Nova chave» aberto
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  function carregar() {
    listarLicencas()
      .then(setLista)
      .catch(() => setErro('Não foi possível carregar as chaves.'))
  }

  useEffect(() => {
    carregar()
    listarMotivosRevogacao().then(setMotivos).catch(() => {})
  }, [])

  /** UC11: revoga e recarrega a lista (a chave passa a «Revogada» e nunca volta a ser entregue). */
  async function revogar(chave: Licenca, idMotivo: string, comentario: string) {
    setAviso('')
    setErro('')
    try {
      await revogarChave(chave.id_pedido!, idMotivo, comentario)
      setAviso(`Chave ${chave.id_licenca} revogada. Fica «Revogada» e não volta a ser entregue.`)
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível revogar a chave.')
    }
    setARevogar(null)
    carregar()
  }

  /** Fecha o modal, mostra o id da chave criada e recarrega a lista. */
  function aoCriar(licenca: { id_licenca: string; software: string }) {
    setACriar(false)
    setErro('')
    setAviso(`Chave ${licenca.id_licenca} do ${licenca.software} criada. Já está livre para ser entregue.`)
    carregar()
  }

  return (
    <>
      <div className="barra-acoes">
        <button type="button" onClick={() => { setAviso(''); setACriar(true) }}>
          Nova chave
        </button>
      </div>
      <NovaChave aberto={aCriar} aoFechar={() => setACriar(false)} aoCriar={aoCriar} />
      {aviso && <p className="aviso aviso-sucesso" role="status">{aviso}</p>}
      {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}
      <div className="tabela">
      <table>
        <thead>
          <tr>
            <th>Chave</th>
            <th>Software</th>
            <th>Código</th>
            <th>Estado</th>
            <th>Validade</th>
            <th>Em uso por</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {lista.map((chave) => (
            <Fragment key={chave.id_licenca}>
              <tr>
                <td>{chave.id_licenca}</td>
                <td>{chave.software}</td>
                <td><code>{chave.codigo}</code></td>
                <td><Estado texto={chave.estado} /></td>
                <td>{new Date(chave.data_fim_validade).toLocaleDateString('pt-PT')}</td>
                <td>
                  {chave.id_utilizador ? (
                    <Link to={`../utilizadores/${chave.id_utilizador}`}>{chave.em_uso_por}</Link>
                  ) : (
                    <span className="livre">livre</span>
                  )}
                </td>
                <td>
                  {chave.em_uso_por && (
                    <button type="button" className="botao-secundario botao-pequeno" onClick={() => setARevogar(chave.id_licenca)}>
                      Revogar
                    </button>
                  )}
                </td>
              </tr>
              {aRevogar === chave.id_licenca && (
                <tr>
                  <td colSpan={7}>
                    <FormularioMotivo
                      motivos={motivos}
                      textoConfirmar={`Revogar a chave de ${chave.em_uso_por}`}
                      aoCancelar={() => setARevogar(null)}
                      aoConfirmar={(idMotivo, comentario) => revogar(chave, idMotivo, comentario)}
                    />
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

export default Chaves
