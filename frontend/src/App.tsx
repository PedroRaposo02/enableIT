// Componente raiz da aplicação (camada de apresentação).
// Sem sessão, mostra só o ecrã Entrar. Com sessão, mostra o cabeçalho e as páginas.
// As permissões verificam-se sempre no backend; aqui só se escolhe o que mostrar.
import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { definirAoPerderSessao, obterEu, type Utilizador } from './api.ts'
import Cabecalho from './componentes/Cabecalho.tsx'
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

  if (aVerificar) return null
  if (!utilizador) return <Entrar aoEntrar={setUtilizador} />
  // UC01: a página inicial do administrador é a «Administração»; a dos outros, «As minhas chaves».
  const eAdmin = utilizador.perfil === 'Administrador'

  return (
    <BrowserRouter>
      <Cabecalho utilizador={utilizador} aoSair={() => setUtilizador(null)} />
      <main className="pagina">
        <Routes>
          <Route path="/pedir" element={<PedirChave />} />
          <Route path="/chaves" element={<MinhasChaves />} />
          <Route path="/aprovacoes" element={<Aprovacoes utilizador={utilizador} />} />
          <Route path="/entregas" element={<Entregas utilizador={utilizador} />} />
          {eAdmin && (
            <Route path="/admin" element={<Administracao />}>
              <Route index element={<Navigate to="utilizadores" replace />} />
              <Route path="utilizadores" element={<Utilizadores />} />
              <Route path="utilizadores/:idUtilizador" element={<FichaDoUtilizador />} />
              <Route path="software" element={<Software />} />
              <Route path="chaves" element={<Chaves />} />
              <Route path="registos" element={<Registos />} />
            </Route>
          )}
          {/* Qualquer outro caminho leva à página inicial do perfil. */}
          <Route path="*" element={<Navigate to={eAdmin ? '/admin' : '/chaves'} replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  )
}

export default App
