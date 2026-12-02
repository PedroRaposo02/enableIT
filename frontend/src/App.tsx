// Componente raiz da aplicação (camada de apresentação).
// Sem sessão, mostra só o ecrã Entrar. Com sessão, mostra o cabeçalho e as páginas que o perfil pode usar;
// as outras mostram «Sem permissão».
// As permissões verificam-se sempre no backend; aqui só se escolhe o que mostrar.
import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { definirAoPerderSessao, obterEu, type Utilizador } from './api.ts'
import Cabecalho, { podeAprovar, podeEntregar } from './componentes/Cabecalho.tsx'
import Chaves from './paginas/admin/Chaves.tsx'
import Registos from './paginas/admin/Registos.tsx'
import Software from './paginas/admin/Software.tsx'
import FichaDoUtilizador from './paginas/admin/Utilizador.tsx'
import Utilizadores from './paginas/admin/Utilizadores.tsx'
import Administracao from './paginas/Administracao.tsx'
import Aprovacoes from './paginas/Aprovacoes.tsx'
import Entrar from './paginas/Entrar.tsx'
import Entregas from './paginas/Entregas.tsx'
import MinhasChaves from './paginas/MinhasChaves.tsx'
import PedirChave from './paginas/PedirChave.tsx'
import SemPermissao from './paginas/SemPermissao.tsx'

/**
 * Página inicial de cada perfil (UC01): «Administração» para administradores, «As minhas chaves» para os outros.
 * @param utilizador - o utilizador da sessão.
 */
function paginaInicial(utilizador: Utilizador): string {
  return utilizador.perfil === 'Administrador' ? '/admin' : '/chaves'
}

/**
 * Aplicação enableIT: controla a sessão e as rotas.
 * @returns O ecrã Entrar (sem sessão) ou as páginas da aplicação.
 */
function App() {
  const [utilizador, setUtilizador] = useState<Utilizador | null>(null)
  const [aVerificar, setAVerificar] = useState(true)

  // Ao abrir a aplicação, pergunta à API se já há uma sessão aberta (cookie).
  useEffect(() => {
    definirAoPerderSessao(() => setUtilizador(null))
    obterEu()
      .then(setUtilizador)
      .catch(() => setUtilizador(null))
      .finally(() => setAVerificar(false))
  }, [])

  /**
   * Depois de entrar, vai sempre para a página inicial do perfil. Sem isto, ficava o endereço
   * de quem saiu antes (por exemplo, as «Entregas» de um administrador).
   */
  function aoEntrar(quemEntrou: Utilizador) {
    window.history.replaceState(null, '', paginaInicial(quemEntrou))
    setUtilizador(quemEntrou)
  }

  if (aVerificar) return null
  if (!utilizador) return <Entrar aoEntrar={aoEntrar} />
  const inicio = paginaInicial(utilizador)
  // RNF02: uma página que o perfil não pode usar mostra «Sem permissão» (o backend recusa os dados na mesma).
  const semPermissao = <SemPermissao paginaInicial={inicio} />
  const eAdmin = utilizador.perfil === 'Administrador'

  return (
    <BrowserRouter>
      <Cabecalho utilizador={utilizador} aoSair={() => setUtilizador(null)} />
      <main className="pagina">
        <Routes>
          <Route path="/pedir" element={<PedirChave />} />
          <Route path="/chaves" element={<MinhasChaves />} />
          <Route
            path="/aprovacoes"
            element={podeAprovar(utilizador) ? <Aprovacoes utilizador={utilizador} /> : semPermissao}
          />
          <Route path="/entregas" element={podeEntregar(utilizador) ? <Entregas utilizador={utilizador} /> : semPermissao} />
          {eAdmin ? (
            <Route path="/admin" element={<Administracao />}>
              <Route index element={<Navigate to="utilizadores" replace />} />
              <Route path="utilizadores" element={<Utilizadores />} />
              <Route path="utilizadores/:idUtilizador" element={<FichaDoUtilizador />} />
              <Route path="software" element={<Software />} />
              <Route path="chaves" element={<Chaves />} />
              <Route path="registos" element={<Registos />} />
            </Route>
          ) : (
            <Route path="/admin/*" element={semPermissao} />
          )}
          {/* Qualquer outro caminho leva à página inicial do perfil. */}
          <Route path="*" element={<Navigate to={inicio} replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  )
}

export default App
