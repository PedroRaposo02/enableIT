// Ligação à API do backend (camada de apresentação → lógica).
// Todos os pedidos passam por aqui: vão para /api, levam o cookie da sessão e,
// se a API responder com erro, levantam um ErroApi com a mensagem para mostrar.

export type Utilizador = {
  id_utilizador: string
  nome: string
  email: string
  perfil: 'Colaborador' | 'Responsável' | 'Técnico' | 'Administrador'
  e_responsavel: boolean // tem pessoas a seu cargo (vê «Aprovações»)
}

export type Software = {
  id_software: string
  nome: string
  fabricante: string
  versao: string | null
  requer_licenca: boolean
  em_aberto: 'tem' | 'pedido' | null // RNG04: já tem a chave, ou já a pediu e está à espera
}

/** Resposta de «Pedir chave»: fica à espera do responsável (aprovador), ou vai logo para o Suporte IT. */
export type RespostaPedido = {
  id_pedido: number
  estado: string
  aprovador: string | null
}

/** Um pedido no ecrã «Entregas» dos técnicos. */
export type Entrega = {
  id_pedido: number
  estado: 'Aprovado' | 'Em execução'
  tipo: 'Ativação' | 'Instalação'
  desde: string
  id_tecnico: string | null
  tecnico: string | null
  colaborador: string
  software: string
  requer_licenca: boolean
  justificacao: string
  chaves_livres: number
}

export type PedidoPendente = {
  id_pedido: number
  data_pedido: string
  colaborador: string
  software: string
  justificacao: string
  aprovador: string | null
}

export type Motivo = { id_motivo_recusa: string; motivo: string; categoria: string }

export type MeuPedido = {
  id_pedido: number
  software: string
  tipo: 'Ativação' | 'Instalação'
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
  // Se o servidor não responder em 5 segundos, desiste: quem carregou em «Sair» não fica à espera.
  return pedido<{ mensagem: string }>('/auth/logout', { method: 'POST', signal: AbortSignal.timeout(5000) })
}

/** Utilizador da sessão atual (401 se não houver sessão). */
export function obterEu() {
  return pedido<Utilizador>('/auth/eu')
}

/** UC02, passo 2: software disponível (sem o n.º de chaves livres, que é só para administradores). */
export function listarSoftware() {
  return pedido<Software[]>('/software')
}

