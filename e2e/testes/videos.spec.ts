// Gravação dos vídeos de demonstração (ferramenta de testes): um vídeo por funcionalidade.
// Só corre com GRAVAR_VIDEOS=1 (ver docs/videos/README.md). Precisa da base de dados acabada de criar.
// Os vídeos seguem a ordem do guião, porque cada um parte do que o anterior deixou feito.
import { expect, test, type Browser, type Page } from '@playwright/test'

test.skip(!process.env.GRAVAR_VIDEOS, 'Os vídeos só se gravam com GRAVAR_VIDEOS=1.')
test.describe.configure({ mode: 'serial' })
test.setTimeout(180_000)

const TAMANHO = { width: 1280, height: 720 }

/** Espera um pouco, para quem vê o vídeo ter tempo de ler. */
const pausa = (page: Page, ms = 1000) => page.waitForTimeout(ms)

/** Mostra (ou troca) a legenda no canto do ecrã, a explicar o que está a acontecer. */
async function legenda(page: Page, texto: string) {
  await page.evaluate((t) => {
    let caixa = document.getElementById('legenda-video')
    if (!caixa) {
      caixa = document.createElement('div')
      caixa.id = 'legenda-video'
      caixa.style.cssText =
        // No canto de cima, à direita, logo abaixo do cabeçalho: é onde as páginas não têm conteúdo.
        'position:fixed;top:84px;right:24px;z-index:9999;max-width:440px;' +
        'padding:12px 20px;border-radius:8px;background:rgb(27 42 65 / .94);color:#fff;' +
        'font:500 18px "IBM Plex Sans",sans-serif;box-shadow:0 4px 16px rgb(0 0 0 / .25);pointer-events:none'
      document.body.appendChild(caixa)
    }
    caixa.textContent = t
  }, texto)
  // Tempo para ler: cerca de 45 ms por letra, e pelo menos 2 segundos.
  await pausa(page, Math.max(2000, texto.length * 45))
}

/** Escreve depressa mas à vista, como uma pessoa habituada ao teclado. */
async function escrever(page: Page, rotulo: string | RegExp, texto: string) {
  const campo = page.getByLabel(rotulo)
  await campo.click()
  await campo.pressSequentially(texto, { delay: 18 })
}

/**
 * Escolhe uma opção numa lista (select) mostrando-a aberta.
 * O vídeo do browser não grava a lista nativa a abrir, por isso a lista abre-se dentro da página
 * (atributo size) durante uns segundos, escolhe-se a opção, e volta ao normal.
 */
async function escolherNaLista(page: Page, rotulo: string, opcao: { label: string } | string) {
  const lista = page.getByLabel(rotulo)
  await lista.evaluate((el: HTMLSelectElement) => (el.size = Math.min(el.options.length, 8)))
  await pausa(page, 1400)
  await lista.selectOption(opcao)
  await pausa(page, 700)
  await lista.evaluate((el: HTMLSelectElement) => (el.size = 0))
  await pausa(page, 600)
}

/** Entra com o email dado e volta a pôr a legenda (a página de entrar recarrega). */
async function entrar(page: Page, email: string, texto: string) {
  await page.goto('/')
  await legenda(page, texto)
  await escrever(page, 'Email', email)
  await escrever(page, 'Palavra-passe', 'Demo1234!')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible()
  await pausa(page, 800)
}

async function sair(page: Page) {
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
}

async function pedirChave(page: Page, software: string, justificacao: string) {
  await page.getByRole('link', { name: 'Pedir chave' }).click()
  await pausa(page, 700)
  await page.getByRole('radio', { name: new RegExp(software) }).check()
  await pausa(page, 500)
  await escrever(page, 'Justificação', justificacao)
  await page.getByRole('button', { name: `Pedir chave do ${software}` }).click()
}

/** Abre o histórico de um pedido em «As minhas chaves» e desce até ele (estado: para escolher entre pedidos do mesmo programa). */
async function abrirHistorico(page: Page, software: string, estado: string) {
  const linha = page.getByRole('row', { name: new RegExp(software) }).filter({ hasText: estado })
  await linha.getByRole('button', { name: 'Histórico' }).click()
  await page.locator('.historico').scrollIntoViewIfNeeded()
  await pausa(page, 600)
}

