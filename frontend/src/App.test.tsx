// Teste do componente raiz (camada de apresentação): confirma que a aplicação arranca e mostra o nome.
import { render, screen, cleanup } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App.tsx'

afterEach(cleanup)

test('mostra o nome da aplicação', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'enableIT' })).toBeTruthy()
})
