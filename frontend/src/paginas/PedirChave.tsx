// Página «Pedir chave» (camada de apresentação), UC02.
// Dois passos (RNF05): escrever a justificação e carregar em «Pedir chave» no software.
// O pedido fica à espera de aprovação do responsável (RNG01), exceto no topo da hierarquia.
import { useEffect, useState } from 'react'
import { ErroApi, listarSoftware, pedirChave, type Software } from '../api.ts'
import BotaoCopiar from '../componentes/BotaoCopiar.tsx'
import './PedirChave.css'

// Resultado do último pedido: o código (entregue logo) ou o nome de quem vai aprovar.
type Resultado = { software: string; codigo: string | null; aprovador: string | null }

/**
 * Diz o que aparece na coluna «Chaves livres».
 * @param software - linha da lista de software.
 * @returns O número de chaves livres, ou a razão para não se poder pedir.
 */
function textoChavesLivres(software: Software): string {
  if (!software.requer_licenca) return 'Não precisa de chave'
  if (software.chaves_livres === 0) return 'Sem chaves livres'
  return String(software.chaves_livres)
}

/** Ecrã com a lista de software e o resultado do pedido (o código ou a recusa). */
function PedirChave() {
  const [lista, setLista] = useState<Software[]>([])
  const [justificacao, setJustificacao] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [erro, setErro] = useState('')
  const [aEnviar, setAEnviar] = useState(false)

  function carregarLista() {
    listarSoftware()
      .then(setLista)
      .catch(() => setErro('Não foi possível carregar a lista de software.'))
  }

  useEffect(carregarLista, [])

  async function pedir(software: Software) {
    setResultado(null)
    setErro('')
    // RNF04: a justificação é obrigatória (o backend confirma outra vez).
    if (!justificacao.trim()) {
      setErro('Escreva uma justificação antes de pedir a chave.')
      return
    }
    setAEnviar(true)
    try {
      const resposta = await pedirChave(software.id_software, justificacao)
      setResultado({ software: software.nome, codigo: resposta.codigo, aprovador: resposta.aprovador })
      setJustificacao('')
    } catch (falha) {
      // Num 409, a mensagem é a da regra que recusou o pedido (ex.: limite de chaves).
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível fazer o pedido.')
    } finally {
      setAEnviar(false)
      carregarLista() // as chaves livres mudaram
    }
  }

  return (
    <section>
      <h1>Pedir chave</h1>

      {resultado?.codigo && (
        <div className="aviso aviso-sucesso" role="status">
          <p>
            A sua chave do <strong>{resultado.software}</strong>:
          </p>
          <p className="codigo-chave">
            <code>{resultado.codigo}</code> <BotaoCopiar texto={resultado.codigo} />
          </p>
        </div>
      )}
      {resultado && !resultado.codigo && (
        // RNG01: o pedido vai para o responsável; o código aparece em «As minhas chaves» depois de aprovado.
        <p className="aviso aviso-sucesso" role="status">
          Pedido do <strong>{resultado.software}</strong> enviado. Fica à espera da aprovação de{' '}
          {resultado.aprovador}. Quando for aprovado, o código aparece em «As minhas chaves».
        </p>
      )}
      {erro && (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      )}

      <label htmlFor="justificacao">Justificação</label>
      <textarea
        id="justificacao"
        rows={2}
        maxLength={500}
        placeholder="Para que precisa do software?"
        value={justificacao}
        onChange={(e) => setJustificacao(e.target.value)}
      />

      <table>
        <thead>
          <tr>
            <th>Software</th>
            <th>Fabricante</th>
            <th>Versão</th>
            <th>Chaves livres</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {lista.map((software) => (
            <tr key={software.id_software}>
              <td>{software.nome}</td>
              <td>{software.fabricante}</td>
              <td>{software.versao}</td>
              <td>{textoChavesLivres(software)}</td>
              <td>
                <button
                  type="button"
                  onClick={() => pedir(software)}
                  disabled={aEnviar || !software.requer_licenca || software.chaves_livres === 0}
                >
                  Pedir chave
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default PedirChave
