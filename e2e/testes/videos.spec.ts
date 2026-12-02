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
  // O nome pode ter caracteres especiais de expressões regulares (Notepad++): escapam-se.
  await page.getByRole('radio', { name: new RegExp(software.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).check()
  await pausa(page, 500)
  await escrever(page, 'Justificação', justificacao)
  await page.getByRole('button', { name: `Pedir ${software}` }).click()
}

/** Abre o histórico de um pedido (em «As minhas chaves» ou na ficha do utilizador) e desce até ele (estado: para escolher entre pedidos do mesmo programa). */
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

/** No ecrã «Entregas», o técnico assume o pedido do colaborador e carrega no botão de entregar. */
async function assumirEEntregar(page: Page, colaborador: string, botao = 'Entregar chave') {
  await page.getByRole('link', { name: 'Entregas' }).click()
  await legenda(page, 'Em «Entregas», o técnico vê os pedidos aprovados e as chaves livres.')
  await page.getByRole('listitem', { name: `Pedido de ${colaborador}` }).getByRole('button', { name: 'Assumir' }).click()
  await legenda(page, 'Assume o pedido: passa a «Em execução», em nome dele.')
  await page.getByRole('listitem', { name: `Pedido de ${colaborador}` }).getByRole('button', { name: botao }).click()
}

async function aprovarComo(page: Page, colaborador: string) {
  await page.getByRole('link', { name: 'Aprovações' }).click()
  await page.getByRole('listitem', { name: new RegExp(colaborador) }).getByRole('button', { name: 'Aprovar' }).click()
  await expect(page.getByRole('status')).toContainText('aprovado')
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
    await legenda(page, 'Pedir são dois passos: o programa e para que é. Não se vê nada sobre chaves livres.')
    await pedirChave(page, 'Visual Studio Professional', 'Desenvolver macros para a contabilidade.')
    await expect(page.getByRole('status')).toContainText('Rui Costa')
    await legenda(page, 'O pedido fica à espera da aprovação do Rui, o responsável dela (RNG01).')
  })
})

test('03 nao pede o que ja pediu ou ja tem', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '03-o-que-ja-tem', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'Cada pessoa só pode ter um pedido de cada programa (RNG04).')
    await page.getByRole('link', { name: 'Pedir chave' }).click()
    await legenda(page, 'O Visual Studio já está pedido e o Power BI e o Acrobat ela já tem.')
    await legenda(page, 'Por isso aparecem bloqueados, com a razão: não dá para pedir outra vez.')
  })
})

test('04 o responsavel aprova', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '04-aprovar', async (page) => {
    await entrar(page, 'rui.costa@empresa.pt', 'O Rui é o responsável da equipa da Ana.')
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await legenda(page, 'Em «Aprovações» vê o pedido e a justificação da Ana. Não vê chaves.')
    await aprovarComo(page, 'Ana Silva')
    await legenda(page, 'Ao aprovar, o pedido segue para o Suporte IT.')
  })
})

test('05 o tecnico entrega a chave', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '05-entregar', async (page) => {
    await entrar(page, 'pedro.santos@empresa.pt', 'O Pedro é técnico do Suporte IT.')
    await assumirEEntregar(page, 'Ana Silva')
    await expect(page.getByRole('status')).toContainText('entregue')
    await legenda(page, 'Entrega: o sistema dá a chave livre com o número mais baixo (RNG05).')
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

test('06 rejeitar um pedido', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '06-rejeitar', async (page) => {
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

test('07 historico de um pedido', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '07-historico', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'Cada pedido guarda todas as alterações (RNF03).')
    await abrirHistorico(page, 'Visual Studio Professional', 'Ativa')
    await legenda(page, 'O Visual Studio: pedido pela Ana, aprovado pelo Rui, assumido e entregue pelo Pedro.')
  })
})

test('08 administracao: utilizadores, software e chaves', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '08-administracao', async (page) => {
    await entrar(page, 'marta.pinto@empresa.pt', 'A Marta é administradora: entra logo na Administração.')
    await legenda(page, 'Utilizadores: o perfil, o responsável de cada um e as chaves ativas.')
    await page.getByRole('link', { name: 'Software' }).click()
    await legenda(page, 'Software: quantas chaves há, livres, em uso, expiradas e revogadas.')
    await page.getByRole('link', { name: 'Chaves', exact: true }).click()
    await legenda(page, 'Chaves: cada código e quem o está a usar.')
    await page.mouse.wheel(0, 500)
    await legenda(page, 'O nome de quem usa a chave abre a ficha dessa pessoa.')
  })
})

