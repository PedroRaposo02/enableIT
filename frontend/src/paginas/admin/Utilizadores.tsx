// Administração · Utilizadores (camada de apresentação), UC09.
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listarUtilizadoresAdmin, type UtilizadorAdmin } from '../../api.ts'

/** Tabela com todos os utilizadores, o responsável e as chaves ativas. */
function Utilizadores() {
  const [lista, setLista] = useState<UtilizadorAdmin[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => {
    listarUtilizadoresAdmin()
      .then(setLista)
      .catch(() => setErro('Não foi possível carregar os utilizadores.'))
  }, [])

  if (erro) return <p className="aviso aviso-erro">{erro}</p>
  return (
    <div className="tabela">
    <table>
      <thead>
        <tr>
          <th>Nome</th>
          <th>Email</th>
          <th>Departamento</th>
          <th>Perfil</th>
          <th>Responsável</th>
          <th>Chaves ativas</th>
        </tr>
      </thead>
      <tbody>
        {lista.map((u) => (
          <tr key={u.id_utilizador}>
            <td>
              <Link to={u.id_utilizador}>{u.nome}</Link>
            </td>
            <td>{u.email}</td>
            <td>{u.departamento}</td>
            <td>{u.perfil}</td>
            <td>{u.responsavel ?? '—'}</td>
            <td>{u.chaves_ativas}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  )
}

export default Utilizadores
