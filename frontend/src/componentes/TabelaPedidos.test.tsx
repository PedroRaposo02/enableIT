// Testes da tabela de pedidos e do histórico (camada de apresentação), com a API simulada.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { LinhaHistorico, MeuPedido } from '../api.ts'
import TabelaPedidos from './TabelaPedidos.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PEDIDO: MeuPedido = {
  id_pedido: 1100, software: 'Power BI Pro', tipo: 'Ativação', codigo: null,
  estado: 'Aprovado', data_pedido: '2026-12-02T10:00:00+00:00', licenca_expirada: null,
}

/** Abre o histórico de um pedido cuja API devolve as linhas dadas, e devolve os itens da lista. */
async function abrirHistorico(linhas: LinhaHistorico[]) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(linhas))))
  render(<TabelaPedidos pedidos={[PEDIDO]} />)
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }))
  await screen.findByRole('list')
  return screen.getAllByRole('listitem')
}

const linha = (estado: string, autor: string, comentario: string | null = null): LinhaHistorico => ({
  timestamp: `2026-12-02T10:0${estado.length % 10}:00+00:00`, estado, id_licenca: null, motivo: null, comentario, autor,
})

test('a primeira linha do histórico é o pedido: quem o fez, a justificação e como ficou', async () => {
  const [primeira, segunda] = await abrirHistorico([
    linha('Pendente de aprovação', 'Ana Silva', 'Relatórios mensais.'),
    linha('Aprovado', 'Rui Costa'),
  ])
  expect(primeira.textContent).toContain('Pedido feito por Ana Silva')
  expect(primeira.textContent).toContain('«Relatórios mensais.»')
  expect(primeira.textContent).toContain('Ficou: Pendente de aprovação')
  expect(segunda.textContent).toContain('Aprovado por Rui Costa')
})

test('um pedido que nasce aprovado (topo da hierarquia) também mostra quando foi feito', async () => {
  const [primeira] = await abrirHistorico([linha('Aprovado', 'Helena Reis', 'Painel da direção.')])
  expect(primeira.textContent).toContain('Pedido feito por Helena Reis')
  expect(primeira.textContent).toContain('Ficou: Aprovado')
  expect(primeira.textContent).not.toContain('Aprovado por')
})
