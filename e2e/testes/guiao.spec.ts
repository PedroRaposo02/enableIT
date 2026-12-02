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
  await page.getByRole('button', { name: `Pedir ${software}` }).click()
}

/** Na página «Aprovações», aprova o pedido do colaborador. */
async function aprovar(page: Page, colaborador: string, todosOsPendentes = false) {
  await page.getByRole('link', { name: 'Aprovações' }).click()
  if (todosOsPendentes) await page.getByLabel(/Todos os pendentes/).check()
  await page.getByRole('listitem', { name: new RegExp(colaborador) }).getByRole('button', { name: 'Aprovar' }).click()
  await expect(page.getByRole('status')).toContainText('aprovado')
}

/** No ecrã «Entregas», o técnico assume o pedido do colaborador (fica «Em execução»). */
async function assumir(page: Page, colaborador: string) {
  await page.getByRole('link', { name: 'Entregas' }).click()
  await page.getByRole('listitem', { name: `Pedido de ${colaborador}` }).getByRole('button', { name: 'Assumir' }).click()
  await expect(page.getByRole('status')).toContainText(`Assumiu o pedido de ${colaborador}`)
}

/** O técnico assume o pedido do colaborador e entrega a chave. */
async function assumirEEntregar(page: Page, colaborador: string) {
  await assumir(page, colaborador)
  await page.getByRole('listitem', { name: `Pedido de ${colaborador}` }).getByRole('button', { name: 'Entregar chave' }).click()
}

