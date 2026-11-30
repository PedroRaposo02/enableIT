// Botão «Copiar» (camada de apresentação): copia um texto (o código da chave) para a área de transferência.
import { useState } from 'react'

/**
 * Botão que copia o texto e mostra «Copiado» durante 2 segundos.
 * @param texto - o que vai ser copiado.
 */
function BotaoCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    await navigator.clipboard.writeText(texto)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <button type="button" className="botao-pequeno" onClick={copiar} aria-live="polite">
      {copiado ? 'Copiado' : 'Copiar'}
    </button>
  )
}

export default BotaoCopiar
