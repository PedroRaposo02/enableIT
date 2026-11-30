# Vídeos de demonstração

Um vídeo curto para cada funcionalidade do enableIT, gravado num browser a sério (Chromium) pelo Playwright. Cada vídeo tem uma legenda no canto a explicar o que está a acontecer.

Os vídeos estão em MP4 (H.264): abrem em qualquer computador, no GitHub e no PowerPoint, para a apresentação.

Os vídeos seguem a ordem do guião de demonstração, porque cada um parte do que o anterior deixou feito. Por exemplo, o pedido que o Rui aprova no vídeo 4 é o que a Ana fez no vídeo 2.

| Vídeo | O que mostra | Requisitos |
|---|---|---|
| [01-entrar.mp4](01-entrar.mp4) | Um email de fora da empresa é recusado; a palavra-passe errada dá uma mensagem que não diz qual dos dois falhou; com os dados certos, a Ana entra | UC01, RF01, RNG07 |
| [02-pedir-chave.mp4](02-pedir-chave.mp4) | A Ana pede o Visual Studio em dois passos e o pedido fica à espera do Rui | UC02, RF02, RNG01, RNF05 |
| [03-o-que-ja-tem.mp4](03-o-que-ja-tem.mp4) | Em «Pedir chave», o que a Ana já pediu (Visual Studio) ou já tem (Power BI, Acrobat) aparece bloqueado, com a razão | RNG04 |
| [04-aprovar.mp4](04-aprovar.mp4) | O Rui aprova o pedido da Ana; a Ana vê a etiqueta nova, mostra o código e copia-o | UC04, RF04, UC03 |
| [05-rejeitar.mp4](05-rejeitar.mp4) | O Rui rejeita o pedido do Bruno com um motivo e um comentário; o Bruno vê-o no histórico | UC04, RNG03 |
| [06-historico.mp4](06-historico.mp4) | O histórico de cada pedido, com quem fez cada alteração e quando | UC03, RF03, RNF03 |
| [07-administracao.mp4](07-administracao.mp4) | A administradora consulta os utilizadores, o software com os totais e as chaves com quem as usa | UC09, UC10, RF07 |
| [08-registos.mp4](08-registos.mp4) | Os registos de atividade, com os filtros por estado e por colaborador (as listas aparecem abertas) | UC08, RF08 |
| [09-revogar.mp4](09-revogar.mp4) | A Marta abre a ficha da Ana, vê as chaves dela e revoga o Acrobat; a Ana vê a chave como «Revogada» | UC11, RNG08 |
| [10-substituto.mp4](10-substituto.mp4) | Com o Rui ausente, o técnico liga «Todos os pendentes» e aprova o pedido da Ana | UC04, RNG01 |
| [11-sem-chaves.mp4](11-sem-chaves.mp4) | A Carla pede o SAP GUI e é recusada porque não há chaves livres; o Notepad++ nem se pode pedir | RNG05, RNG09 |
| [12-limite-de-pedidos.mp4](12-limite-de-pedidos.mp4) | A Carla faz 3 pedidos, que ficam à espera da Sara; o quarto é recusado até algum ser decidido | RNG06 |
| [13-hierarquia.mp4](13-hierarquia.mp4) | O pedido do Rui vai para a Helena, a superior dele; a Helena, no topo, recebe a chave logo | RNG01, RNG02 |
| [14-permissoes.mp4](14-permissoes.mp4) | Uma colaboradora não vê os menus de aprovação e de administração, nem lá chega pelo endereço | RNF02 |

## Gravar outra vez

Com a base de dados acabada de criar:

```sh
docker compose -f compose.yaml -f compose.dev.yaml down -v
docker compose -f compose.yaml -f compose.dev.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.dev.yaml --profile e2e run --build -e GRAVAR_VIDEOS=1 --name gravar-videos e2e npx playwright test videos.spec.ts
docker cp gravar-videos:/e2e/videos/. videos-gravados/
docker rm gravar-videos

# O Playwright grava em WebM; converter para MP4 (precisa do ffmpeg instalado)
for f in videos-gravados/*.webm; do
  ffmpeg -i "$f" -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart -an "docs/videos/$(basename "${f%.webm}").mp4"
done
```

O guião dos vídeos está em `e2e/testes/videos.spec.ts`. Sem `GRAVAR_VIDEOS=1`, esses testes não correm.
