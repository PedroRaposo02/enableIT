// Estado de um pedido ou de uma chave (camada de apresentação): um ponto de cor e o texto.
// A cor nunca está sozinha: o texto diz sempre o estado.

const TIPOS: Record<string, string> = {
  Ativa: 'ok',
  Concluído: 'ok',
  Instalado: 'ok',
  'À espera de aprovação': 'espera',
  'Pendente de aprovação': 'espera',
  Aprovado: 'espera',
  'Em execução': 'espera',
  Recusado: 'fechado',
  Rejeitado: 'fechado',
  Revogada: 'fechado',
  Revogado: 'fechado',
  Expirada: 'fechado',
}

/**
 * Etiqueta pequena com o estado.
 * @param texto - o estado a mostrar (ex.: «Ativa», «À espera de aprovação»).
 */
function Estado({ texto }: { texto: string }) {
  return <span className={`estado estado-${TIPOS[texto] ?? 'neutro'}`}>{texto}</span>
}

export default Estado
