// Página «As minhas chaves» (camada de apresentação), UC03.
// Em cima, as chaves ativas como etiquetas (com o código). Em baixo, todos os pedidos e o histórico de cada um.
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listarMeusPedidos, type MeuPedido } from '../api.ts'
import EtiquetaChave from '../componentes/EtiquetaChave.tsx'
import TabelaPedidos, { formatarData } from '../componentes/TabelaPedidos.tsx'
import './MinhasChaves.css'

/** As chaves ativas, como etiquetas. */
function ChavesAtivas({ pedidos }: { pedidos: MeuPedido[] }) {
  const ativas = pedidos.filter((p) => p.codigo !== null)
  if (ativas.length === 0) {
    return (
      <p className="vazio">
        Ainda não tem chaves ativas. <Link to="/pedir">Pedir uma chave</Link>
      </p>
    )
  }
  return (
    <div className="etiquetas">
      {ativas.map((p) => (
        <EtiquetaChave
          key={p.id_pedido}
          software={p.software}
          codigo={p.codigo!}
          detalhe={`Pedida a ${formatarData(p.data_pedido)}`}
          aviso={p.licenca_expirada ? 'A licença desta chave já passou a validade.' : undefined}
        />
      ))}
    </div>
  )
}

/** Ecrã com as chaves ativas e a lista de pedidos. */
function MinhasChaves() {
  const [pedidos, setPedidos] = useState<MeuPedido[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    listarMeusPedidos()
      .then(setPedidos)
      .catch(() => setErro('Não foi possível carregar as suas chaves. Recarregue a página.'))
  }, [])

  if (erro) return <p className="aviso aviso-erro">{erro}</p>
  if (!pedidos) return null

  return (
    <section>
      <h1>As minhas chaves</h1>
      <ChavesAtivas pedidos={pedidos} />

      {pedidos.length > 0 && (
        <div className="bloco">
          <h2>Os meus pedidos</h2>
          <TabelaPedidos pedidos={pedidos} />
        </div>
      )}
    </section>
  )
}

export default MinhasChaves
