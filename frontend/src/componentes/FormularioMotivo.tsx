// Formulário com motivo e comentário (camada de apresentação).
// Serve para rejeitar um pedido (UC04, RNG03) e para revogar uma chave (UC11, RNG08).
import { useState } from 'react'
import type { Motivo } from '../api.ts'

type Props = {
  motivos: Motivo[]
  textoConfirmar: string // diz o que vai acontecer, ex.: «Revogar a chave de Ana Silva»
  aoConfirmar: (idMotivo: string, comentario: string) => void
  aoCancelar: () => void
}

/**
 * Pede um motivo (obrigatório) e um comentário (opcional) antes de confirmar.
 * O botão de confirmar só fica ativo depois de escolher o motivo.
 */
function FormularioMotivo({ motivos, textoConfirmar, aoConfirmar, aoCancelar }: Props) {
  const [idMotivo, setIdMotivo] = useState('')
  const [comentario, setComentario] = useState('')

  return (
    <div className="formulario-motivo">
      <div className="campo">
        <label htmlFor="motivo">Motivo</label>
        <select id="motivo" value={idMotivo} onChange={(e) => setIdMotivo(e.target.value)}>
          <option value="">Escolha um motivo</option>
          {motivos.map((m) => (
            <option key={m.id_motivo_recusa} value={m.id_motivo_recusa}>
              {m.motivo}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="comentario">Comentário (opcional)</label>
        <input id="comentario" value={comentario} maxLength={500} onChange={(e) => setComentario(e.target.value)} />
      </div>
      <button type="button" disabled={!idMotivo} onClick={() => aoConfirmar(idMotivo, comentario)}>
        {textoConfirmar}
      </button>
      <button type="button" className="botao-secundario" onClick={aoCancelar}>
        Cancelar
      </button>
    </div>
  )
}

export default FormularioMotivo
