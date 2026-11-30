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
  // Na captura da página toda, um cabeçalho fixo («sticky») aparecia a meio da imagem.
  const cabecalho = page.locator('.cabecalho')
  if (await cabecalho.count()) await cabecalho.evaluate((el) => (el.style.position = 'static'))
  await page.screenshot({ path: `capturas/${nome}.png`, fullPage: true })
  if (await cabecalho.count()) await cabecalho.evaluate((el) => (el.style.position = ''))
}

/** Na página «Pedir chave»: escolhe o programa (passo 1), escreve a justificação (passo 2) e pede. */
async function pedirChave(page: Page, software: string, justificacao: string) {
  await page.getByRole('link', { name: 'Pedir chave' }).click()
  await page.getByRole('radio', { name: new RegExp(software) }).check()
  await page.getByLabel('Justificação').fill(justificacao)
  await page.getByRole('button', { name: `Pedir chave do ${software}` }).click()
}

/** Linha de um software na tabela «Os meus pedidos» (em «As minhas chaves»). */
function linhaDaChave(page: Page, software: string) {
  return page.getByRole('row', { name: new RegExp(software) })
}

/** Na página «Aprovações», aprova o pedido do colaborador. */
async function aprovar(page: Page, colaborador: string, todosOsPendentes = false) {
  await page.getByRole('link', { name: 'Aprovações' }).click()
  if (todosOsPendentes) await page.getByLabel(/Todos os pendentes/).check()
  await page.getByRole('listitem', { name: new RegExp(colaborador) }).getByRole('button', { name: 'Aprovar' }).click()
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

  await test.step('3. O ecrã não a deixa pedir outra vez o que já pediu ou já tem', async () => {
    await page.getByRole('link', { name: 'Pedir chave' }).click()
    await expect(page.getByRole('radio', { name: /Visual Studio Professional/ })).toBeDisabled()
    await expect(page.getByText('Já pediu: à espera de aprovação')).toBeVisible()
    await expect(page.getByRole('radio', { name: /Power BI Pro/ })).toBeDisabled()
    await capturar(page, '03-ana-ve-o-que-ja-pediu')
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
    await expect(page.getByRole('listitem', { name: /Ana Silva/ })).toContainText('Desenvolver macros')
    await capturar(page, '05a-rui-aprovacoes')
    await aprovar(page, 'Ana Silva')
    await sair(page)
    await entrar(page, 'ana.silva@empresa.pt')
    // Há duas linhas do Visual Studio: o pedido aprovado e a repetição recusada no passo 3.
    await expect(linhaDaChave(page, 'Visual Studio Professional').filter({ hasText: 'Ativa' })).toBeVisible()
    const etiqueta = page.getByRole('article', { name: 'Visual Studio Professional' })
    await etiqueta.getByRole('button', { name: 'Mostrar' }).click()
    await expect(etiqueta).toContainText('F4LJV-42KN2-AG2ED-YYBB8')
    await capturar(page, '05b-ana-recebe-o-codigo')
    await sair(page)
  })

  await test.step('6. A Marta vê a aprovação nos registos e revoga o Acrobat na ficha da Ana', async () => {
    await entrar(page, 'marta.pinto@empresa.pt')
    await expect(page.getByRole('heading', { name: 'Administração' })).toBeVisible()
    await page.getByRole('link', { name: 'Registos de atividade' }).click()
    await page.getByLabel('Colaborador').selectOption({ label: 'Ana Silva' })
    await page.getByLabel('Estado').selectOption('Concluído')
    await expect(page.getByRole('row', { name: /Visual Studio Professional/ })).toContainText('Rui Costa')
    await capturar(page, '06a-marta-registos-da-ana')
    await page.getByRole('link', { name: 'Utilizadores' }).click()
    await page.getByRole('link', { name: 'Ana Silva' }).click()
    await page.getByRole('article', { name: 'Adobe Acrobat Pro' }).getByRole('button', { name: 'Revogar' }).click()
    await page.getByLabel('Motivo').selectOption({ label: 'Já não precisa do software' })
    await page.getByRole('button', { name: 'Revogar a chave do Adobe Acrobat Pro' }).click()
    await expect(page.getByRole('status')).toContainText('revogada')
    await capturar(page, '06b-marta-revoga-na-ficha-da-ana')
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

  await test.step('8. A Carla pede o SAP GUI e é recusada: não há chaves livres', async () => {
    await entrar(page, 'carla.mendes@empresa.pt')
    await pedirChave(page, 'SAP GUI', 'Consultar dados de clientes.')
    await expect(page.getByRole('alert')).toHaveText('Não há chaves disponíveis para este software.')
    await capturar(page, '08-carla-sem-chaves-sap')
    await sair(page)
  })

  await test.step('9. A Carla faz 3 pedidos e o 4.º é recusado pelo limite de pedidos à espera', async () => {
    await entrar(page, 'carla.mendes@empresa.pt')
    for (const software of ['Adobe Acrobat Pro', 'Power BI Pro', 'Visual Studio Professional']) {
      await pedirChave(page, software, 'Campanha de dezembro.')
      await expect(page.getByRole('status')).toContainText('à espera da aprovação de Sara Nunes')
    }
    await pedirChave(page, 'PyCharm Professional', 'Campanha de dezembro.')
    await expect(page.getByRole('alert')).toContainText('3 pedidos à espera de aprovação')
    await capturar(page, '09-carla-limite-de-pedidos')
    await sair(page)
  })

  await test.step('10. A Helena (topo) recebe o código logo', async () => {
    await entrar(page, 'helena.reis@empresa.pt')
    await pedirChave(page, 'Power BI Pro', 'Painel da direção.')
    await expect(page.getByRole('status')).toContainText('A sua chave do Power BI Pro')
    await capturar(page, '10-helena-recebe-logo')
  })
})
