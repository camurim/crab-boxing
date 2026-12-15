# Crab Boxing

Reimplementação moderna e leve do clássico **Boxing (Atari 2600, 1980)** com visão **top-down**, construída em **HTML5 Canvas puro**, **TypeScript** e **Vite**, sem engines pesadas.

## Mecânicas e Regras

- **Ringue top-down** centralizado com cordas nas 4 bordas e **placar estilo arcade** no topo (Pontos P1, Cronômetro regressivo de `2:00` e Pontos P2).
- **Orientação automática**: os lutadores sempre se encaram horizontalmente — ao ultrapassar o adversário no eixo X, ambos viram automaticamente.
- **Movimentação livre em 8 direções** dentro dos limites das cordas, com colisão corpo-a-corpo (os lutadores não se atravessam).
- **Sistema de socos e pontuação**:
  - Um único botão de soco escolhe automaticamente o braço mais alinhado ao nariz do oponente (e alterna entre esquerdo/direito quando alinhados).
  - **Soco longo** (distância maior): **1 ponto**.
  - **Soco curto de potência** (curta distância): **2 pontos**.
  - A pontuação só ocorre ao atingir a **hitbox estreita do nariz** do oponente. Acertar braços, luvas ou ombros apenas bloqueia/empurra sem pontuar.
- **Stun e Knockback**: golpes no nariz aplicam breve stun (`~0.25s`) e recuo para trás; encurralar o adversário nas cordas impede o recuo.
- **Condição de vitória**: o primeiro a atingir **100 pontos** vence imediatamente por **KO**, ou vence quem tiver mais pontos ao fim dos `2:00`.

## Modos de Jogo e Menu Inicial

Ao abrir o jogo, o **Menu Inicial** oferece navegação por teclado ou controle (Gamepad API):

- **1P vs CPU**: enfrente a IA clássica de ringue (`src/ai.ts`), com seletor de dificuldade **Amador** ou **Profissional** (ajustando velocidade de reação, precisão de alinhamento, esquiva e frequência de socos).
- **2P Local**: dois jogadores no mesmo teclado ou com dois controles.
- **Multiplayer LAN**: jogue em rede local via WebSocket (`/ws`). O Host exibe seu IP/porta na tela (ex.: `http://192.168.1.15:8080`), roda a simulação física autoritativa a **60 Hz** e sincroniza a seleção de lutadores e a partida com o Cliente (outro PC, celular ou executável na mesma rede).
- **Modo Campeonato (Local e LAN)**: torneio eliminatório de **4 a 8 participantes** (humanos, CPU ou jogadores conectados via `/ws/tournament`), com edição de nomes, escolha de lutadores com retrato `headSelect` (e luva alternativa automática em caso de lutador repetido) e geração automática de chaves com **BYEs equilibrados** para 5, 6 ou 7 inscritos (Quartas de Final → Semifinal → Grande Final).

## Controles

| Ação | Player 1 (P1) | Player 2 (P2) |
| --- | --- | --- |
| Mover (8 direções) | `W` `A` `S` `D` (ou setas no modo 1P) | `↑` `↓` `←` `→` |
| Socar / Confirmar | `Espaço` ou `F` (ou `Enter` no modo 1P) | `Enter` ou `L` |
| Pausar / Retomar | `P` | `P` |
| Reiniciar luta | `R` | `R` |
| Voltar (Seleção / Menu) | `Esc` | `Esc` |
| Ligar / Mutar som | `M` | `M` |

## Personagens Customizáveis

O elenco de lutadores é configurado em `public/assets/fighters.json` (servido em `./assets/fighters.json` e copiado automaticamente para `web/dist/assets/fighters.json` no build), com foco em **cabeças grandes e expressivas + braços articulados customizáveis** (sem tronco visível):

- Cada lutador define `id`, `name`, `tagline`, caminhos opcionais de sprites em `public/heads/` e `public/arms/` (`headNormal`, `headHit`, `headSelect`, `headHud`, `armSprite`) e `visualStyle` (`skinColor`, `hairColor`, `headPlaceholder`: `"mustache"` | `"headband"` | `"wild_beard"` | `"classic"`, `armType`: `"sleeve"` | `"muscular"` | `"hairy"` | `"classic"`, `armColor`, `gloveColor`, `wristbandColor`, `armScale`).
- **Carregamento não-bloqueante com fallback inteligente (`src/assets.ts`)**: cada slot mantém estado `{ loaded, img }`. Se `headHud` ou `headSelect` não existir, reutiliza `headNormal` antes de recorrer ao vetor; se `headHit` não existir, reutiliza `headNormal` com efeito visual de tontura antes de recorrer ao vetor; se `armSprite` for omitido ou inexistente, usa o desenho vetorial procedural.
- Antes de iniciar a luta, a **Tela de Seleção de Lutadores** exibe o retrato grande (`headSelect`), os ícones (`headHud`) e a prévia animada dos braços e socos de cada lutador.

## Estrutura do Projeto

