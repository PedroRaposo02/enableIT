// Testes das páginas de administração (camada de apresentação), com a API simulada.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import Chaves from './Chaves.tsx'
import Registos from './Registos.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const CHAVES = [
  { id_licenca: 'L0020', software: 'Adobe Acrobat Pro', codigo: '593S4-8BQJD-G58K8-QH78S', estado: 'Ativa', data_fim_validade: '2027-12-31', em_uso_por: 'Ana Silva', id_pedido: 1027 },
  { id_licenca: 'L0021', software: 'Adobe Acrobat Pro', codigo: '3V835-NUTAC-K79ZN-S9795', estado: 'Ativa', data_fim_validade: '2027-12-31', em_uso_por: null, id_pedido: null },
]
const MOTIVOS = [{ id_motivo_recusa: 'M11', motivo: 'Já não precisa do software', categoria: 'Revogação' }]

/** Simula a API: cada URL devolve o que a página precisa; os POST respondem com sucesso. */
function simularApi() {
  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    if (opcoes?.method === 'POST') return new Response(JSON.stringify({ id_pedido: 1027, estado: 'Revogado' }))
    if (url.includes('/motivos')) return new Response(JSON.stringify(MOTIVOS))
    if (url.includes('/licencas')) return new Response(JSON.stringify(CHAVES))
    if (url.includes('/registos')) return new Response(JSON.stringify({ registos: [], total: 0, pagina: 1, por_pagina: 50 }))
    if (url.includes('/utilizadores')) return new Response(JSON.stringify([{ id_utilizador: 'U001', nome: 'Ana Silva' }]))
    return new Response(JSON.stringify([]))
  })
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

test('só a chave em uso tem «Revogar», e revogar pede o motivo antes de confirmar', async () => {
  const fetchFalso = simularApi()
  render(<Chaves />)
  const botoes = await screen.findAllByRole('button', { name: 'Revogar' })
  expect(botoes).toHaveLength(1) // a L0021 está livre
  fireEvent.click(botoes[0])
  const confirmar = screen.getByRole('button', { name: 'Revogar a chave de Ana Silva' }) as HTMLButtonElement
  expect(confirmar.disabled).toBe(true)
  fireEvent.change(await screen.findByLabelText('Motivo'), { target: { value: 'M11' } })
  fireEvent.click(confirmar)
  expect((await screen.findByRole('status')).textContent).toContain('L0020 revogada')
  expect(fetchFalso).toHaveBeenCalledWith('/api/admin/pedidos/1027/revogar', expect.objectContaining({ method: 'POST' }))
})

test('os filtros dos registos vão no pedido à API', async () => {
  const fetchFalso = simularApi()
  render(<Registos />)
  await screen.findByText('Não há registos com estes filtros.')
  fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'Rejeitado' } })
  await vi.waitFor(() =>
    expect(fetchFalso).toHaveBeenCalledWith('/api/admin/registos?pagina=1&estado=Rejeitado', expect.anything()),
  )
})
