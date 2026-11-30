// Testes da página «Pedir chave» (camada de apresentação), com a API simulada.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import PedirChave from './PedirChave.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const LISTA = [
  { id_software: 'SW004', nome: 'Visual Studio Professional', fabricante: 'Microsoft', versao: '2022', requer_licenca: true },
  { id_software: 'SW001', nome: 'SAP GUI', fabricante: 'SAP', versao: '7.70', requer_licenca: true },
  { id_software: 'SW006', nome: 'Notepad++', fabricante: 'Don Ho', versao: '8.8', requer_licenca: false },
]

/** Simula a API: GET /software devolve a LISTA; POST /pedidos devolve o estado e o corpo dados. */
function simularApi(estadoPedido: number, corpoPedido: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, opcoes?: RequestInit) => {
      if (opcoes?.method === 'POST') return new Response(JSON.stringify(corpoPedido), { status: estadoPedido })
      return new Response(JSON.stringify(LISTA), { status: 200 })
    }),
  )
}

/** Escreve a justificação e carrega em «Pedir chave» na linha do Visual Studio. */
async function pedirVisualStudio() {
  fireEvent.change(screen.getByLabelText('Justificação'), { target: { value: 'Desenvolver macros.' } })
  const [botaoVisualStudio] = await screen.findAllByRole('button', { name: 'Pedir chave' })
  fireEvent.click(botaoVisualStudio)
}

test('no topo da hierarquia mostra logo o código e o botão Copiar', async () => {
  simularApi(201, { id_pedido: 1100, estado: 'Concluído', codigo: 'F4LJV-42KN2-AG2ED-YYBB8', aprovador: null })
  render(<PedirChave />)
  await pedirVisualStudio()
  expect(await screen.findByText('F4LJV-42KN2-AG2ED-YYBB8')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Copiar' })).toBeTruthy()
})

test('com responsável diz que o pedido fica à espera da aprovação dele', async () => {
  simularApi(201, { id_pedido: 1100, estado: 'Pendente de aprovação', codigo: null, aprovador: 'Rui Costa' })
  render(<PedirChave />)
  await pedirVisualStudio()
  expect((await screen.findByRole('status')).textContent).toContain('à espera da aprovação de Rui Costa')
})

test('mostra a mensagem da regra quando o pedido é recusado', async () => {
  simularApi(409, { codigo_regra: 'RNG06', mensagem: 'Atingiu o limite de 3 chaves ativas.' })
  render(<PedirChave />)
  await pedirVisualStudio()
  expect((await screen.findByRole('alert')).textContent).toBe('Atingiu o limite de 3 chaves ativas.')
})

test('sem justificação não faz o pedido', async () => {
  simularApi(201, {})
  render(<PedirChave />)
  const [botaoVisualStudio] = await screen.findAllByRole('button', { name: 'Pedir chave' })
  fireEvent.click(botaoVisualStudio)
  expect(screen.getByRole('alert').textContent).toContain('justificação')
})

test('não mostra as chaves livres; o software sem chave não tem botão', async () => {
  simularApi(201, {})
  render(<PedirChave />)
  const botoes = await screen.findAllByRole('button', { name: 'Pedir chave' })
  expect(botoes).toHaveLength(2) // Visual Studio e SAP GUI; o Notepad++ não precisa de chave
  expect(screen.getByText('Não precisa de chave')).toBeTruthy()
  expect(screen.queryByText(/chaves livres/i)).toBeNull()
})