test('guião de demonstração', async ({ page }) => {
  await test.step('1. A Ana entra e tem 2 chaves ativas', async () => {
    await entrar(page, 'ana.silva@empresa.pt')
    await expect(page.getByRole('article', { name: 'Power BI Pro' })).toBeVisible()
    await expect(page.getByRole('article', { name: 'Adobe Acrobat Pro' })).toBeVisible()
    await capturar(page, '01-ana-as-minhas-chaves')
  })

  await test.step('2. Pede o Visual Studio e fica à espera do Rui', async () => {
    await pedirChave(page, 'Visual Studio Professional', 'Desenvolver macros para a contabilidade.')
    await expect(page.getByRole('status')).toContainText('à espera da aprovação de Rui Costa')
    await capturar(page, '02-ana-pede-visual-studio')
  })

  await test.step('3. O ecrã não a deixa pedir outra vez o que já pediu ou já tem', async () => {
    await expect(page.getByRole('radio', { name: /Visual Studio Professional/ })).toBeDisabled()
    await expect(page.getByText('Já pediu: o pedido está em curso')).toBeVisible()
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

  await test.step('5. O Rui aprova; o pedido segue para o Suporte IT', async () => {
    await entrar(page, 'rui.costa@empresa.pt')
    await expect(page.getByRole('link', { name: 'Entregas' })).toHaveCount(0) // o responsável não vê chaves
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await expect(page.getByRole('listitem', { name: /Ana Silva/ })).toContainText('Desenvolver macros')
    await capturar(page, '05a-rui-aprovacoes')
    await aprovar(page, 'Ana Silva')
    await expect(page.getByRole('status')).toContainText('Segue para o Suporte IT')
    await capturar(page, '05b-rui-aprovou')
    await sair(page)
  })

  await test.step('6. O Pedro (técnico) assume e entrega a chave; a Ana recebe o código', async () => {
    await entrar(page, 'pedro.santos@empresa.pt')
    await page.getByRole('link', { name: 'Entregas' }).click()
    await expect(page.getByRole('listitem', { name: 'Pedido de Ana Silva' })).toContainText('3 chaves livres')
    await capturar(page, '06a-pedro-entregas')
    await assumirEEntregar(page, 'Ana Silva')
    await expect(page.getByRole('status')).toContainText('entregue')
    await sair(page)
    await entrar(page, 'ana.silva@empresa.pt')
    // O Pedro saiu das «Entregas», mas a Ana entra na página inicial dela.
    await expect(page).toHaveURL(/\/chaves$/)
    const etiqueta = page.getByRole('article', { name: 'Visual Studio Professional' })
    await etiqueta.getByRole('button', { name: 'Mostrar' }).click()
    await expect(etiqueta).toContainText('F4LJV-42KN2-AG2ED-YYBB8')
    await capturar(page, '06b-ana-recebe-o-codigo')
    // RNF02: a página das entregas não é para colaboradores.
    await page.goto('/entregas')
    await expect(page.getByRole('heading', { name: 'Sem permissão' })).toBeVisible()
    await sair(page)
  })

  await test.step('7. A Marta vê a entrega nos registos e revoga o Acrobat da Ana', async () => {
    await entrar(page, 'marta.pinto@empresa.pt')
    await page.getByRole('link', { name: 'Registos de atividade' }).click()
    await page.getByLabel('Colaborador').selectOption({ label: 'Ana Silva' })
    await page.getByLabel('Estado').selectOption('Concluído')
    // Espera pela tabela já filtrada: até a resposta chegar, ainda se veem as 4 linhas do pedido da Ana.
    const entrega = page.getByRole('row', { name: /Visual Studio Professional/ })
    await expect(entrega).toHaveCount(1)
    await expect(entrega).toContainText('Pedro Santos')
    await capturar(page, '07a-marta-registos-da-ana')
    await page.getByRole('link', { name: 'Utilizadores' }).click()
    await page.getByRole('link', { name: 'Ana Silva' }).click()
    await page.getByRole('article', { name: 'Adobe Acrobat Pro' }).getByRole('button', { name: 'Revogar' }).click()
    await page.getByLabel('Motivo').selectOption({ label: 'Já não precisa do software' })
    await page.getByRole('button', { name: 'Revogar a chave do Adobe Acrobat Pro' }).click()
    await expect(page.getByRole('status')).toContainText('revogada')
    await page.getByRole('link', { name: 'Chaves', exact: true }).click()
    await expect(page.getByRole('row', { name: /L0020/ })).toContainText('Revogada')
    await capturar(page, '07b-marta-chave-revogada')
    await sair(page)
  })

  await test.step('8. Na entrega do SAP GUI à Carla não há chaves livres: não se entrega e o técnico rejeita', async () => {
    await entrar(page, 'carla.mendes@empresa.pt')
    await pedirChave(page, 'SAP GUI', 'Consultar dados de clientes.')
    await expect(page.getByRole('status')).toContainText('Sara Nunes') // a Carla não sabe se há chaves
    await sair(page)
    await entrar(page, 'sara.nunes@empresa.pt')
    await aprovar(page, 'Carla Mendes')
    await sair(page)
    await entrar(page, 'pedro.santos@empresa.pt')
    await page.getByRole('link', { name: 'Entregas' }).click()
    await expect(page.getByRole('listitem', { name: 'Pedido de Carla Mendes' })).toContainText('Sem chaves livres')
    await assumir(page, 'Carla Mendes')
    const cartao = page.getByRole('listitem', { name: 'Pedido de Carla Mendes' })
    await expect(cartao.getByRole('note')).toContainText('Não há chaves disponíveis do SAP GUI')
    await expect(cartao.getByRole('button', { name: 'Entregar chave' })).toBeDisabled()
    await capturar(page, '08-pedro-sem-chaves-sap')
    await cartao.getByRole('button', { name: 'Rejeitar' }).click()
    await page.getByLabel('Motivo').selectOption({ label: 'Custo elevado' })
    await page.getByRole('button', { name: 'Rejeitar o pedido de Carla Mendes' }).click()
    await expect(page.getByRole('status')).toContainText('Pedido de Carla Mendes rejeitado')
    await sair(page)
  })

  await test.step('9. A Carla faz 3 pedidos e o 4.º é recusado pelo limite de pedidos em curso', async () => {
    await entrar(page, 'carla.mendes@empresa.pt')
    for (const software of ['Adobe Acrobat Pro', 'Power BI Pro', 'Visual Studio Professional']) {
      await pedirChave(page, software, 'Campanha de dezembro.')
      await expect(page.getByRole('status')).toContainText('à espera da aprovação de Sara Nunes')
    }
    await pedirChave(page, 'PyCharm Professional', 'Campanha de dezembro.')
    await expect(page.getByRole('alert')).toContainText('3 pedidos em curso')
    await capturar(page, '09-carla-limite-de-pedidos')
    await sair(page)
  })

  await test.step('10. A Helena (topo) pede o Power BI: vai logo para o Suporte IT', async () => {
    await entrar(page, 'helena.reis@empresa.pt')
    await pedirChave(page, 'Power BI Pro', 'Painel da direção.')
    await expect(page.getByRole('status')).toContainText('Segue logo para o Suporte IT')
    await capturar(page, '10-helena-vai-para-o-suporte')
  })
})
