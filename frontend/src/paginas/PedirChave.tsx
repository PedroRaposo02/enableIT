// Página «Pedir chave» (camada de apresentação), UC02.
// Dois passos (RNF05): escolher o programa e dizer para que é. Depois, «Pedir chave».
// O pedido vai para o responsável (RNG01) e, depois de aprovado, para o Suporte IT, que entrega a chave.
// Quem pede não tem qualquer indicação sobre chaves livres.
import { useEffect, useState, type FormEvent } from 'react'
import { ErroApi, listarSoftware, pedirChave, type Software } from '../api.ts'
import './PedirChave.css'

// Resultado do último pedido: o programa e quem o vai aprovar (null = vai logo para o Suporte IT).
type Resultado = { software: string; aprovador: string | null }

/**
 * Diz porque é que um programa não se pode pedir agora, ou devolve null se se puder.
 * @param software - linha da lista de software.
 */
function razaoParaNaoPedir(software: Software): string | null {
  if (software.em_aberto === 'tem') return software.requer_licenca ? 'Já tem esta chave' : 'Já está instalado' // RNG04
  if (software.em_aberto === 'pedido') return 'Já pediu: o pedido está em curso' // RNG04
  return null
}

/** Mostra para onde foi o pedido: para o responsável, ou logo para o Suporte IT. */
function ResultadoDoPedido({ resultado }: { resultado: Resultado }) {
  return (
    <div role="status" className="aviso aviso-sucesso">
      <p>
        <strong>Pedido do {resultado.software} enviado.</strong>{' '}
        {resultado.aprovador
          ? `Fica à espera da aprovação de ${resultado.aprovador}.`
          : 'Segue logo para o Suporte IT, que o vai tratar.'}
      </p>
      <p>Pode acompanhar o pedido em «As minhas chaves». O código aparece lá quando a chave for entregue.</p>
    </div>
  )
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
      setResultado({ software: escolhido.nome, aprovador: resposta.aprovador })
      setJustificacao('')
      setEscolhido(null)
      carregarLista() // o programa acabado de pedir passa a «Já pediu»
    } catch (falha) {
      // Num 409, a mensagem é a da regra que recusou o pedido (ex.: limite de pedidos em curso).
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível fazer o pedido. Tente outra vez.')
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <section>
      <h1>Pedir chave</h1>
      <p className="introducao">
        Escolha o programa e diga para que precisa. O pedido segue para o seu responsável e, depois de aprovado,
        para o Suporte IT.
      </p>

      {resultado && <ResultadoDoPedido resultado={resultado} />}

      <form className="pedido" onSubmit={pedir} noValidate>
        <fieldset className="passo">
          <legend>
            <span className="passo-numero">1</span> Escolha o programa
          </legend>
          <div className="opcoes">
            {lista.map((software) => {
              const razao = razaoParaNaoPedir(software)
              const detalhe = software.requer_licenca
                ? `${software.fabricante}, versão ${software.versao}`
                : `${software.fabricante}, instalação sem chave`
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
                  <span className="opcao-detalhe">{razao ?? detalhe}</span>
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
          {escolhido ? `Pedir ${escolhido.nome}` : 'Pedir'}
        </button>
      </form>
    </section>
  )
}

export default PedirChave
