// Página «Pedir chave» (camada de apresentação), UC02.
// Dois passos (RNF05): escolher o programa e dizer para que é. Depois, «Pedir chave».
// O pedido fica à espera de aprovação do responsável (RNG01), exceto no topo da hierarquia.
import { useEffect, useState, type FormEvent } from 'react'
import { ErroApi, listarSoftware, pedirChave, type Software } from '../api.ts'
import EtiquetaChave from '../componentes/EtiquetaChave.tsx'
import './PedirChave.css'

// Resultado do último pedido: o código (entregue logo) ou o nome de quem vai aprovar.
type Resultado = { software: string; codigo: string | null; aprovador: string | null }

/** Mostra o que aconteceu ao pedido: a chave (topo da hierarquia) ou quem vai aprovar. */
function ResultadoDoPedido({ resultado }: { resultado: Resultado }) {
  if (resultado.codigo) {
    return (
      <div role="status" className="resultado">
        <p>A sua chave do {resultado.software} está pronta.</p>
        <EtiquetaChave software={resultado.software} codigo={resultado.codigo} nova />
      </div>
    )
  }
  // RNG01: o pedido vai para o responsável; o código aparece em «As minhas chaves» depois de aprovado.
  return (
    <div role="status" className="aviso aviso-sucesso">
      <p>
        <strong>Pedido do {resultado.software} enviado.</strong> Fica à espera da aprovação de {resultado.aprovador}.
      </p>
      <p>Quando for aprovado, o código aparece em «As minhas chaves».</p>
    </div>
  )
}

/**
 * Diz porque é que um programa não se pode pedir agora, ou devolve null se se puder.
 * @param software - linha da lista de software.
 */
function razaoParaNaoPedir(software: Software): string | null {
  if (!software.requer_licenca) return 'Não precisa de chave' // RNG09
  if (software.em_aberto === 'tem') return 'Já tem esta chave' // RNG04
  if (software.em_aberto === 'pedido') return 'Já pediu: à espera de aprovação' // RNG04
  return null
}

/** Ecrã com a escolha do programa, a justificação e o resultado do pedido. */
function PedirChave() {
  const [lista, setLista] = useState<Software[]>([])
  const [escolhido, setEscolhido] = useState<Software | null>(null)
  const [justificacao, setJustificacao] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [erro, setErro] = useState('')
  const [aEnviar, setAEnviar] = useState(false)

  function carregarLista() {
    listarSoftware()
      .then(setLista)
      .catch(() => setErro('Não foi possível carregar a lista de software. Recarregue a página.'))
  }

  useEffect(carregarLista, [])

  async function pedir(evento: FormEvent) {
    evento.preventDefault()
    setResultado(null)
    setErro('')
    // RNF04: software e justificação são obrigatórios (o backend confirma outra vez).
    if (!escolhido) return setErro('Escolha o programa de que precisa.')
    if (!justificacao.trim()) return setErro('Escreva para que precisa do programa.')
    setAEnviar(true)
    try {
      const resposta = await pedirChave(escolhido.id_software, justificacao)
      setResultado({ software: escolhido.nome, codigo: resposta.codigo, aprovador: resposta.aprovador })
      setJustificacao('')
      setEscolhido(null)
      carregarLista() // o programa acabado de pedir passa a «Já pediu»
    } catch (falha) {
      // Num 409, a mensagem é a da regra que recusou o pedido (ex.: limite de chaves).
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível fazer o pedido. Tente outra vez.')
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <section>
      <h1>Pedir chave</h1>
      <p className="introducao">Escolha o programa e diga para que precisa. O pedido segue para o seu responsável.</p>

      {resultado && <ResultadoDoPedido resultado={resultado} />}

      <form className="pedido" onSubmit={pedir} noValidate>
        <fieldset className="passo">
          <legend>
            <span className="passo-numero">1</span> Escolha o programa
          </legend>
          <div className="opcoes">
            {lista.map((software) => {
              const razao = razaoParaNaoPedir(software)
              return (
                <label key={software.id_software} className={razao ? 'opcao opcao-indisponivel' : 'opcao'}>
                  <input
                    type="radio"
                    name="software"
                    value={software.id_software}
                    checked={escolhido?.id_software === software.id_software}
                    disabled={razao !== null}
                    onChange={() => setEscolhido(software)}
                  />
                  <span className="opcao-nome">{software.nome}</span>
                  {/* As chaves livres não se mostram (só ao admin). */}
                  <span className="opcao-detalhe">{razao ?? `${software.fabricante}, versão ${software.versao}`}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="passo">
          <legend>
            <span className="passo-numero">2</span> Diga para que precisa
          </legend>
          <label htmlFor="justificacao" className="sr-only">
            Justificação
          </label>
          <textarea
            id="justificacao"
            rows={3}
            maxLength={500}
            placeholder="Por exemplo: preparar os relatórios mensais da equipa."
            value={justificacao}
            onChange={(e) => setJustificacao(e.target.value)}
          />
        </fieldset>

        {erro && (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" className="pedido-enviar" disabled={aEnviar}>
          {escolhido ? `Pedir chave do ${escolhido.nome}` : 'Pedir chave'}
        </button>
      </form>
    </section>
  )
}

export default PedirChave
