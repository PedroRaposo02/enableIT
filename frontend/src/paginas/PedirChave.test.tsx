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

/** Passo 1: escolhe o Visual Studio. Passo 2: escreve a justificação. Depois pede. */
async function pedirVisualStudio() {
  fireEvent.click(await screen.findByRole('radio', { name: /Visual Studio Professional/ }))
  fireEvent.change(screen.getByLabelText('Justificação'), { target: { value: 'Desenvolver macros.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Pedir chave do Visual Studio Professional' }))
}

test('no topo da hierarquia mostra logo a etiqueta com o código e o botão Copiar', async () => {
  simularApi(201, { id_pedido: 1100, estado: 'Concluído', codigo: 'F4LJV-42KN2-AG2ED-YYBB8', aprovador: null })
  render(<PedirChave />)
  await pedirVisualStudio()
  const etiqueta = await screen.findByRole('article', { name: 'Visual Studio Professional' })
  expect(etiqueta.textContent).toContain('F4LJV-42KN2-AG2ED-YYBB8')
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

test('sem programa ou sem justificação não faz o pedido', async () => {
  const fetchFalso = simularApi(201, {})
  render(<PedirChave />)
  fireEvent.click(await screen.findByRole('button', { name: 'Pedir chave' }))
  expect(screen.getByRole('alert').textContent).toContain('Escolha o programa')
  fireEvent.click(screen.getByRole('radio', { name: /SAP GUI/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Pedir chave do SAP GUI' }))
  expect(screen.getByRole('alert').textContent).toContain('para que precisa')
  expect(fetchFalso).toHaveBeenCalledTimes(1) // só o GET da lista
})

test('não mostra as chaves livres; o software sem chave não se pode escolher', async () => {
  simularApi(201, {})
  render(<PedirChave />)
  const notepad = (await screen.findByRole('radio', { name: /Notepad\+\+/ })) as HTMLInputElement
  expect(notepad.disabled).toBe(true)
  expect(screen.getByText('Não precisa de chave')).toBeTruthy()
  expect(screen.queryByText(/chaves livres/i)).toBeNull()
})

test('o que já tem ou já pediu não se pode escolher outra vez (RNG04)', async () => {
  simularApi(201, {})
  render(<PedirChave />)
  const powerBi = (await screen.findByRole('radio', { name: /Power BI Pro/ })) as HTMLInputElement
  const pycharm = screen.getByRole('radio', { name: /PyCharm Professional/ }) as HTMLInputElement
  expect([powerBi.disabled, pycharm.disabled]).toEqual([true, true])
  expect(screen.getByText('Já tem esta chave')).toBeTruthy()
  expect(screen.getByText('Já pediu: à espera de aprovação')).toBeTruthy()
})
