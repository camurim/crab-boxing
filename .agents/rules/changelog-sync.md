---
trigger: always_on
description: Garante que toda atualização relevante no Crab Boxing seja refletida no changelog.json e no fallback embutido.
---

# Regra de Atualização do Changelog (`changelog.json`)

Sempre que implementar uma atualização relevante no projeto **Crab Boxing** — incluindo novas mecânicas, modos de jogo, personagens, golpes especiais, telas/UI, efeitos sonoros, correções de bugs visíveis ao jogador ou mudanças de build/empacotamento — você **DEVE** refletir essa mudança no changelog embutido do jogo antes de concluir a tarefa:

1. **Atualize `public/assets/changelog.json`:**
   - Adicione um destaque curto, claro e em português do Brasil em `highlights` da versão atual (`releases[0]`), ou crie uma nova entrada de versão (atualizando também `currentVersion`) quando o usuário solicitar um incremento de versão/release.
2. **Mantenha o fallback sincronizado em `src/changelog.ts`:**
   - Espelhe a mesma atualização em `DEFAULT_CHANGELOG` dentro de `src/changelog.ts`, garantindo que o botão **Novidades** no Menu Inicial reflita o conteúdo atualizado mesmo antes do fetch ou em execução offline.
3. **Quando dispensar:**
   - Alterações puramente internas sem impacto para o jogador (ex.: refatorações silenciosas, ajustes triviais de formatação/comentários ou alterações apenas em regras/documentação interna) não precisam alterar o `changelog.json`.
