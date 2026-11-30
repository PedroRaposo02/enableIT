// Botão «Copiar» (camada de apresentação): copia um texto (o código da chave) para a área de transferência.
import { useState } from 'react'

/**
 * Copia o texto para a área de transferência.
 * O browser só dá a API `navigator.clipboard` em HTTPS (ou em localhost). Em HTTP, por exemplo
 * num teste na rede interna, usa-se o método antigo: uma caixa de texto escondida e «copy».
 * @param texto - o que vai ser copiado.
 * @returns true se conseguiu copiar.
 */
async function copiarTexto(texto: string): Promise<boolean> {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(texto)
    return true
  }
  const caixa = document.createElement('textarea')
  caixa.value = texto
  caixa.setAttribute('readonly', '')
  caixa.style.position = 'fixed'
  caixa.style.opacity = '0'
  document.body.appendChild(caixa)
  caixa.select()
  const copiou = document.execCommand('copy')
  caixa.remove()
  return copiou
}

/**
 * Botão que copia o texto e mostra «Copiado» durante 2 segundos.
 * @param texto - o que vai ser copiado.
 */
function BotaoCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    if (await copiarTexto(texto).catch(() => false)) {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    }
  }

  return (
    <button type="button" className="botao-pequeno" onClick={copiar} aria-live="polite">
      {copiado ? 'Copiado' : 'Copiar'}
    </button>
  )
}

export default BotaoCopiar