test('09 registos de atividade', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '09-registos', async (page) => {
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

test('10 gerir as chaves de um utilizador e revogar', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '10-revogar', async (page) => {
    await entrar(page, 'marta.pinto@empresa.pt', 'A Ana já não usa o Acrobat.')
    await page.getByRole('link', { name: 'Ana Silva' }).click()
    await legenda(page, 'Na ficha da Ana, a Marta vê as chaves e todos os pedidos dela.')
    await page.getByRole('article', { name: 'Adobe Acrobat Pro' }).getByRole('button', { name: 'Revogar' }).click()
    await legenda(page, 'Revogar pede um motivo de revogação (RNG08).')
    await escolherNaLista(page, 'Motivo', { label: 'Já não precisa do software' })
    await page.getByRole('button', { name: 'Revogar a chave do Adobe Acrobat Pro' }).click()
    await expect(page.getByRole('status')).toContainText('revogada')
    await abrirHistorico(page, 'Adobe Acrobat Pro', 'Revogada')
    await legenda(page, 'Cada pedido da ficha abre o seu histórico: quem pediu, aprovou, entregou e revogou.')
    await page.getByRole('link', { name: 'Chaves', exact: true }).click()
    await page.getByRole('row', { name: /L0020/ }).scrollIntoViewIfNeeded()
    await legenda(page, 'A chave fica «Revogada» e nunca volta a ser entregue.')
  })
})

test('11 aprovar em substituicao', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '11-substituto', async (page) => {
    await entrar(page, 'ana.silva@empresa.pt', 'A Ana pede o PyCharm.')
    await pedirChave(page, 'PyCharm Professional', 'Scripts de automação.')
    await expect(page.getByRole('status')).toContainText('Rui Costa')
    await sair(page)
    await entrar(page, 'pedro.santos@empresa.pt', 'O Rui está de férias. O Pedro, do Suporte IT, pode substituí-lo.')
    await page.getByRole('link', { name: 'Aprovações' }).click()
    await legenda(page, 'Não é responsável de ninguém, por isso a lista dele está vazia.')
    await page.getByLabel(/Todos os pendentes/).check()
    await legenda(page, 'Com «Todos os pendentes», decide em substituição do responsável.')
    await page.getByRole('listitem', { name: /Ana Silva/ }).getByRole('button', { name: 'Aprovar' }).click()
    await expect(page.getByRole('status')).toContainText('aprovado')
    await legenda(page, 'O pedido da Ana fica aprovado e segue para as entregas.')
  })
})

test('12 sem chaves livres', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '12-sem-chaves', async (page) => {
    await entrar(page, 'carla.mendes@empresa.pt', 'A Carla pede o SAP GUI. Não sabe se há chaves.')
    await pedirChave(page, 'SAP GUI', 'Consultar dados de clientes.')
    await expect(page.getByRole('status')).toContainText('Sara Nunes')
    await sair(page)
    await entrar(page, 'sara.nunes@empresa.pt', 'A Sara, responsável dela, aprova.')
    await aprovarComo(page, 'Carla Mendes')
    await sair(page)
    await entrar(page, 'pedro.santos@empresa.pt', 'O Pedro vê que não há chaves livres do SAP GUI.')
    await page.getByRole('link', { name: 'Entregas' }).click()
    const cartao = page.getByRole('listitem', { name: 'Pedido de Carla Mendes' })
    await cartao.getByRole('button', { name: 'Assumir' }).click()
    await expect(cartao.getByRole('button', { name: 'Entregar chave' })).toBeDisabled()
    await legenda(page, 'Em execução, o aviso diz que não há chaves e «Entregar chave» fica desativado (RNG05).')
    await cartao.getByRole('button', { name: 'Rejeitar' }).click()
    await escolherNaLista(page, 'Motivo', { label: 'Custo elevado' })
    await page.getByRole('button', { name: 'Rejeitar o pedido de Carla Mendes' }).click()
    await expect(page.getByRole('status')).toContainText('rejeitado')
    await legenda(page, 'Sem chaves para entregar, o Pedro rejeita o pedido com um motivo.')
  })
})

test('13 limite de pedidos em curso', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '13-limite-de-pedidos', async (page) => {
    await entrar(page, 'carla.mendes@empresa.pt', 'Pode ter as chaves que precisar, mas só 3 pedidos em curso (RNG06).')
    for (const software of ['Adobe Acrobat Pro', 'Power BI Pro', 'Visual Studio Professional']) {
      await pedirChave(page, software, 'Campanha de dezembro.')
      await expect(page.getByRole('status')).toContainText('Sara Nunes')
    }
    await legenda(page, 'Três pedidos à espera da Sara, a responsável dela.')
    await pedirChave(page, 'PyCharm Professional', 'Campanha de dezembro.')
    await expect(page.getByRole('alert')).toContainText('3 pedidos em curso')
    await legenda(page, 'O quarto é recusado até algum dos outros terminar.')
  })
})

