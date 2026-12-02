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