/**
 * Grava um vídeo: abre um browser novo com gravação, corre o cenário e guarda videos/<nome>.webm.
 */
async function gravar(browser: Browser, baseURL: string | undefined, nome: string, cenario: (page: Page) => Promise<void>) {
  const contexto = await browser.newContext({
    baseURL,
    locale: 'pt-PT',
    viewport: TAMANHO,
    recordVideo: { dir: 'videos/tmp', size: TAMANHO },
  })
  const page = await contexto.newPage()
  try {
    await cenario(page)
    await pausa(page, 1500)
  } finally {
    await contexto.close()
    await page.video()?.saveAs(`videos/${nome}.webm`)
  }
}

test('01 entrar com o email da empresa', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '01-entrar', async (page) => {
    await page.goto('/')
    await legenda(page, 'Só entra quem tem o email da empresa (RNG07).')
    await escrever(page, 'Email', 'ana@gmail.com')
    await escrever(page, 'Palavra-passe', 'Demo1234!')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('alert')).toContainText('email da empresa')
    await legenda(page, 'Um email de fora é recusado. Agora com a palavra-passe errada:')
    await page.getByLabel('Email').fill('')
    await escrever(page, 'Email', 'ana.silva@empresa.pt')
    await page.getByLabel('Palavra-passe').fill('')
    await escrever(page, 'Palavra-passe', 'errada')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('alert')).toContainText('incorretos')
    await legenda(page, 'A mensagem não diz se errou o email ou a palavra-passe.')
    await page.getByLabel('Palavra-passe').fill('')
    await escrever(page, 'Palavra-passe', 'Demo1234!')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('heading', { name: 'As minhas chaves' })).toBeVisible()
    await legenda(page, 'Com os dados certos, a Ana vê as chaves que já tem.')
  })
})

test('02 pedir uma chave', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '02-pedir-chave', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'A Ana precisa do Visual Studio.')
    await legenda(page, 'Pedir uma chave são dois passos: o programa e para que é.')
    await pedirChave(page, 'Visual Studio Professional', 'Desenvolver macros para a contabilidade.')
    await expect(page.getByRole('status')).toContainText('Rui Costa')
    await legenda(page, 'O pedido fica à espera da aprovação do Rui, o responsável dela (RNG01).')
    await page.getByRole('link', { name: 'As minhas chaves' }).click()
    await page.getByRole('heading', { name: 'Os meus pedidos' }).scrollIntoViewIfNeeded()
    await legenda(page, 'Em «Os meus pedidos», aparece «À espera de aprovação».')
  })
})

test('03 nao pede o que ja pediu ou ja tem', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '03-o-que-ja-tem', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'Cada pessoa só pode ter um pedido de cada programa (RNG04).')
    await page.getByRole('link', { name: 'Pedir chave' }).click()
    await legenda(page, 'O Visual Studio já está pedido e o Power BI e o Acrobat ela já tem.')
    await page.getByText('Já pediu: à espera de aprovação').hover()
    await legenda(page, 'Por isso aparecem bloqueados, com a razão: não dá para pedir outra vez.')
  })
})

test('04 aprovar um pedido', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '04-aprovar', async (page) => {
    await entrar(page, 'rui.costa@empresa.pt', 'O Rui é o responsável da equipa da Ana.')
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await legenda(page, 'Em «Aprovações» vê o pedido e a justificação da Ana.')
    await page.getByRole('listitem', { name: /Ana Silva/ }).getByRole('button', { name: 'Aprovar' }).click()
    await expect(page.getByRole('status')).toContainText('aprovado')
    await legenda(page, 'Ao aprovar, a chave é entregue logo.')
    await sair(page)
    await entrar(page, 'ana.silva@empresa.pt', 'A Ana entra outra vez.')
    const etiqueta = page.getByRole('article', { name: 'Visual Studio Professional' })
    await legenda(page, 'A nova chave aparece como uma etiqueta, com o código escondido.')
    await etiqueta.getByRole('button', { name: 'Mostrar' }).click()
    await pausa(page)
    await etiqueta.getByRole('button', { name: 'Copiar' }).click()
    await legenda(page, '«Mostrar» revela o código e «Copiar» copia-o.')
  })
})

