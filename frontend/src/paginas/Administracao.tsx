// Página «Administração» (camada de apresentação): o menu das 4 consultas do administrador.
// Cada separador é uma página própria em paginas/admin/, mostrada no <Outlet />.
import { NavLink, Outlet } from 'react-router'
import './Administracao.css'

/** Moldura da área de administração, com o submenu. */
function Administracao() {
  return (
    <section>
      <h1>Administração</h1>
      <p className="introducao">Tudo o que se passa com as chaves da empresa: quem as tem, quantas sobram e o que mudou.</p>
      <nav className="submenu">
        <NavLink to="utilizadores">Utilizadores</NavLink>
        <NavLink to="software">Software</NavLink>
        <NavLink to="chaves">Chaves</NavLink>
        <NavLink to="registos">Registos de atividade</NavLink>
      </nav>
      <Outlet />
    </section>
  )
}

export default Administracao
