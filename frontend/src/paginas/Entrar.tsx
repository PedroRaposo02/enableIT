// Página «Entrar» (camada de apresentação), UC01.
// Valida o formulário no browser para dar feedback rápido; a validação a sério é no backend (RNG07).
import { useState, type FormEvent } from 'react'
import { entrar, ErroApi, type Utilizador } from '../api.ts'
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
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível ligar ao servidor.')
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <main className="entrar">
      <form className="entrar-cartao" onSubmit={submeter} noValidate>
        <h1>enableIT</h1>
        <p>Entre com o email da empresa.</p>

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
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
