// Testes das páginas de administração (camada de apresentação), com a API simulada.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import Chaves from './Chaves.tsx'
import Registos from './Registos.tsx'
import Utilizador from './Utilizador.tsx'

// O jsdom não tem o showModal nem o close do <dialog> (modal «Nova chave»): basta pôr e tirar o atributo «open».
HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }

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

test('na ficha do utilizador, cada pedido abre o seu histórico', async () => {
  const ficha = {
    utilizador: { id_utilizador: 'U001', nome: 'Ana Silva', email: 'ana.silva@empresa.pt', departamento: 'Contabilidade', perfil: 'Colaborador', responsavel: 'Rui Costa' },
    pedidos: [{ id_pedido: 1024, software: 'Power BI Pro', tipo: 'Ativação', codigo: 'AAAAA-BBBBB', estado: 'Concluído', data_pedido: '2026-11-02T09:00:00+00:00', licenca_expirada: false }],
  }
  const historico = [
    { timestamp: '2026-11-02T09:00:00+00:00', estado: 'Pendente de aprovação', id_licenca: null, motivo: null, comentario: 'Relatórios mensais.', autor: 'Ana Silva' },
    { timestamp: '2026-11-02T10:00:00+00:00', estado: 'Aprovado', id_licenca: null, motivo: null, comentario: null, autor: 'Rui Costa' },
  ]
  const fetchFalso = vi.fn(async (url: string) => {
    if (url.includes('/historico')) return new Response(JSON.stringify(historico))
    if (url.includes('/motivos')) return new Response(JSON.stringify(MOTIVOS))
    return new Response(JSON.stringify(ficha))
  })
  vi.stubGlobal('fetch', fetchFalso)
  render(
    <MemoryRouter initialEntries={['/admin/utilizadores/U001']}>
      <Routes>
        <Route path="/admin/utilizadores/:idUtilizador" element={<Utilizador />} />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Histórico' }))
  expect(await screen.findByText('«Relatórios mensais.»')).toBeTruthy()
  expect(screen.getByText('Aprovado')).toBeTruthy()
  expect(fetchFalso).toHaveBeenCalledWith('/api/pedidos/1024/historico', expect.anything())
  fireEvent.click(screen.getByRole('button', { name: 'Fechar histórico' }))
  expect(screen.queryByText('«Relatórios mensais.»')).toBeNull()
})

test('os registos cabem em 5 colunas, sem perder o motivo, o comentário nem a chave', async () => {
  const registo = {
    timestamp: '2026-12-02T11:15:31+00:00', id_pedido: 1027, colaborador: 'Ana Silva', software: 'Adobe Acrobat Pro',
    id_licenca: 'L0020', estado: 'Revogado', motivo: 'Já não precisa do software', comentario: 'Mudou de equipa.', autor: 'Marta Pinto',
  }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
    url.includes('/registos') ? { registos: [registo], total: 1, pagina: 1, por_pagina: 50 } : [],
  ))))
  render(<Registos />)
  const linha = (await screen.findAllByRole('row'))[1]
  expect(screen.getAllByRole('columnheader')).toHaveLength(5)
  for (const texto of ['1027', 'L0020', 'Revogado', 'Já não precisa do software', '«Mudou de equipa.»', 'Marta Pinto']) {
    expect(linha.textContent).toContain(texto)
  }
})

test('«Nova chave» abre o modal: só o software com chave, código já gerado, e mostra o id criado', async () => {
  const software = [
    { id_software: 'SW001', nome: 'SAP GUI', requer_licenca: true },
    { id_software: 'SW006', nome: 'Notepad++', requer_licenca: false },
  ]
  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    if (opcoes?.method === 'POST') {
      return new Response(JSON.stringify({ id_licenca: 'L0100', software: 'SAP GUI', codigo: 'X', estado: 'Ativa', data_fim_validade: '2027-12-31' }), { status: 201 })
    }
    if (url.includes('/admin/software')) return new Response(JSON.stringify(software))
    if (url.includes('/licencas')) return new Response(JSON.stringify(CHAVES))
    return new Response(JSON.stringify(MOTIVOS))
  })
  vi.stubGlobal('fetch', fetchFalso)
  render(<Chaves />)
  fireEvent.click(await screen.findByRole('button', { name: 'Nova chave' }))
  const dialogo = screen.getByRole('dialog', { name: 'Nova chave' })
  expect(within(dialogo).queryByRole('option', { name: 'Notepad++' })).toBeNull()
  fireEvent.change(await within(dialogo).findByLabelText('Software'), { target: { value: 'SW001' } })
  expect((within(dialogo).getByLabelText('Código da chave') as HTMLInputElement).value).toMatch(/^[A-Z0-9]{5}(-[A-Z0-9]{5}){3}$/)
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Criar chave' }))
  expect((await screen.findByRole('status')).textContent).toContain('Chave L0100 do SAP GUI criada')
  const [, opcoes] = fetchFalso.mock.calls.find(([url, o]) => url === '/api/admin/licencas' && o?.method === 'POST')!
  expect(JSON.parse(opcoes!.body as string)).toMatchObject({ id_software: 'SW001' })
})

test('nos registos, uma resposta atrasada de um filtro antigo não substitui a do filtro atual', async () => {
  const registo = (colaborador: string) => ({
    timestamp: '2026-12-02T11:15:31+00:00', id_pedido: 1100, colaborador, software: 'Visual Studio Professional',
    id_licenca: null, estado: 'Aprovado', motivo: null, comentario: null, autor: 'Rui Costa',
  })
  const pagina = (colaborador: string) => new Response(JSON.stringify({ registos: [registo(colaborador)], total: 1, pagina: 1, por_pagina: 50 }))
  let soltarAntiga: () => void = () => {}
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (!url.includes('/registos')) return new Response(JSON.stringify([]))
    if (url.includes('estado=')) return pagina('Filtro atual')
    // A primeira resposta (sem o filtro do estado) fica presa e só chega no fim.
    return new Promise<Response>((resolver) => { soltarAntiga = () => resolver(pagina('Filtro antigo')) })
  }))
  render(<Registos />)
  fireEvent.change(await screen.findByLabelText('Estado'), { target: { value: 'Aprovado' } })
  expect(await screen.findByText('Filtro atual')).toBeTruthy()
  soltarAntiga()
  await new Promise((r) => setTimeout(r, 50))
  expect(screen.queryByText('Filtro antigo')).toBeNull()
  expect(screen.getByText('Filtro atual')).toBeTruthy()
})
