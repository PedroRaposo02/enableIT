// Ligação à API do backend (camada de apresentação → lógica).
// Todos os pedidos passam por aqui: vão para /api, levam o cookie da sessão e,
// se a API responder com erro, levantam um ErroApi com a mensagem para mostrar.

export type Utilizador = {
  id_utilizador: string
  nome: string
  email: string
  perfil: 'Colaborador' | 'Técnico' | 'Administrador'
}

export type Software = {
  id_software: string
  nome: string
  fabricante: string
  versao: string | null
  requer_licenca: boolean
  chaves_livres: number
}

export type ChaveEntregue = { id_pedido: number; codigo: string }

export type MeuPedido = {
  id_pedido: number
  software: string
  codigo: string | null
  estado: string
  data_pedido: string
  licenca_expirada: boolean | null
}

export type LinhaHistorico = {
  timestamp: string
  estado: string
  id_licenca: string | null
  motivo: string | null
  comentario: string | null
  autor: string
}

/** Erro devolvido pela API: o estado HTTP, a mensagem e, num 409, o código da regra. */
export class ErroApi extends Error {
  estado: number
  codigoRegra?: string

  constructor(estado: number, mensagem: string, codigoRegra?: string) {
    super(mensagem)
    this.estado = estado
    this.codigoRegra = codigoRegra
  }
}

// O App regista aqui o que fazer quando a sessão acaba (401): voltar ao ecrã Entrar.
let aoPerderSessao: () => void = () => {}

/**
 * Define a função chamada quando a API responde 401 (sem sessão ou sessão expirada).
 * @param funcao - normalmente, limpar o utilizador no App.
 */
export function definirAoPerderSessao(funcao: () => void) {
  aoPerderSessao = funcao
}

/**
 * Faz um pedido à API e devolve o corpo da resposta em JSON.
 * @param caminho - caminho depois de /api (ex.: "/software").
 * @param opcoes - método e corpo do pedido, como no fetch.
 * @returns O JSON da resposta.
 * @throws ErroApi se a resposta não for 2xx.
 */
async function pedido<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  const resposta = await fetch('/api' + caminho, {
    credentials: 'include', // envia o cookie da sessão
    headers: { 'Content-Type': 'application/json' },
    ...opcoes,
  })
  const corpo = await resposta.json().catch(() => null)
  if (!resposta.ok) {
    if (resposta.status === 401 && caminho !== '/auth/login') aoPerderSessao()
    const mensagem = corpo?.mensagem ?? 'Ocorreu um erro. Tente outra vez dentro de momentos.'
    throw new ErroApi(resposta.status, mensagem, corpo?.codigo_regra)
  }
  return corpo as T
}

/** UC01: entra com o email e a palavra-passe. */
export function entrar(email: string, palavraPasse: string) {
  return pedido<Utilizador>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, palavra_passe: palavraPasse }),
  })
}

/** Fecha a sessão. */
export function sair() {
  return pedido<{ mensagem: string }>('/auth/logout', { method: 'POST' })
}

/** Utilizador da sessão atual (401 se não houver sessão). */
export function obterEu() {
  return pedido<Utilizador>('/auth/eu')
}

/** UC02, passo 2: software disponível com as chaves livres. */
export function listarSoftware() {
  return pedido<Software[]>('/software')
}

/** UC02: pede uma chave. Num 409, o ErroApi traz a mensagem da regra. */
export function pedirChave(idSoftware: string, justificacao: string) {
  return pedido<ChaveEntregue>('/pedidos', {
    method: 'POST',
    body: JSON.stringify({ id_software: idSoftware, justificacao }),
  })
}

/** UC03: os pedidos e as chaves do utilizador da sessão. */
export function listarMeusPedidos() {
  return pedido<MeuPedido[]>('/pedidos/meus')
}

/** UC03: todas as alterações de um pedido. */
export function obterHistorico(idPedido: number) {
  return pedido<LinhaHistorico[]>(`/pedidos/${idPedido}/historico`)
}
