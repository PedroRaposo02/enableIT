// Testes da página «Entregas» (camada de apresentação), com a API simulada.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Entrega, Utilizador } from '../api.ts'
import Entregas from './Entregas.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PEDRO: Utilizador = { id_utilizador: 'U030', nome: 'Pedro Santos', email: 'pedro.santos@empresa.pt', perfil: 'Técnico', e_responsavel: false }

const BASE: Omit<Entrega, 'id_pedido' | 'estado'> = {
  tipo: 'Ativação', desde: '2026-12-02T10:00:00+00:00', id_tecnico: null, tecnico: null,
  colaborador: 'Ana Silva', software: 'Visual Studio Professional', requer_licenca: true,
  justificacao: 'Desenvolver macros.', chaves_livres: 3,
}

const ENTREGAS: Entrega[] = [
  { ...BASE, id_pedido: 1100, estado: 'Aprovado' },
  { ...BASE, id_pedido: 1101, estado: 'Em execução', id_tecnico: 'U030', tecnico: 'Pedro Santos', colaborador: 'Bruno Lopes' },
  { ...BASE, id_pedido: 1102, estado: 'Aprovado', colaborador: 'Carla Mendes', software: 'SAP GUI', chaves_livres: 0 },
  { ...BASE, id_pedido: 1103, estado: 'Em execução', id_tecnico: 'U104', tecnico: 'Técnico Teste', colaborador: 'Diogo Ferreira' },
]

/** Simula a API e devolve o fetch falso, para ver que pedidos foram feitos. */
function simularApi() {
  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    if (url.endsWith('/motivos')) return new Response(JSON.stringify([]))
    if (opcoes?.method === 'POST') return new Response(JSON.stringify({ id_pedido: 1100, estado: 'ok' }))
    return new Response(JSON.stringify(ENTREGAS))
  })
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

const cartao = (nome: string) => screen.findByRole('listitem', { name: `Pedido de ${nome}` })

test('separa os pedidos por assumir dos que estão em execução', async () => {
  simularApi()
  render(<Entregas utilizador={PEDRO} />)
  expect(await screen.findByRole('heading', { name: 'Por assumir (2)' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Em execução (2)' })).toBeTruthy()
})

test('o técnico vê as chaves livres e assume um pedido', async () => {
  const fetchFalso = simularApi()
  render(<Entregas utilizador={PEDRO} />)
  const ana = await cartao('Ana Silva')
  expect(ana.textContent).toContain('3 chaves livres')
  expect((await cartao('Carla Mendes')).textContent).toContain('Sem chaves livres')
  fireEvent.click(within(ana).getByRole('button', { name: 'Assumir' }))
  expect((await screen.findByRole('status')).textContent).toContain('Assumiu o pedido de Ana Silva')
  expect(fetchFalso).toHaveBeenCalledWith('/api/entregas/1100/assumir', expect.objectContaining({ method: 'POST' }))
})

test('só entrega o que assumiu', async () => {
  const fetchFalso = simularApi()
  render(<Entregas utilizador={PEDRO} />)
  const meu = await cartao('Bruno Lopes')
  const deOutro = await cartao('Diogo Ferreira')
  expect(within(deOutro).queryByRole('button', { name: 'Entregar chave' })).toBeNull()
  fireEvent.click(within(meu).getByRole('button', { name: 'Entregar chave' }))
  expect((await screen.findByRole('status')).textContent).toContain('entregue')
  expect(fetchFalso).toHaveBeenCalledWith('/api/entregas/1101/entregar', expect.objectContaining({ method: 'POST' }))
})

test('em execução, diz quantas chaves livres há para entregar', async () => {
  simularApi()
  render(<Entregas utilizador={PEDRO} />)
  const meu = await cartao('Bruno Lopes')
  expect(within(meu).getByRole('note').textContent).toContain('Há 3 chaves livres do Visual Studio Professional')
  expect((within(meu).getByRole('button', { name: 'Entregar chave' }) as HTMLButtonElement).disabled).toBe(false)
})

test('em execução e sem chaves livres, avisa e não deixa entregar', async () => {
  const semChaves = { ...BASE, id_pedido: 1104, estado: 'Em execução', id_tecnico: 'U030', tecnico: 'Pedro Santos', colaborador: 'Carla Mendes', software: 'SAP GUI', chaves_livres: 0 }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith('/motivos') ? [] : [semChaves]))))
  render(<Entregas utilizador={PEDRO} />)
  const carla = await cartao('Carla Mendes')
  expect(within(carla).getByRole('note').textContent).toContain('Não há chaves disponíveis do SAP GUI')
  expect((within(carla).getByRole('button', { name: 'Entregar chave' }) as HTMLButtonElement).disabled).toBe(true)
  expect(within(carla).getByRole('button', { name: 'Rejeitar' })).toBeTruthy()
})
