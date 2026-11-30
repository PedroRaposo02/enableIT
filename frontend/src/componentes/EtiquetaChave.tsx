// Etiqueta de uma chave (camada de apresentação): como as etiquetas de um armário de chaves.
// Mostra o programa e o código (escondido até carregar em «Mostrar»), com «Copiar».
import { useState, type ReactNode } from 'react'
import BotaoCopiar from './BotaoCopiar.tsx'
import './EtiquetaChave.css'

type Props = {
  software: string
  codigo: string
  detalhe?: string // ex.: «Entregue a 03/11/2026»
  aviso?: string // ex.: a licença passou a validade
  nova?: boolean // acabada de entregar: aparece com uma pequena animação e o código à vista
  acao?: ReactNode // um botão extra, por exemplo «Revogar» na ficha do utilizador
}

/**
 * Etiqueta com o código de uma chave ativa.
 * @returns Um <article> com o nome do software como título (para os leitores de ecrã).
 */
function EtiquetaChave({ software, codigo, detalhe, aviso, nova = false, acao }: Props) {
  const [visivel, setVisivel] = useState(nova)

  return (
    <article className={nova ? 'etiqueta etiqueta-nova' : 'etiqueta'} aria-label={software}>
      <h3 className="etiqueta-software">{software}</h3>
      {detalhe && <p className="etiqueta-detalhe">{detalhe}</p>}
      <p className="etiqueta-codigo codigo">{visivel ? codigo : '•••••-•••••-•••••-•••••'}</p>
      {aviso && <p className="etiqueta-aviso">{aviso}</p>}
      <div className="etiqueta-acoes">
        <button type="button" className="botao-secundario botao-pequeno" onClick={() => setVisivel(!visivel)}>
          {visivel ? 'Esconder' : 'Mostrar'}
        </button>
        <BotaoCopiar texto={codigo} />
        {acao}
      </div>
    </article>
  )
}

export default EtiquetaChave
