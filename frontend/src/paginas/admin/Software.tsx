// Administração · Software (camada de apresentação), UC10.
import { useEffect, useState } from 'react'
import { listarSoftwareAdmin, type SoftwareAdmin } from '../../api.ts'

/** Tabela com todo o software e os totais de chaves (livres, em uso, expiradas, revogadas). */
function Software() {
  const [lista, setLista] = useState<SoftwareAdmin[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => {
    listarSoftwareAdmin()
      .then(setLista)
      .catch(() => setErro('Não foi possível carregar o software.'))
  }, [])

  if (erro) return <p className="aviso aviso-erro">{erro}</p>
  return (
    <div className="tabela">
    <table>
      <thead>
        <tr>
          <th>Nome</th>
          <th>Fabricante</th>
          <th>Versão</th>
          <th>Requer licença</th>
          <th>Disponível</th>
          <th>Total</th>
          <th>Livres</th>
          <th>Em uso</th>
          <th>Expiradas</th>
          <th>Revogadas</th>
        </tr>
      </thead>
      <tbody>
        {lista.map((s) => (
          <tr key={s.id_software}>
            <td>{s.nome}</td>
            <td>{s.fabricante}</td>
            <td>{s.versao}</td>
            <td>{s.requer_licenca ? 'Sim' : 'Não'}</td>
            <td>{s.disponivel ? 'Sim' : 'Não'}</td>
            <td>{s.total}</td>
            <td>{s.livres}</td>
            <td>{s.em_uso}</td>
            <td>{s.expiradas}</td>
            <td>{s.revogadas}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  )
}

export default Software