test('14 instalar software sem chave', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '14-instalacao', async (page) => {
    await entrar(page, 'bruno.lopes@empresa.pt', 'O Notepad++ não precisa de chave: pede-se uma instalação.')
    await pedirChave(page, 'Notepad++', 'Editar ficheiros de configuração.')
    await expect(page.getByRole('status')).toContainText('Rui Costa')
    await sair(page)
    await entrar(page, 'rui.costa@empresa.pt', 'O Rui aprova.')
    await aprovarComo(page, 'Bruno Lopes')
    await sair(page)
    await entrar(page, 'pedro.santos@empresa.pt', 'O Pedro instala o programa e marca-o como instalado.')
    await assumirEEntregar(page, 'Bruno Lopes', 'Marcar como instalado')
    await expect(page.getByRole('status')).toContainText('entregue')
    await sair(page)
    await entrar(page, 'bruno.lopes@empresa.pt', 'O Bruno vê o Notepad++ como «Instalado».')
    await page.getByRole('heading', { name: 'Os meus pedidos' }).scrollIntoViewIfNeeded()
    await pausa(page, 1500)
  })
})

test('15 hierarquia: o topo e o pedido de um responsavel', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '15-hierarquia', async (page) => {
    await entrar(page, 'rui.costa@empresa.pt', 'O Rui também pede chaves. Quem aprova é a superior dele.')
    await pedirChave(page, 'PyCharm Professional', 'Rever os scripts da equipa.')
    await expect(page.getByRole('status')).toContainText('Helena Reis')
    await legenda(page, 'O pedido de um responsável vai para o superior (RNG02).')
    await sair(page)
    await entrar(page, 'helena.reis@empresa.pt', 'A Helena está no topo da hierarquia.')
    await aprovarComo(page, 'Rui Costa')
    await legenda(page, 'Aprova o pedido do Rui.')
    await pedirChave(page, 'Power BI Pro', 'Painel da direção.')
    await expect(page.getByRole('status')).toContainText('Suporte IT')
    await legenda(page, 'Como não tem superior, o pedido dela vai logo para o Suporte IT.')
  })
})

test('16 permissoes de cada perfil', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '16-permissoes', async (page) => {
    await entrar(page, 'marta.pinto@empresa.pt', 'A Marta (administradora) está nas «Entregas» e sai.')
    await page.getByRole('link', { name: 'Entregas' }).click()
    await pausa(page, 1000)
    await sair(page)
    await legenda(page, 'Quem entra a seguir vai para a sua página inicial, e não para a de quem saiu.')
    await escrever(page, 'Email', 'ana.silva@empresa.pt')
    await escrever(page, 'Palavra-passe', 'Demo1234!')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('heading', { name: 'As minhas chaves' })).toBeVisible()
    await legenda(page, 'A Ana é colaboradora: entra em «As minhas chaves».')
    await page.goto('/admin/chaves')
    await expect(page.getByRole('heading', { name: 'Sem permissão' })).toBeVisible()
    await legenda(page, 'Se abrir o endereço da administração, vê «Sem permissão» (RNF02).')
    await page.getByRole('link', { name: 'Ir para a página inicial' }).click()
    await expect(page.getByRole('heading', { name: 'As minhas chaves' })).toBeVisible()
    await sair(page)
    await entrar(page, 'rui.costa@empresa.pt', 'O Rui é responsável: aprova, mas não vê «Entregas» nem as chaves.')
    await legenda(page, 'E a API recusa (403) o que cada perfil não pode fazer.')
  })
})

test('17 criar uma chave para testar', async ({ browser, baseURL }) => {
  await gravar(browser, baseURL, '17-criar-chave', async (page) => {
    await entrar(page, 'marta.pinto@empresa.pt', 'O SAP GUI não tem chaves livres. A Marta cria uma para testar.')
    await page.getByRole('link', { name: 'Chaves', exact: true }).click()
    await page.getByRole('button', { name: 'Nova chave' }).click()
    await legenda(page, 'O código vem gerado e a validade preenchida. O número da chave é automático.')
    await escolherNaLista(page, 'Software', { label: 'SAP GUI' })
    await page.getByRole('button', { name: 'Criar chave' }).click()
    await expect(page.getByRole('status')).toContainText('criada')
    await legenda(page, 'A chave nova (L0100) fica «Ativa» e livre para ser entregue.')
    await page.getByRole('row', { name: /L0100/ }).scrollIntoViewIfNeeded()
    await pausa(page, 1500)
  })
})