test('05 rejeitar um pedido', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '05-rejeitar', async (page) => {
    await entrar(page, 'bruno.lopes@empresa.pt', 'O Bruno pede o Power BI.')
    await pedirChave(page, 'Power BI Pro', 'Ver os relatórios.')
    await expect(page.getByRole('status')).toContainText('Rui Costa')
    await sair(page)
    await entrar(page, 'rui.costa@empresa.pt', 'O Rui acha que o Bruno não precisa.')
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await page.getByRole('listitem', { name: /Bruno Lopes/ }).getByRole('button', { name: 'Rejeitar' }).click()
    await legenda(page, 'Para rejeitar, tem de escolher um motivo (RNG03).')
    await escolherNaLista(page, 'Motivo', { label: 'Já existe alternativa aprovada' })
    await escrever(page, 'Comentário (opcional)', 'Os relatórios já estão no SharePoint.')
    await page.getByRole('button', { name: 'Rejeitar o pedido de Bruno Lopes' }).click()
    await expect(page.getByRole('status')).toContainText('rejeitado')
    await sair(page)
    await entrar(page, 'bruno.lopes@empresa.pt', 'O Bruno vê o pedido recusado.')
    await abrirHistorico(page, 'Power BI Pro', 'Recusado')
    await legenda(page, 'No histórico vê quem rejeitou, o motivo e o comentário.')
  })
})

test('06 historico de um pedido', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '06-historico', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'Cada pedido guarda todas as alterações (RNF03).')
    await abrirHistorico(page, 'Power BI Pro', 'Ativa')
    await legenda(page, 'O pedido do Power BI: pedido pela Ana e aprovado pelo Rui.')
    await abrirHistorico(page, 'Visual Studio Professional', 'Ativa')
    await legenda(page, 'O do Visual Studio: o pedido de hoje e a aprovação, com a hora de cada um.')
  })
})

test('07 administracao: utilizadores, software e chaves', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '07-administracao', async (page) => {
    await entrar(page, 'marta.pinto@empresa.pt', 'A Marta é administradora: entra logo na Administração.')
    await legenda(page, 'Utilizadores: o responsável de cada um e as chaves ativas.')
    await page.getByRole('link', { name: 'Software' }).click()
    await legenda(page, 'Software: quantas chaves há, livres, em uso e expiradas.')
    await page.getByRole('link', { name: 'Chaves', exact: true }).click()
    await legenda(page, 'Chaves: cada código e quem o está a usar.')
    await page.mouse.wheel(0, 500)
    await legenda(page, 'O nome de quem usa a chave abre a ficha dessa pessoa.')
  })
})

test('08 registos de atividade', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '08-registos', async (page) => {
    await entrar(page, 'marta.pinto@empresa.pt', 'Os registos de atividade mostram tudo o que aconteceu.')
    await page.getByRole('link', { name: 'Registos de atividade' }).click()
    await legenda(page, 'Do mais recente para o mais antigo, com o autor de cada alteração.')
    await legenda(page, 'Filtro por estado: só as recusas.')
    await escolherNaLista(page, 'Estado', 'Rejeitado')
    await legenda(page, 'E por colaborador:')
    await escolherNaLista(page, 'Colaborador', { label: 'Bruno Lopes' })
    await legenda(page, 'A rejeição do pedido do Bruno, com quem rejeitou, o motivo e o comentário.')
    await page.getByRole('button', { name: 'Limpar filtros' }).click()
    await legenda(page, '«Limpar filtros» volta a mostrar tudo.')
  })
})

test('09 gerir as chaves de um utilizador e revogar', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '09-revogar', async (page) => {
    await entrar(page, 'marta.pinto@empresa.pt', 'A Ana já não usa o Acrobat.')
    await page.getByRole('link', { name: 'Ana Silva' }).click()
    await legenda(page, 'Na ficha da Ana, a Marta vê as chaves e todos os pedidos dela.')
    await page.getByRole('article', { name: 'Adobe Acrobat Pro' }).getByRole('button', { name: 'Revogar' }).click()
    await legenda(page, 'Revogar pede um motivo de revogação (RNG08).')
    await escolherNaLista(page, 'Motivo', { label: 'Já não precisa do software' })
    await page.getByRole('button', { name: 'Revogar a chave do Adobe Acrobat Pro' }).click()
    await expect(page.getByRole('status')).toContainText('revogada')
    await legenda(page, 'A chave volta logo a ficar livre para outra pessoa.')
    await sair(page)
    await entrar(page, 'ana.silva@empresa.pt', 'A Ana deixa de ter o Acrobat.')
    await page.getByRole('heading', { name: 'Os meus pedidos' }).scrollIntoViewIfNeeded()
    await legenda(page, 'Em «Os meus pedidos», a chave aparece como «Revogada».')
  })
})

