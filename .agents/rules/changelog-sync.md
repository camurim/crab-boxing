---
trigger: always_on
description: Garante que toda atualização relevante no Crab Boxing seja refletida no changelog.json, no fallback embutido e no manual .docx.
---

# Regra de Atualização do Changelog (`changelog.json`) e do Manual (`.docx`)

Sempre que implementar uma atualização relevante no projeto **Crab Boxing** — incluindo novas mecânicas, modos de jogo, personagens, golpes especiais, telas/UI, efeitos sonoros, correções de bugs visíveis ao jogador ou mudanças de build/empacotamento — você **DEVE** refletir essa mudança antes de concluir a tarefa:

1. **Atualize `public/assets/changelog.json`:**
   - Adicione um destaque curto, claro e em português do Brasil em `highlights` da versão atual (`releases[0]`), ou crie uma nova entrada de versão (atualizando também `currentVersion`) quando o usuário solicitar um incremento de versão/release.
2. **Mantenha o fallback sincronizado em `src/changelog.ts`:**
   - Espelhe a mesma atualização em `DEFAULT_CHANGELOG` dentro de `src/changelog.ts`, garantindo que o botão **Novidades** no Menu Inicial reflita o conteúdo atualizado mesmo antes do fetch ou em execução offline.
3. **Atualize automaticamente o manual `00 - LEIA-ME E NOVIDADES - Crab Boxing.docx`:**
   - Execute `python3 scripts/update-manual-docx.py` (ou `make update-docs`) após atualizar `fighters.json` e/ou `changelog.json`, mantendo o documento `.docx` sempre sincronizado com a versão, elenco regular (sem spoilers dos chefes secretos), controles e novidades mais recentes.
4. **Quando dispensar:**
   - Alterações puramente internas sem impacto para o jogador (ex.: refatorações silenciosas, ajustes triviais de formatação/comentários ou alterações apenas em regras/documentação interna) não precisam alterar o `changelog.json` nem regerar o `.docx`.
