// Teste E2E do guião de demonstração (ver docs/sobre-o-projeto.md), no browser.
// Precisa da base de dados acabada de criar (docker compose down -v antes de correr).
// Guarda uma captura de ecrã de cada passo em capturas/.
import { expect, test, type Page } from '@playwright/test'

const PALAVRA_PASSE = 'Demo1234!'

/** Entra na aplicação com o email dado. */
async function entrar(page: Page, email: string) {
  await page.goto('/')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Palavra-passe').fill(PALAVRA_PASSE)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible()
}

/** Sai da aplicação e volta ao ecrã Entrar. */
async function sair(page: Page) {
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
}

/** Guarda uma captura de ecrã da página toda. */
async function capturar(page: Page, nome: string) {
  await page.screenshot({ path: `capturas/${nome}.png`, fullPage: true })
}

/** Na página «Pedir chave», escreve a justificação e pede o software. */
async function pedirChave(page: Page, software: string, justificacao: string) {
  await page.getByRole('link', { name: 'Pedir chave' }).click()
  await page.getByLabel('Justificação').fill(justificacao)
  await page.getByRole('row', { name: new RegExp(software) }).getByRole('button', { name: 'Pedir chave' }).click()
}

/** Linha de um software na tabela «As minhas chaves». */
function linhaDaChave(page: Page, software: string) {
  return page.getByRole('row', { name: new RegExp(software) })
}

/** Na página «Aprovações», aprova o pedido do colaborador. */
async function aprovar(page: Page, colaborador: string, todosOsPendentes = false) {
  await page.getByRole('link', { name: 'Aprovações' }).click()
  if (todosOsPendentes) await page.getByLabel(/Todos os pendentes/).check()
  await page.getByRole('row', { name: new RegExp(colaborador) }).getByRole('button', { name: 'Aprovar' }).click()
  await expect(page.getByRole('status')).toContainText('aprovado')
}

test('guião de demonstração', async ({ page }) => {
  await test.step('1. A Ana entra e tem 2 chaves ativas', async () => {
    await entrar(page, 'ana.silva@empresa.pt')
    await expect(linhaDaChave(page, 'Power BI Pro')).toContainText('Ativa')
    await expect(linhaDaChave(page, 'Adobe Acrobat Pro')).toContainText('Ativa')
    await capturar(page, '01-ana-as-minhas-chaves')
  })

  await test.step('2. Pede o Visual Studio e fica à espera do Rui', async () => {
    await pedirChave(page, 'Visual Studio Professional', 'Desenvolver macros para a contabilidade.')
    await expect(page.getByRole('status')).toContainText('à espera da aprovação de Rui Costa')
    await capturar(page, '02-ana-pede-visual-studio')
  })

  await test.step('3. Pede o PyCharm e é recusada pelo limite', async () => {
    await page.getByLabel('Justificação').fill('Scripts de automação.')
    await page.getByRole('row', { name: /PyCharm/ }).getByRole('button', { name: 'Pedir chave' }).click()
    await expect(page.getByRole('alert')).toContainText('limite de 3 chaves')
    await capturar(page, '03-ana-recusada-por-limite')
    await sair(page)
  })

  await test.step('4. Um email de fora da empresa não entra', async () => {
    await page.getByLabel('Email').fill('ana@gmail.com')
    await page.getByLabel('Palavra-passe').fill(PALAVRA_PASSE)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('alert')).toHaveText('Use o email da empresa (@empresa.pt).')
    await capturar(page, '04-email-de-fora-recusado')
  })

  await test.step('5. O Rui aprova e a Ana recebe o código', async () => {
    await entrar(page, 'rui.costa@empresa.pt')
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await expect(page.getByRole('row', { name: /Ana Silva/ })).toContainText('Desenvolver macros')
    await capturar(page, '05a-rui-aprovacoes')
    await aprovar(page, 'Ana Silva')
    await sair(page)
    await entrar(page, 'ana.silva@empresa.pt')
    const linha = linhaDaChave(page, 'Visual Studio Professional')
    await expect(linha).toContainText('Ativa')
    await linha.getByRole('button', { name: 'Mostrar' }).click()
    await expect(linha).toContainText('F4LJV-42KN2-AG2ED-YYBB8')
    await capturar(page, '05b-ana-recebe-o-codigo')
    await sair(page)
  })

  await test.step('6. A Marta vê a recusa e revoga o Acrobat da Ana', async () => {
    await entrar(page, 'marta.pinto@empresa.pt')
    await expect(page.getByRole('heading', { name: 'Administração' })).toBeVisible()
    await page.getByRole('link', { name: 'Registos de atividade' }).click()
    await page.getByLabel('Estado').selectOption('Rejeitado')
    await expect(page.getByRole('row', { name: /Limite de chaves ativas atingido/ })).toContainText('Ana Silva')
    await capturar(page, '06a-marta-registos-recusas')
    await page.getByRole('link', { name: 'Chaves', exact: true }).click()
    await page.getByRole('row', { name: /L0020/ }).getByRole('button', { name: 'Revogar' }).click()
    await page.getByLabel('Motivo').selectOption({ label: 'Já não precisa do software' })
    await page.getByRole('button', { name: 'Revogar a chave de Ana Silva' }).click()
    await expect(page.getByRole('status')).toContainText('L0020 revogada')
    await capturar(page, '06b-marta-revoga-acrobat')
    await sair(page)
  })

  await test.step('7. A Ana pede o PyCharm e o técnico aprova em substituição', async () => {
    await entrar(page, 'ana.silva@empresa.pt')
    await expect(linhaDaChave(page, 'Adobe Acrobat Pro')).toContainText('Revogada')
    await pedirChave(page, 'PyCharm Professional', 'Scripts de automação.')
    await expect(page.getByRole('status')).toContainText('à espera da aprovação')
    await sair(page)
    await entrar(page, 'pedro.santos@empresa.pt')
    await aprovar(page, 'Ana Silva', true)
    await capturar(page, '07a-tecnico-aprova-em-substituicao')
    await sair(page)
    await entrar(page, 'ana.silva@empresa.pt')
    // Há duas linhas do PyCharm: a recusa do passo 3 e o pedido agora aprovado.
    await expect(linhaDaChave(page, 'PyCharm Professional').filter({ hasText: 'Ativa' })).toBeVisible()
    await capturar(page, '07b-ana-com-o-pycharm')
    await sair(page)
  })

  await test.step('8. A Carla não consegue pedir o SAP GUI: não há chaves livres', async () => {
    await entrar(page, 'carla.mendes@empresa.pt')
    await page.getByRole('link', { name: 'Pedir chave' }).click()
    const linha = page.getByRole('row', { name: /SAP GUI/ })
    await expect(linha).toContainText('Sem chaves livres')
    await expect(linha.getByRole('button', { name: 'Pedir chave' })).toBeDisabled()
    await capturar(page, '08-carla-sem-chaves-sap')
    await sair(page)
  })

  await test.step('9. A Helena (topo) recebe o código logo', async () => {
    await entrar(page, 'helena.reis@empresa.pt')
    await pedirChave(page, 'Power BI Pro', 'Painel da direção.')
    await expect(page.getByRole('status')).toContainText('A sua chave do Power BI Pro')
    await capturar(page, '09-helena-recebe-logo')
  })
})
