// Testes do botão «Copiar» (camada de apresentação).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import BotaoCopiar from './BotaoCopiar.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('copia com a API da área de transferência quando existe (HTTPS)', async () => {
  const escrever = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText: escrever } })
  render(<BotaoCopiar texto="AAAAA-BBBBB" />)
  fireEvent.click(screen.getByRole('button', { name: 'Copiar' }))
  expect(await screen.findByRole('button', { name: 'Copiado' })).toBeTruthy()
  expect(escrever).toHaveBeenCalledWith('AAAAA-BBBBB')
})

test('em HTTP, sem a API da área de transferência, também copia', async () => {
  vi.stubGlobal('navigator', {})
  const copiar = vi.fn().mockReturnValue(true)
  document.execCommand = copiar
  render(<BotaoCopiar texto="AAAAA-BBBBB" />)
  fireEvent.click(screen.getByRole('button', { name: 'Copiar' }))
  expect(await screen.findByRole('button', { name: 'Copiado' })).toBeTruthy()
  expect(copiar).toHaveBeenCalledWith('copy')
})
