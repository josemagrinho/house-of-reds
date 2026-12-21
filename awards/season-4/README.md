# House of Reds — Prémios da Temporada 4 (Almoço)

Tudo o que é necessário para continuar a gerar os prémios individuais e slides da Temporada 4 a partir de qualquer computador.

- **Google Slides Presentation ID:** `1upL5YHGYcdQuqWg3zxqMxu8bBmDgu2dnffGT_uhdEwA`
- **Link direto:** https://docs.google.com/presentation/d/1upL5YHGYcdQuqWg3zxqMxu8bBmDgu2dnffGT_uhdEwA/edit
- **Conta Google (`gslides`):** `jmb.magrinho@gmail.com`

## Ficheiros nesta pasta

- [`apresentacao-almoco-t4.md`](./apresentacao-almoco-t4.md) — Guião completo em PT-PT (Introdução sem spoilers + 14 prémios individuais + 5 Grandes Prémios Gerais + regras de terminologia).
- [`fotos-premios-t4.md`](./fotos-premios-t4.md) — Galeria das fotos editadas dos prémios já gerados.
- [`images/`](./images/) — Imagens finais 3:4 inseridas nos slides de revelação.
- [`scripts/add_award_pair.py`](./scripts/add_award_pair.py) — Template Python que gera os 2 slides gémeos (**Mistério + Revelação**) no tema *House of Reds Editorial Minimal* (incluindo suporte a **Dupla/Tripla Premiação** a dourado).
- [`scripts/build_intro_slides.py`](./scripts/build_intro_slides.py) — Script de referência usado para gerar a Capa e os Diapositivos 1–7.

## Regras de Estilo & Terminologia

- Usar sempre **greens / reds** (nunca *verdes / vermelhos*, exceto no nome *O Lanterna Vermelha*).
- Nunca usar *frango* (usar **pior red** ou **maior red**).
- Referir sempre **almoço** (nunca *jantar*).
- Sem numeração `XX / 14` nos cabeçalhos dos prémios individuais, para os slides poderem ser reordenados livremente.
- Slide Mistério: **zero nomes de jogadores** (nem nas provas nem na frase de entrega).
- Foto editada: formato retrato **3:4**, inserida no slide de revelação em `--x 494.75 --y 98 --width 178.5 --height 238`.

## Progresso (6 / 14 feitos · 20 slides no deck)

### Concluídos
- [x] Capa + Diapositivos 1–7 (Introdução sem spoilers)
- [x] **João Ovelheira** — *Prémio "O Assassino de Múltiplas"* ★ *(+ O Professor Chibanga / Talvez a Pior Odd e Red)*
- [x] **Miguel Fradinho** — *Prémio "Modo Seguro / Caga-Taco Profissional"*
- [x] **Ricardo Pé-Leve** — *Prémio "O Rabudo de Aço"* ★ *(+ O GOAT / Melhor Tipster)*
- [x] **Alexandre Rodrigues** — *Prémio "O Amaldiçoado / Quase-Quase"*
- [x] **Pedro Regouga** — *Prémio "O Agente da Mossad" (e Viajante Fora de Casa)*
- [x] **José Magrinho** — *Prémio "O Rei das Secundárias"* ★ *(+ O Sniper / Talvez a Maior Odd e Green)*

### Por fazer (8)
- [ ] **João Facas** — *Prémio "O Cirurgião do 1-0"*
- [ ] **Filipe Galveias** — *Prémio "Raphinha > Málaga"*
- [ ] **David Freixa** — *Prémio "O Ex Tóxico do Sporting" (e Sr. Early Win)*
- [ ] **Diogo Cardinhos** — *Prémio "O Rei do 0-0" (e Turista de Sofá)*
- [ ] **Pedro Gaitas** — *Prémio "Tudo ou Nada / VIP do Casino"*
- [ ] **Ricardo Santos** — *Prémio "O Cientista Maluco" ("Mas Esse Mercado Existe?")*
- [ ] **Pedro Lascas** — *Prémio "Thanos" (e Ícaro)*
- [ ] **Carlos Carvalho** — *Prémio "O Mecenas / Banco Nacional"* ★ *(+ O Lanterna Vermelha / Pior Tipster & Tio Patinhas / Patrocinador Oficial do Almoço)*

## Prompt pronto a usar noutro computador

```text
Próximo prémio individual: [NOME DO JOGADOR]
Ideia para a foto (opcional): [ex: "estilo cirurgião" ou "ao teu critério"]

Passos a executar tudo seguido:
1. Lê `awards/season-4/README.md` e `awards/season-4/apresentacao-almoco-t4.md` para consultar o prémio, estatísticas, frase de entrega e regras de terminologia (greens/reds, almoço, zero spoilers no slide Mistério).
2. Edita a foto anexada (formato retrato 3:4) para ficar ainda mais engraçada e ligada ao prémio, preservando a cara e os elementos principais que tornam a foto original cómica.
3. Guarda a foto editada em `awards/season-4/images/` e atualiza `awards/season-4/fotos-premios-t4.md` e a checklist em `awards/season-4/README.md`.
4. Cria os 2 slides gémeos (Mistério + Revelação) na apresentação Google Slides ID `1upL5YHGYcdQuqWg3zxqMxu8bBmDgu2dnffGT_uhdEwA` usando `awards/season-4/scripts/add_award_pair.py` (incluindo `general_awards` se tiver Dupla/Tripla Premiação), insere a foto editada no slide de Revelação (`--x 494.75 --y 98 --width 178.5 --height 238`) e exporta o PDF para verificar o alinhamento visual.
```