/** UC02: pede uma chave. Num 409, o ErroApi traz a mensagem da regra. */
export function pedirChave(idSoftware: string, justificacao: string) {
  return pedido<RespostaPedido>('/pedidos', {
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

/** UC04: pedidos à espera da minha decisão; com `todos`, todos os pendentes (técnicos e admins). */
export function listarAprovacoes(todos: boolean) {
  return pedido<PedidoPendente[]>(`/aprovacoes${todos ? '?todos=true' : ''}`)
}

/** RNG03: motivos que se podem escolher ao rejeitar. */
export function listarMotivosRejeicao() {
  return pedido<Motivo[]>('/aprovacoes/motivos')
}

/** UC04: aprova o pedido (a chave é entregue logo ao colaborador). */
export function aprovarPedido(idPedido: number) {
  return pedido<{ id_pedido: number; estado: string }>(`/aprovacoes/${idPedido}/aprovar`, { method: 'POST' })
}

/** UC04: rejeita o pedido com um motivo e um comentário opcional. */
export function rejeitarPedido(idPedido: number, idMotivo: string, comentario: string) {
  return pedido<{ id_pedido: number; estado: string }>(`/aprovacoes/${idPedido}/rejeitar`, {
    method: 'POST',
    body: JSON.stringify({ id_motivo_recusa: idMotivo, comentario: comentario.trim() || null }),
  })
}

// --- Administração (só administradores; o backend responde 403 aos outros) ---

export type UtilizadorAdmin = {
  id_utilizador: string
  nome: string
  email: string
  departamento: string
  perfil: string
  responsavel: string | null
  chaves_ativas: number
}

export type SoftwareAdmin = {
  id_software: string
  nome: string
  fabricante: string
  versao: string | null
  requer_licenca: boolean
  disponivel: boolean
  total: number
  livres: number
  em_uso: number
  expiradas: number
  revogadas: number
}

export type Licenca = {
  id_licenca: string
  software: string
  codigo: string
  estado: string
  data_fim_validade: string
  em_uso_por: string | null
  id_utilizador: string | null // quem a está a usar (para abrir a ficha)
  id_pedido: number | null
}

export type FichaUtilizador = { utilizador: UtilizadorAdmin; pedidos: MeuPedido[] }

export type Registo = {
  timestamp: string
  id_pedido: number
  colaborador: string
  software: string
  id_licenca: string | null
  estado: string
  motivo: string | null
  comentario: string | null
  autor: string
}

export type FiltrosRegistos = {
  id_utilizador: string
  id_software: string
  estado: string
  desde: string
  ate: string
}

export type PaginaRegistos = { registos: Registo[]; total: number; pagina: number; por_pagina: number }

/** UC09: todos os utilizadores. */
export function listarUtilizadoresAdmin() {
  return pedido<UtilizadorAdmin[]>('/admin/utilizadores')
}

/** Ficha de um utilizador: os dados e todos os pedidos (com o código das chaves ativas). */
export function obterFichaUtilizador(idUtilizador: string) {
  return pedido<FichaUtilizador>(`/admin/utilizadores/${encodeURIComponent(idUtilizador)}`)
}

/** UC10: todo o software com os totais de chaves. */
export function listarSoftwareAdmin() {
  return pedido<SoftwareAdmin[]>('/admin/software')
}

/** UC10: todas as chaves, com «em uso por». */
export function listarLicencas() {
  return pedido<Licenca[]>('/admin/licencas')
}

/** RNG08: motivos de revogação. */
export function listarMotivosRevogacao() {
  return pedido<Motivo[]>('/admin/motivos?categoria=' + encodeURIComponent('Revogação'))
}

/** UC08: registos de atividade com filtros (os vazios não filtram) e página. */
export function listarRegistos(filtros: FiltrosRegistos, pagina: number) {
  const parametros = new URLSearchParams({ pagina: String(pagina) })
  for (const [nome, valor] of Object.entries(filtros)) {
    if (valor) parametros.set(nome, valor)
  }
  return pedido<PaginaRegistos>('/admin/registos?' + parametros.toString())
}

/** Chave acabada de criar na administração. */
export type LicencaCriada = { id_licenca: string; software: string; codigo: string; estado: string; data_fim_validade: string }

/**
 * UC10 (para testar): cria uma chave nova; o id (ex.: L0100) é gerado pela base de dados.
 * @throws ErroApi 409 se o software não usar chaves, a validade já tiver passado ou o código já existir.
 */
export function criarLicenca(idSoftware: string, codigo: string, dataFimValidade: string) {
  return pedido<LicencaCriada>('/admin/licencas', {
    method: 'POST',
    body: JSON.stringify({ id_software: idSoftware, codigo: codigo.trim(), data_fim_validade: dataFimValidade }),
  })
}

/** UC11: revoga a chave do pedido, com um motivo de revogação. */
export function revogarChave(idPedido: number, idMotivo: string, comentario: string) {
  return pedido<{ id_pedido: number; estado: string }>(`/admin/pedidos/${idPedido}/revogar`, {
    method: 'POST',
    body: JSON.stringify({ id_motivo_recusa: idMotivo, comentario: comentario.trim() || null }),
  })
}

// --- Entregas (técnicos e administradores) ---

/** Pedidos aprovados (por assumir) e em execução. */
export function listarEntregas() {
  return pedido<Entrega[]>('/entregas')
}

/** O técnico assume um pedido aprovado (passa a «Em execução»). */
export function assumirPedido(idPedido: number) {
  return pedido<{ id_pedido: number; estado: string }>(`/entregas/${idPedido}/assumir`, { method: 'POST' })
}

/** O técnico entrega a chave (escolhida automaticamente) ou marca o programa como instalado. */
export function entregarPedido(idPedido: number) {
  return pedido<{ id_pedido: number; estado: string }>(`/entregas/${idPedido}/entregar`, { method: 'POST' })
}

/** O técnico rejeita um pedido aprovado ou em execução, com um motivo de rejeição. */
export function rejeitarNaEntrega(idPedido: number, idMotivo: string, comentario: string) {
  return pedido<{ id_pedido: number; estado: string }>(`/entregas/${idPedido}/rejeitar`, {
    method: 'POST',
    body: JSON.stringify({ id_motivo_recusa: idMotivo, comentario: comentario.trim() || null }),
  })
}