test('10 aprovar em substituicao', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '10-substituto', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'A Ana pede o PyCharm.')
    await pedirChave(page, 'PyCharm Professional', 'Scripts de automação.')
    await expect(page.getByRole('status')).toContainText('Rui Costa')
    await sair(page)
    await entrar(page, 'pedro.santos@empresa.pt', 'O Rui está de férias. O Pedro é técnico do Suporte IT.')
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await legenda(page, 'Não é responsável de ninguém, por isso a lista dele está vazia.')
    await page.getByLabel(/Todos os pendentes/).check()
    await legenda(page, 'Com «Todos os pendentes», decide em substituição do responsável.')
    await page.getByRole('listitem', { name: /Ana Silva/ }).getByRole('button', { name: 'Aprovar' }).click()
    await expect(page.getByRole('status')).toContainText('aprovado')
    await legenda(page, 'A Ana recebe a chave do PyCharm.')
  })
})

test('11 sem chaves livres', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '11-sem-chaves', async (page) => {
    await entrar(page, 'carla.mendes@empresa.pt', 'A Carla precisa do SAP GUI, mas as duas chaves estão em uso.')
    await page.getByRole('link', { name: 'Pedir chave' }).click()
    await legenda(page, 'Quem pede não vê quantas chaves há livres; o Notepad++ nem se pede (RNG09).')
    await pedirChave(page, 'SAP GUI', 'Consultar dados de clientes.')
    await expect(page.getByRole('alert')).toContainText('Não há chaves disponíveis')
    await legenda(page, 'O pedido é recusado e fica registado com o motivo (RNG05).')
  })
})

test('12 limite de pedidos a espera', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '12-limite-de-pedidos', async (page) => {
    await entrar(page, 'carla.mendes@empresa.pt', 'Pode ter as chaves que precisar, mas só 3 pedidos à espera (RNG06).')
    for (const software of ['Adobe Acrobat Pro', 'Power BI Pro', 'Visual Studio Professional']) {
      await pedirChave(page, software, 'Campanha de dezembro.')
      await expect(page.getByRole('status')).toContainText('Sara Nunes')
    }
    await legenda(page, 'Três pedidos à espera da Sara, a responsável dela.')
    await pedirChave(page, 'PyCharm Professional', 'Campanha de dezembro.')
    await expect(page.getByRole('alert')).toContainText('3 pedidos à espera')
    await legenda(page, 'O quarto é recusado até a Sara decidir algum dos outros.')
  })
})

test('13 hierarquia: o topo e o pedido de um responsavel', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '13-hierarquia', async (page) => {
    await entrar(page, 'rui.costa@empresa.pt', 'O Rui também pede chaves. Quem aprova é a superior dele.')
    await pedirChave(page, 'PyCharm Professional', 'Rever os scripts da equipa.')
    await expect(page.getByRole('status')).toContainText('Helena Reis')
    await legenda(page, 'O pedido de um responsável vai para o superior (RNG02).')
    await sair(page)
    await entrar(page, 'helena.reis@empresa.pt', 'A Helena está no topo da hierarquia.')
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await page.getByRole('listitem', { name: /Rui Costa/ }).getByRole('button', { name: 'Aprovar' }).click()
    await legenda(page, 'Aprova o pedido do Rui.')
    await pedirChave(page, 'Power BI Pro', 'Painel da direção.')
    await expect(page.getByRole('status')).toContainText('está pronta')
    await legenda(page, 'Como não tem superior, a Helena recebe a chave logo.')
  })
})

test('14 permissoes de cada perfil', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '14-permissoes', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'A Ana é colaboradora: não vê «Aprovações» nem «Administração».')
    await page.goto('/admin/chaves')
    await expect(page.getByRole('heading', { name: 'As minhas chaves' })).toBeVisible()
    await legenda(page, 'Mesmo escrevendo o endereço, volta às suas chaves (RNF02).')
    await legenda(page, 'E a API recusa (403) qualquer pedido de administração que não venha de um admin.')
  })
})
