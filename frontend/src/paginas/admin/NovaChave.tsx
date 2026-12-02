// Administração · modal «Nova chave» (camada de apresentação), UC10, para testar.
// O administrador escolhe o software; o código vem gerado (pode mudá-lo) e a validade já preenchida.
// O id da chave (L0100, L0101...) é a base de dados que o gera.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { criarLicenca, ErroApi, listarSoftwareAdmin, type LicencaCriada, type SoftwareAdmin } from '../../api.ts'

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sem 0/O e 1/I, que se confundem

/** Gera um código fictício no formato das chaves dos dados de teste: XXXXX-XXXXX-XXXXX-XXXXX. */
export function gerarCodigo(): string {
  const bloco = () => Array.from({ length: 5 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')
  return [bloco(), bloco(), bloco(), bloco()].join('-')
}

/** Validade por omissão: o último dia do próximo ano (AAAA-MM-DD). */
function validadePorOmissao(): string {
  return `${new Date().getFullYear() + 1}-12-31`
}

type Props = {
  aberto: boolean
  aoFechar: () => void
  aoCriar: (licenca: LicencaCriada) => void
}

/** Modal com o formulário da chave nova. Usa o <dialog> do browser: Esc fecha e o foco fica lá dentro. */
function NovaChave({ aberto, aoFechar, aoCriar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [software, setSoftware] = useState<SoftwareAdmin[]>([])
  const [idSoftware, setIdSoftware] = useState('')
  const [codigo, setCodigo] = useState(gerarCodigo)
  const [validade, setValidade] = useState(validadePorOmissao)
  const [erro, setErro] = useState('')
  const [aEnviar, setAEnviar] = useState(false)

  // Ao abrir: mostra o modal, carrega o software e começa com um código novo.
  useEffect(() => {
    if (!aberto) return dialogo.current?.close()
    dialogo.current?.showModal()
    setErro('')
    setCodigo(gerarCodigo())
    listarSoftwareAdmin()
      .then((lista) => setSoftware(lista.filter((s) => s.requer_licenca))) // só o software que usa chaves
      .catch(() => setErro('Não foi possível carregar o software.'))
  }, [aberto])

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    if (!idSoftware) return setErro('Escolha o software da chave.')
    setAEnviar(true)
    setErro('')
    try {
      aoCriar(await criarLicenca(idSoftware, codigo, validade))
      setIdSoftware('')
    } catch (falha) {
      // Num 409, a mensagem diz o que está mal (ex.: «Já existe uma chave com este código.»).
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível criar a chave. Tente outra vez.')
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <dialog ref={dialogo} className="modal" aria-labelledby="nova-chave-titulo" onClose={aoFechar}>
      <form onSubmit={criar} noValidate>
        <h2 id="nova-chave-titulo">Nova chave</h2>
        <p className="secundario">Para testar: a chave nasce «Ativa» e livre. O número (ex.: L0100) é gerado automaticamente.</p>

        <label htmlFor="nova-chave-software">Software</label>
        <select id="nova-chave-software" value={idSoftware} onChange={(e) => setIdSoftware(e.target.value)}>
          <option value="">Escolha o software</option>
          {software.map((s) => (
            <option key={s.id_software} value={s.id_software}>
              {s.nome}
            </option>
          ))}
        </select>

        <label htmlFor="nova-chave-codigo">Código da chave</label>
        <div className="modal-linha">
          <input id="nova-chave-codigo" value={codigo} maxLength={100} onChange={(e) => setCodigo(e.target.value)} />
          <button type="button" className="botao-secundario" onClick={() => setCodigo(gerarCodigo())}>
            Gerar outro
          </button>
        </div>

        <label htmlFor="nova-chave-validade">Válida até</label>
        <input id="nova-chave-validade" type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />

        {erro && (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        )}

        <div className="modal-acoes">
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" disabled={aEnviar}>
            Criar chave
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default NovaChave
