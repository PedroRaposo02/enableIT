// Cabeçalho fixo (camada de apresentação): marca, menu, quem tem a sessão e «Sair».
import { useState } from 'react'
import { NavLink } from 'react-router'
import { sair, type Utilizador } from '../api.ts'
import './Cabecalho.css'

/**
 * Quem vê o menu «Aprovações»: quem tem pessoas a seu cargo, técnicos e administradores.
 * (Só esconde o menu; quem decide o que cada um pode fazer é o backend.)
 */
export function podeAprovar(utilizador: Utilizador): boolean {
  return utilizador.e_responsavel || utilizador.perfil !== 'Colaborador'
}

/** Desenho de uma chave, usado na marca. Decorativo: os leitores de ecrã ignoram-no. */
export function IconeChave() {
  return (
    <svg className="icone-chave" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="7.5" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 12h9M17 12v3.5M20 12v2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Quem vê o menu «Entregas»: técnicos e administradores (quem entrega as chaves). */
export function podeEntregar(utilizador: Utilizador): boolean {
  return utilizador.perfil === 'Técnico' || utilizador.perfil === 'Administrador'
}

type Props = {
  utilizador: Utilizador
  aoSair: () => void
}

/**
 * Cabeçalho que aparece em todas as páginas depois de entrar.
 * @param utilizador - quem tem a sessão aberta.
 * @param aoSair - chamado depois de a sessão ser fechada.
 */
function Cabecalho({ utilizador, aoSair }: Props) {
  const [aSair, setASair] = useState(false)

  async function carregarEmSair() {
    setASair(true) // o botão mostra logo «A sair…», para se ver que o clique foi aceite
    // Mesmo que o pedido falhe, o utilizador sai do ecrã.
    await sair().catch(() => {})
    aoSair()
  }

  return (
    <header className="cabecalho">
      <span className="cabecalho-marca">
        <IconeChave />
        enableIT
      </span>
      <nav className="cabecalho-menu" aria-label="Menu principal">
        <NavLink to="/chaves">As minhas chaves</NavLink>
        <NavLink to="/pedir">Pedir chave</NavLink>
        {podeAprovar(utilizador) && <NavLink to="/aprovacoes">Aprovações</NavLink>}
        {podeEntregar(utilizador) && <NavLink to="/entregas">Entregas</NavLink>}
        {/* RNF02: o menu só esconde; as rotas de admin verificam o perfil no backend. */}
        {utilizador.perfil === 'Administrador' && <NavLink to="/admin">Administração</NavLink>}
      </nav>
      <div className="cabecalho-sessao">
        <span className="cabecalho-utilizador">
          <strong>{utilizador.nome}</strong>
          <span>{utilizador.perfil}</span>
        </span>
        <button type="button" className="cabecalho-sair" onClick={carregarEmSair} disabled={aSair}>
          {aSair ? 'A sair…' : 'Sair'}
        </button>
      </div>
    </header>
  )
}

export default Cabecalho
