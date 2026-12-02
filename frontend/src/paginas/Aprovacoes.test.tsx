// Testes da página «Aprovações» (camada de apresentação), com a API simulada.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Utilizador } from '../api.ts'
import { podeAprovar } from '../componentes/Cabecalho.tsx'
import Aprovacoes from './Aprovacoes.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const RUI: Utilizador = { id_utilizador: 'U010', nome: 'Rui Costa', email: 'rui.costa@empresa.pt', perfil: 'Responsável', e_responsavel: true }
const PEDRO: Utilizador = { id_utilizador: 'U030', nome: 'Pedro Santos', email: 'pedro.santos@empresa.pt', perfil: 'Técnico', e_responsavel: false }
const ANA: Utilizador = { id_utilizador: 'U001', nome: 'Ana Silva', email: 'ana.silva@empresa.pt', perfil: 'Colaborador', e_responsavel: false }

const PENDENTE = {
  id_pedido: 1100,
  data_pedido: '2026-11-30T10:00:00+00:00',
  colaborador: 'Ana Silva',
  software: 'Visual Studio Professional',
  justificacao: 'Desenvolver macros.',
  aprovador: 'Rui Costa',
}

/** Simula a API e devolve o fetch falso, para ver que pedidos foram feitos. */
function simularApi() {
  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    if (url.endsWith('/motivos')) return new Response(JSON.stringify([{ id_motivo_recusa: 'M20', motivo: 'Sem justificação suficiente', categoria: 'Sem justificação' }]))
    if (opcoes?.method === 'POST') return new Response(JSON.stringify({ id_pedido: 1100, estado: 'Concluído' }))
    return new Response(JSON.stringify([PENDENTE]))
  })
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

test('o responsável vê o pedido e aprova-o', async () => {
  const fetchFalso = simularApi()
  render(<Aprovacoes utilizador={RUI} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Aprovar' }))
  expect((await screen.findByRole('status')).textContent).toContain('aprovado')
  expect(fetchFalso).toHaveBeenCalledWith('/api/aprovacoes/1100/aprovar', expect.objectContaining({ method: 'POST' }))
})

test('o filtro «Todos os pendentes» só aparece a técnicos e administradores', async () => {
  simularApi()
  render(<Aprovacoes utilizador={RUI} />)
  await screen.findByText('Ana Silva')
  expect(screen.queryByLabelText(/Todos os pendentes/)).toBeNull()
  cleanup()

  const fetchFalso = simularApi()
  render(<Aprovacoes utilizador={PEDRO} />)
  fireEvent.click(await screen.findByLabelText(/Todos os pendentes/))
  await screen.findByText('Ana Silva')
  expect(fetchFalso).toHaveBeenCalledWith('/api/aprovacoes?todos=true', expect.anything())
})

test('rejeitar só fica ativo depois de escolher o motivo', async () => {
  const fetchFalso = simularApi()
  render(<Aprovacoes utilizador={RUI} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Rejeitar' }))
  const confirmar = screen.getByRole('button', { name: 'Rejeitar o pedido de Ana Silva' }) as HTMLButtonElement
  expect(confirmar.disabled).toBe(true)
  fireEvent.change(await screen.findByLabelText('Motivo'), { target: { value: 'M20' } })
  fireEvent.click(confirmar)
  expect((await screen.findByRole('status')).textContent).toContain('rejeitado')
  expect(fetchFalso).toHaveBeenCalledWith('/api/aprovacoes/1100/rejeitar', expect.objectContaining({ method: 'POST' }))
})

test('o menu Aprovações aparece a responsáveis, técnicos e administradores', () => {
  expect(podeAprovar(RUI)).toBe(true)
  expect(podeAprovar(PEDRO)).toBe(true)
  expect(podeAprovar(ANA)).toBe(false)
})