```text
crab-boxing/
├── main.go               # Servidor Go embutido (go:embed web/dist/*), IP LAN e WebSocket (/ws)
├── window.go             # Janela desktop dedicada isolada (--app= com perfil temporário, 100% pure Go)
├── go.mod                # Módulo Go (gorilla/websocket)
├── index.html            # Página hospedeira com Canvas e barra de controles
├── package.json          # Dependências e scripts npm
├── tsconfig.json         # Configuração estrita do TypeScript
├── vite.config.ts        # Configuração Vite (bundle estático em web/dist/ + proxy dev)
├── Makefile              # Atalhos de desenvolvimento, build web e build Go
├── scripts/
│   ├── build-web.sh          # Build do front-end em web/dist/ (Linux/macOS)
│   ├── build-web.ps1         # Build do front-end em web/dist/ (Windows)
│   ├── build-go.sh           # Compilação do executável Go embutido (Linux/macOS)
│   ├── build-go.ps1          # Compilação do executável Go embutido (Windows)
│   ├── build-all.sh          # Build unificado web + Go (Linux/macOS)
│   ├── build-all.ps1         # Build unificado web + Go (Windows)
│   ├── install-linux.sh      # Instala executável, ícone e atalho .desktop no Linux
│   ├── uninstall-linux.sh    # Remove instalação do usuário no Linux
│   ├── install-windows.ps1   # Instala executável, ícone .ico e atalhos no Windows
│   └── uninstall-windows.ps1 # Remove instalação do usuário no Windows
├── public/
│   ├── icon.png              # Ícone da aplicação (512x512)
│   ├── icon-192.png          # Ícone PWA/App (192x192)
│   ├── favicon.ico           # Ícone multi-resolução para navegador e Windows
│   ├── manifest.webmanifest  # Manifesto da aplicação desktop/web
│   ├── assets/
│   │   └── fighters.json     # Configuração de lutadores (sprites opcionais + visualStyle + special)
│   ├── heads/            # Sprites PNG das cabeças (*_topdown.png, *_hit.png, *_select.png, *_hud.png)
│   └── arms/             # Sprites PNG opcionais de braços/luvas (ex.: tete_arm.png)
├── src/
│   ├── main.ts           # Loop principal, menu inicial, lobby LAN, seleção, controles/gamepad e UI
│   ├── assets.ts         # Gerenciador não-bloqueante de sprites com fallback inteligente por slot
│   ├── audio.ts          # Áudio sintetizado arcade via Web Audio API puro (gongo, impactos, bloqueio e KO)
│   ├── ai.ts             # IA clássica da CPU (alinhamento Y, dança de ringue, escape das cordas e dificuldades)
│   ├── net.ts            # Cliente WebSocket LAN (1v1 e Campeonato) e descoberta do servidor (/api/info)
│   ├── tournament.ts     # Modelo do Modo Campeonato, inscrição de 4–8 vagas e gerador de chaves com BYEs
│   ├── physics.ts        # Regras físicas, colisões, socos, nariz, stun, knockback, partículas e placar
│   └── renderer.ts       # Renderização em 3 camadas, menu inicial, lobby LAN, caricaturas, partículas e flash
└── web/
    └── dist/             # Saída do build estático (gerada pelo build)
```

## Como Executar em Desenvolvimento

Pré-requisito: **Node.js 20+** e **npm**.

```bash
npm install
npm run dev
```

Acesse a URL exibida pelo Vite (padrão: `http://localhost:5173`).

## Scripts de Build

O build completo verifica os tipos TypeScript (`tsc --noEmit`), gera o bundle estático em `web/dist/` e compila o binário único em Go com tudo embutido via `//go:embed web/dist/*`.

### Linux / macOS

```bash
# Apenas o front-end (web/dist/)
./scripts/build-web.sh

# Apenas o binário Go (requer web/dist/ já gerado)
./scripts/build-go.sh

# Build completo (front-end + executável Go)
./scripts/build-all.sh

# Ou via Makefile
make build-all
```

### Windows (PowerShell)

```powershell
# Apenas o front-end (web/dist/)
.\scripts\build-web.ps1

# Apenas o binário Go
.\scripts\build-go.ps1

# Build completo (front-end + crab-boxing.exe)
.\scripts\build-all.ps1
```

## Compilação Multiplataforma com `go build`

O projeto é **100% Pure Go (sem CGO)** e abre em janela desktop dedicada isolada (sem barra de endereços ou abas). Após gerar o front-end (`npm run build`), compile para qualquer sistema operacional:

```bash
# Linux (amd64)
GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o crab-boxing-linux .

# Windows (.exe sem janela de console)
GOOS=windows GOARCH=amd64 go build -ldflags="-s -w -H windowsgui" -o crab-boxing.exe .

# macOS (Apple Silicon / Intel)
GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w" -o crab-boxing-macos-arm64 .
GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w" -o crab-boxing-macos-amd64 .
```

Flags úteis ao executar o binário: `-port 8080` (alterar porta), `-server` (rodar apenas o servidor LAN sem janela) e `-debug` (habilitar DevTools).

## Empacotamento de Releases (Linux `.tar.gz` e Windows `.zip`)

Para gerar pacotes prontos para distribuição em `dist-release/` (com executável, ícones e scripts de instalação incluídos):

```bash
# Gera ambos: crab-boxing-linux-amd64.tar.gz e crab-boxing-windows-amd64.zip
make package

# Ou individualmente:
make package-linux
make package-windows
```

No Windows (PowerShell):

```powershell
.\scripts\package-releases.ps1 -Target all
```

## Instalação no Sistema (Ícone + Atalho no Menu)

Não requer `sudo` nem privilégios de Administrador:

### Linux

```bash
# Instala em ~/.local/bin/crab-boxing + ícone + atalho no menu de aplicativos
./scripts/install-linux.sh
# ou: make install-linux

# Para desinstalar:
./scripts/uninstall-linux.sh
```

### Windows (PowerShell)

```powershell
# Instala em %LOCALAPPDATA%\CrabBoxing + atalhos com ícone no Menu Iniciar e Área de Trabalho
.\scripts\install-windows.ps1

# Para desinstalar:
.\scripts\uninstall-windows.ps1
```
