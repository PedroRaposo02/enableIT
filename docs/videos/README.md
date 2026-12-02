# Vídeos de demonstração

Um vídeo curto para cada funcionalidade do enableIT, gravado num browser a sério (Chromium) pelo Playwright. Cada vídeo tem uma legenda no canto a explicar o que está a acontecer.

Os vídeos estão em MP4 (H.264): abrem em qualquer computador, no GitHub e no PowerPoint, para a apresentação.

Os vídeos seguem a ordem do guião de demonstração, porque cada um parte do que o anterior deixou feito. Por exemplo, o pedido que o Rui aprova no vídeo 4 é o que a Ana fez no vídeo 2, e é esse que o técnico entrega no vídeo 5.

| Vídeo | O que mostra | Requisitos |
|---|---|---|
| [01-entrar.mp4](01-entrar.mp4) | Um email de fora é recusado; a palavra-passe errada dá uma mensagem que não diz qual dos dois falhou; com os dados certos, a Ana entra | UC01, RNG07 |
| [02-pedir-chave.mp4](02-pedir-chave.mp4) | A Ana pede o Visual Studio em dois passos; fica à espera do Rui, sem nada sobre chaves livres | UC02, RNG01 |
| [03-o-que-ja-tem.mp4](03-o-que-ja-tem.mp4) | O que a Ana já pediu ou já tem aparece bloqueado, com a razão | RNG04 |
| [04-aprovar.mp4](04-aprovar.mp4) | O Rui aprova; o pedido segue para o Suporte IT (o Rui não vê chaves) | UC04, RF04 |
| [05-entregar.mp4](05-entregar.mp4) | O Pedro (técnico) vê as chaves livres, assume o pedido e entrega a chave; a Ana vê o código e copia-o | RNG05, UC03 |
| [06-rejeitar.mp4](06-rejeitar.mp4) | O Rui rejeita o pedido do Bruno com motivo e comentário; o Bruno vê-o no histórico | UC04, RNG03 |
| [07-historico.mp4](07-historico.mp4) | O histórico de um pedido: pedido, aprovado, em execução e concluído, com quem fez cada passo | UC03, RNF03 |
| [08-administracao.mp4](08-administracao.mp4) | A administradora consulta os utilizadores, o software com os totais e as chaves com quem as usa | UC09, UC10 |
| [09-registos.mp4](09-registos.mp4) | Os registos de atividade, numa tabela que cabe na página, com os filtros por estado e por colaborador (as listas aparecem abertas) | UC08 |
| [10-revogar.mp4](10-revogar.mp4) | A Marta revoga o Acrobat na ficha da Ana e abre o histórico desse pedido; a chave fica «Revogada» e não volta a ser entregue | UC11, RNG08, UC03 |
| [11-substituto.mp4](11-substituto.mp4) | Com o Rui ausente, o técnico liga «Todos os pendentes» e aprova o pedido da Ana | UC04, RNG01 |
| [12-sem-chaves.mp4](12-sem-chaves.mp4) | A Carla pede o SAP GUI e a Sara aprova; na entrega, o aviso diz que não há chaves, «Entregar chave» fica desativado e o técnico rejeita o pedido | RNG05 |
| [13-limite-de-pedidos.mp4](13-limite-de-pedidos.mp4) | A Carla faz 3 pedidos; o quarto é recusado até algum terminar | RNG06 |
| [14-instalacao.mp4](14-instalacao.mp4) | O Bruno pede o Notepad++ (sem chave); o Rui aprova e o técnico marca-o como instalado | RNG09 |
| [15-hierarquia.mp4](15-hierarquia.mp4) | O pedido do Rui vai para a Helena; o pedido da Helena, no topo, vai logo para o Suporte IT | RNG01, RNG02 |
| [16-permissoes.mp4](16-permissoes.mp4) | A Marta sai das «Entregas» e a Ana, ao entrar, vai para «As minhas chaves»; pelo endereço da administração vê «Sem permissão» | UC01, RNF02 |
| [17-criar-chave.mp4](17-criar-chave.mp4) | A Marta cria uma chave do SAP GUI para testar: o código vem gerado e o número (L0100) é automático | UC10 |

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
