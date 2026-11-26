# AGENTS.md

Site estático sem passo de build. Os ficheiros estão na raiz:
- `index.html`: menu, loja, definições, lobby e arranque do jogo (script inline). O progresso fica em localStorage na chave `arena5` (com `v:2`).
- `arena.mjs`: ciclo do jogo, input, armas (`WEAPONS`), mini e escudo, bot, sincronização online e HUD.
- `arena-physics.mjs`: grelha de construção, colisão e traçado de tiros. É JS puro, sem three.js, e pode ser testado em Node.
- `arena-view.mjs`: renderização da arena e das peças. `arena-avatar.mjs`: modelo do boneco e poses. `arena-showcase.mjs`: pré-visualização e retratos da loja.
- `arena-skins.mjs`: catálogo de skins e rastos (só dados).
- `arena.css`: HUD (construções à direita a meio, armas em baixo ao centro).

Decisões que não são óbvias:
- As paredes vivem em ARESTAS (chave `w<turn>,col,row,level`, turn 0 = aresta em X, 1 = aresta em Z). Os chãos usam `f,...` e as rampas e cones partilham `s,...`. Estas chaves únicas são o que impede as sobreposições.
- Uma parede só bloqueia o movimento que entra nela, por isso quem fica dentro de uma parede pode sair.
- O texto da interface está em português de Portugal.
