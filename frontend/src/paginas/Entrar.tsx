// Página «Entrar» (camada de apresentação), UC01.
// Valida o formulário no browser para dar feedback rápido; a validação a sério é no backend (RNG07).
import { useState, type FormEvent } from 'react'
import { entrar, ErroApi, type Utilizador } from '../api.ts'
import { IconeChave } from '../componentes/Cabecalho.tsx'
import './Entrar.css'

/**
 * Ecrã de login com email e palavra-passe.
 * @param aoEntrar - recebe o utilizador quando o login corre bem.
 */
function Entrar({ aoEntrar }: { aoEntrar: (utilizador: Utilizador) => void }) {
  const [email, setEmail] = useState('')
  const [palavraPasse, setPalavraPasse] = useState('')
  const [erro, setErro] = useState('')
  const [aEnviar, setAEnviar] = useState(false)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    if (!email.includes('@')) {
      setErro('Escreva um email válido (por exemplo, nome@empresa.pt).')
      return
    }
    setAEnviar(true)
    setErro('')
    try {
      aoEntrar(await entrar(email, palavraPasse))
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível ligar ao servidor. Tente outra vez.')
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <main className="entrar">
      <section className="entrar-painel">
        <p className="entrar-marca">
          <IconeChave />
          enableIT
        </p>
        <h1>As chaves de software da empresa, num só sítio.</h1>
        <p>Peça a chave de que precisa. Quando o seu responsável aprovar, o código fica à sua espera aqui.</p>
        {/* Etiqueta decorativa, a mesma forma das chaves verdadeiras depois de entrar. */}
        <div className="entrar-etiqueta" aria-hidden="true">
          <span>Power BI Pro</span>
          <span className="codigo">•••••-•••••-•••••-•••••</span>
        </div>
      </section>

      <form className="entrar-formulario" onSubmit={submeter} noValidate>
        <h2>Entrar</h2>
        <p className="secundario">Use o email e a palavra-passe da empresa.</p>

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          placeholder="nome@empresa.pt"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onInput={() => setErro('')}
          required
        />

        <label htmlFor="palavra-passe">Palavra-passe</label>
        <input
          id="palavra-passe"
          type="password"
          autoComplete="current-password"
          value={palavraPasse}
          onChange={(e) => setPalavraPasse(e.target.value)}
          required
        />

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" disabled={aEnviar}>
          Entrar
        </button>
      </form>
    </main>
  )
}

export default Entrar
