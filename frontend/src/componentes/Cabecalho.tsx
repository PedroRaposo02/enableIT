// Cabeçalho fixo (camada de apresentação): menu, nome e perfil do utilizador e «Sair».
import { NavLink } from 'react-router'
import { sair, type Utilizador } from '../api.ts'

/**
 * Quem vê o menu «Aprovações»: quem tem pessoas a seu cargo, técnicos e administradores.
 * (Só esconde o menu; quem decide o que cada um pode fazer é o backend.)
 */
export function podeAprovar(utilizador: Utilizador): boolean {
  return utilizador.e_responsavel || utilizador.perfil !== 'Colaborador'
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
  async function carregarEmSair() {
    // Mesmo que o pedido falhe, o utilizador sai do ecrã.
    await sair().catch(() => {})
    aoSair()
  }

  return (
    <header className="cabecalho">
      <span className="cabecalho-marca">enableIT</span>
      <nav className="cabecalho-menu">
        <NavLink to="/chaves">As minhas chaves</NavLink>
        <NavLink to="/pedir">Pedir chave</NavLink>
        {podeAprovar(utilizador) && <NavLink to="/aprovacoes">Aprovações</NavLink>}
        {/* RNF02: o menu só esconde; as rotas de admin verificam o perfil no backend. */}
        {utilizador.perfil === 'Administrador' && <NavLink to="/admin">Administração</NavLink>}
      </nav>
      <span className="cabecalho-utilizador">
        {utilizador.nome} · {utilizador.perfil}
      </span>
      <button type="button" onClick={carregarEmSair}>
        Sair
      </button>
    </header>
  )
}

export default Cabecalho
