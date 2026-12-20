---
trigger: always_on
description: Garante que toda atualização relevante ou mudança de versão no Crab Boxing seja refletida com versão atualizada em changelog.json, changelog.ts e no manual .docx.
---

# Regra de Atualização de Versão, Changelog (`changelog.json` / `changelog.ts`) e Manual (`.docx`)

Sempre que implementar uma atualização relevante no projeto **Crab Boxing** — incluindo novas mecânicas, modos de jogo, personagens, golpes especiais, telas/UI, efeitos sonoros, correções de bugs visíveis ao jogador, mudanças de build/empacotamento ou preparação de uma nova versão/release — você **DEVE** refletir essa mudança antes de concluir a tarefa:

1. **Atualize a versão e os destaques em `public/assets/changelog.json`:**
   - Mantenha `currentVersion` e `releases[0].version` sempre alinhados com a **versão atual do jogo** (e com a tag Git/release correspondente, no formato `vX.Y.Z`, ex.: `v0.1.1`, `v0.1.2`).
   - Ao preparar uma nova release ou incremento de versão, crie uma nova entrada no topo de `releases` (ou atualize `releases[0].version` e `currentVersion` conforme solicitado), mantendo `title` coerente com as novidades atuais.
   - Adicione destaques curtos, claros e em português do Brasil em `highlights` da versão atual (`releases[0]`).
2. **Mantenha `src/changelog.ts` 100% sincronizado:**
   - Espelhe exatamente os mesmos valores de `currentVersion`, `version`, `date`, `title` e `highlights` em `DEFAULT_CHANGELOG` dentro de `src/changelog.ts`, garantindo que o botão **Novidades** no Menu Inicial reflita sempre a versão atual mesmo antes do fetch ou em execução offline.
3. **Atualize automaticamente o manual `00 - LEIA-ME E NOVIDADES - Crab Boxing.docx`:**
   - Execute `python3 scripts/update-manual-docx.py` (ou `make update-docs`) após atualizar `fighters.json` e/ou `changelog.json`, mantendo o documento `.docx` sempre sincronizado com a versão atual do jogo, elenco regular (sem spoilers dos chefes secretos), controles e novidades mais recentes.
4. **Quando dispensar:**
   - Alterações puramente internas sem impacto para o jogador (ex.: refatorações silenciosas, ajustes triviais de formatação/comentários ou alterações apenas em regras/documentação interna) não precisam alterar o `changelog.json`, `changelog.ts` nem regerar o `.docx`.
