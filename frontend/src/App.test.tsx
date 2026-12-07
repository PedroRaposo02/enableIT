// Testes do frontend (camada de apresentação): o ecrã Entrar e o rótulo dos estados.
// O fetch é simulado, por isso estes testes não precisam do backend.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { rotuloEstado } from './componentes/TabelaPedidos.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** Simula a API a responder sempre com o mesmo estado e corpo. */
function simularApi(estado: number, corpo: unknown) {
  // Uma Response nova em cada chamada: o corpo de uma Response só se pode ler uma vez.
  const fetchFalso = vi.fn(async () => new Response(JSON.stringify(corpo), { status: estado }))
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

test('sem sessão mostra o ecrã Entrar', async () => {
  simularApi(401, { mensagem: 'Tem de entrar na aplicação.' })
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy()
})

test('o formulário Entrar recusa um email sem @ sem chamar a API', async () => {
  const fetchFalso = simularApi(401, {})
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ana' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(screen.getByRole('alert').textContent).toContain('email válido')
  expect(fetchFalso).toHaveBeenCalledTimes(1) // só o /auth/eu do arranque
})

test('mostra a mensagem do RNG07 que vem da API', async () => {
  simularApi(409, { codigo_regra: 'RNG07', mensagem: 'Use o email da empresa (@empresa.pt).' })
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ana@gmail.com' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect((await screen.findByRole('alert')).textContent).toBe('Use o email da empresa (@empresa.pt).')
})

test('rótulos dos estados nos ecrãs', () => {
  expect(rotuloEstado('Pendente de aprovação', false)).toBe('À espera de aprovação')
  expect(rotuloEstado('Concluído', true)).toBe('Ativa')
  expect(rotuloEstado('Concluído', false)).toBe('Instalado')
  expect(rotuloEstado('Revogado', false)).toBe('Revogada')
  expect(rotuloEstado('Rejeitado', false)).toBe('Recusado')
})

const ANA = { id_utilizador: 'U001', nome: 'Ana Silva', email: 'ana.silva@empresa.pt', perfil: 'Colaborador', e_responsavel: false }

/** Simula a API com uma sessão aberta da Ana (colaboradora); o resto responde com listas vazias. */
function simularSessaoDaAna() {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith('/auth/eu') ? ANA : []))))
}

test('depois de entrar, vai sempre para a página inicial do perfil (e não para a página de quem saiu)', async () => {
  window.history.pushState(null, '', '/entregas') // a página onde estava o admin que saiu
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/auth/eu')) return new Response(JSON.stringify({ mensagem: 'Tem de entrar.' }), { status: 401 })
    if (url.endsWith('/auth/login')) return new Response(JSON.stringify(ANA))
    return new Response(JSON.stringify([]))
  }))
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ana.silva@empresa.pt' } })
  fireEvent.change(screen.getByLabelText('Palavra-passe'), { target: { value: 'Demo1234!' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByRole('heading', { name: 'As minhas chaves' })).toBeTruthy()
  expect(window.location.pathname).toBe('/chaves')
})

test.each(['/entregas', '/aprovacoes', '/admin/utilizadores'])('um colaborador que abre %s vê «Sem permissão»', async (caminho) => {
  window.history.pushState(null, '', caminho)
  simularSessaoDaAna()
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Sem permissão' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Ir para a página inicial' }).getAttribute('href')).toBe('/chaves')
})

test('«Sair» mostra logo «A sair…» e volta ao ecrã Entrar quando o servidor responde', async () => {
  let responder: () => void = () => {}
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/auth/eu')) return new Response(JSON.stringify(ANA))
    if (url.endsWith('/auth/logout')) return new Promise<Response>((r) => { responder = () => r(new Response(JSON.stringify({ mensagem: 'ok' }))) })
    return new Response(JSON.stringify([]))
  }))
  window.history.pushState(null, '', '/chaves')
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Sair' }))
  expect((screen.getByRole('button', { name: 'A sair…' }) as HTMLButtonElement).disabled).toBe(true)
  responder()
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy()
})
