// Testes da página «Pedir chave» (camada de apresentação), com a API simulada.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import PedirChave from './PedirChave.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const LISTA = [
  { id_software: 'SW004', nome: 'Visual Studio Professional', fabricante: 'Microsoft', versao: '2022', requer_licenca: true, em_aberto: null },
  { id_software: 'SW001', nome: 'SAP GUI', fabricante: 'SAP', versao: '7.70', requer_licenca: true, em_aberto: null },
  { id_software: 'SW006', nome: 'Notepad++', fabricante: 'Don Ho', versao: '8.8', requer_licenca: false, em_aberto: null },
  { id_software: 'SW003', nome: 'Power BI Pro', fabricante: 'Microsoft', versao: '2.137', requer_licenca: true, em_aberto: 'tem' },
  { id_software: 'SW005', nome: 'PyCharm Professional', fabricante: 'JetBrains', versao: '2025.3', requer_licenca: true, em_aberto: 'pedido' },
]

/** Simula a API: GET /software devolve a LISTA; POST /pedidos devolve o estado e o corpo dados. */
function simularApi(estadoPedido: number, corpoPedido: unknown) {
  const fetchFalso = vi.fn(async (_url: string, opcoes?: RequestInit) => {
    if (opcoes?.method === 'POST') return new Response(JSON.stringify(corpoPedido), { status: estadoPedido })
    return new Response(JSON.stringify(LISTA), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

/** Passo 1: escolhe o programa. Passo 2: escreve a justificação. Depois pede. */
async function pedir(software: string) {
  fireEvent.click(await screen.findByRole('radio', { name: new RegExp(software.replace('+', '\\+')) }))
  fireEvent.change(screen.getByLabelText('Justificação'), { target: { value: 'Desenvolver macros.' } })
  fireEvent.click(screen.getByRole('button', { name: `Pedir ${software}` }))
}

test('com responsável diz que o pedido fica à espera da aprovação dele', async () => {
  simularApi(201, { id_pedido: 1100, estado: 'Pendente de aprovação', aprovador: 'Rui Costa' })
  render(<PedirChave />)
  await pedir('Visual Studio Professional')
  expect((await screen.findByRole('status')).textContent).toContain('à espera da aprovação de Rui Costa')
})

test('sem responsável diz que segue logo para o Suporte IT, e não mostra nenhum código', async () => {
  simularApi(201, { id_pedido: 1100, estado: 'Aprovado', aprovador: null })
  render(<PedirChave />)
  await pedir('Visual Studio Professional')
  expect((await screen.findByRole('status')).textContent).toContain('Suporte IT')
  expect(screen.queryByRole('button', { name: 'Copiar' })).toBeNull()
})

test('mostra a mensagem da regra quando o pedido é recusado', async () => {
  simularApi(409, { codigo_regra: 'RNG06', mensagem: 'Já tem 3 pedidos em curso.' })
  render(<PedirChave />)
  await pedir('Visual Studio Professional')
  expect((await screen.findByRole('alert')).textContent).toBe('Já tem 3 pedidos em curso.')
})

test('sem programa ou sem justificação não faz o pedido', async () => {
  const fetchFalso = simularApi(201, {})
  render(<PedirChave />)
  fireEvent.click(await screen.findByRole('button', { name: 'Pedir' }))
  expect(screen.getByRole('alert').textContent).toContain('Escolha o programa')
  fireEvent.click(screen.getByRole('radio', { name: /SAP GUI/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Pedir SAP GUI' }))
  expect(screen.getByRole('alert').textContent).toContain('para que precisa')
  expect(fetchFalso).toHaveBeenCalledTimes(1) // só o GET da lista
})

test('o software sem chave pede-se como instalação, e não há nada sobre chaves livres', async () => {
  simularApi(201, { id_pedido: 1101, estado: 'Pendente de aprovação', aprovador: 'Rui Costa' })
  render(<PedirChave />)
  expect(await screen.findByText('Don Ho, instalação sem chave')).toBeTruthy()
  expect(screen.queryByText(/chaves livres|sem chaves/i)).toBeNull()
  await pedir('Notepad++')
  expect((await screen.findByRole('status')).textContent).toContain('Notepad++')
})

test('o que já tem ou já pediu não se pode escolher outra vez (RNG04)', async () => {
  simularApi(201, {})
  render(<PedirChave />)
  const powerBi = (await screen.findByRole('radio', { name: /Power BI Pro/ })) as HTMLInputElement
  const pycharm = screen.getByRole('radio', { name: /PyCharm Professional/ }) as HTMLInputElement
  expect([powerBi.disabled, pycharm.disabled]).toEqual([true, true])
  expect(screen.getByText('Já tem esta chave')).toBeTruthy()
  expect(screen.getByText('Já pediu: o pedido está em curso')).toBeTruthy()
})
