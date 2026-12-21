<p align="center">
  <img src="crab-boxing.jpeg" alt="Crab Boxing" width="760" />
</p>

# Crab Boxing

Reimplementação moderna e leve do clássico **Boxing (Atari 2600, 1980)** com visão **top-down**, construída em **HTML5 Canvas puro**, **TypeScript** e **Vite**, empacotada em um **executável único 100% Pure Go** (sem CGO e sem dependências externas) com multiplayer em rede local (LAN) e Modo Campeonato.

## Mecânicas e Regras

- **Ringue top-down** centralizado com cordas nas 4 bordas, **placar estilo arcade** no topo (ícones `headHud` com flash de impacto, pontos P1/P2, barras de especial e cronômetro regressivo de `2:00`).
- **Orientação automática**: os lutadores sempre se encaram horizontalmente — ao ultrapassar o adversário no eixo X, ambos viram automaticamente.
- **Movimentação livre em 8 direções** dentro dos limites das cordas, com colisão corpo-a-corpo calibrada para o formato "cabeça grande + braços customizados" (sem tronco visível).
- **Sistema de socos e pontuação**:
  - Um único botão de soco escolhe automaticamente o braço mais alinhado ao nariz do oponente (e alterna entre esquerdo/direito quando alinhados).
  - **Soco longo** (distância maior): **1 ponto**.
  - **Soco curto de potência** (curta distância): **2 pontos**.
  - A pontuação só ocorre ao atingir a **hitbox estreita do nariz** do oponente. Acertar braços ou luvas apenas bloqueia/empurra sem pontuar.
- **Golpes Especiais (Special Punch)**:
  - Cada lutador possui uma **barra de especial (`0` a `100%`)** que carrega ao acertar socos (`+12%` em 1 pt, `+20%` em 2 pts) e ao receber golpes (`+10%`, incentivando viradas).
  - Ao atingir `100%`, a barra pulsa e as luvas ganham aura luminosa. Acionar o especial dispara um **hit-stop dramático (`0.45s`)** com banner de anúncio na tela, efeito visual/sonoro exclusivo do personagem, knockback forte e pontuação extra (`8` a `10` pontos).
  - **Trava global de exclusividade**: impede que dois golpes especiais aconteçam simultaneamente.
- **Stun e Knockback**: golpes no nariz aplicam breve stun (`~0.25s`, ou `~0.42s` em especiais) com troca automática para o sprite `headHit` e recuo para trás; encurralar o adversário nas cordas impede o recuo.
- **Condição de vitória**: o primeiro a atingir **100 pontos** vence imediatamente por **KO**, ou vence quem tiver mais pontos ao fim dos `2:00`.
- **Áudio Sintetizado & Game Juice**: efeitos 100% gerados via **Web Audio API** (gongos metálicos, KO, impactos diferenciados, bloqueios, sons exclusivos de cada especial e fanfarra de campeão), além de *screen shake*, partículas e indicadores flutuantes (`+1`, `+2`, `+9!`).
- **Interface Responsiva, Carrossel Escalável e Tela Cheia**: o Canvas escala automaticamente (`ResizeObserver`) mantendo a proporção ideal tanto em celulares/notebooks quanto em monitores grandes/4K, com botão dedicado de **Tela Cheia**. A **Tela de Seleção de Personagens** (e o Lobby do Modo Campeonato) utiliza um **carrossel horizontal rolável** com clipping, lerp suave, indicadores de página/setas (`◀`/`▶`), atalhos `Q`/`E` e `L1`/`R1`, roda do mouse e arraste/swipe touch com inércia (suportando dezenas de lutadores).

## Modos de Jogo e Menu Inicial

Ao abrir o jogo, o **Menu Inicial** oferece navegação por teclado ou controle (**Gamepad API**):

- **1P vs CPU**: enfrente a IA clássica de ringue (`src/ai.ts`), com seletor de dificuldade **Iniciante**, **Amador** ou **Profissional** (alinhamento Y, "dança" de ringue, escape das cordas e uso automático do Golpe Especial).
- **2P Local**: dois jogadores no mesmo teclado ou com dois controles USB/Bluetooth.
- **Multiplayer LAN**: jogue em rede local via WebSocket (`/ws`). O Host exibe seu IP/porta na tela (ex.: `http://192.168.1.15:8080`), roda a simulação física autoritativa a **60 Hz** e sincroniza seleção de lutadores, socos, especiais e efeitos com o Cliente (outro PC, celular ou executável na mesma rede).
- **Modo Campeonato (Local e LAN)**:
  - Torneio eliminatório para **4 a 8 participantes** (humanos, CPU ou jogadores entrando pela rede local via `/ws/tournament`).
  - Geração automática da árvore de chaves (**Quartas de Final → Semifinal → Grande Final**) com distribuição equilibrada de **BYEs** para 5, 6 ou 7 inscritos.
  - Tela de **Chaves** interativa, tela de anúncio **"VS"** antes de cada combate, modo **espectador em tempo real** no LAN para os demais inscritos, ambientação especial de **Grande Final** (banner + troféu no placar) e **Cerimônia de Pódio** com Campeão, Vice-Campeão, chuva de confetes e fanfarra.

## Elenco de Personagens

O elenco é configurado em [`public/assets/fighters.json`](public/assets/fighters.json) (com fallback espelhado em `src/physics.ts`), usando sprites opcionais em `public/heads/` e `public/arms/` e **carregamento não-bloqueante com fallback vetorial inteligente** (`src/assets.ts`):

| Lutador | Tagline | Estilo Visual (`armType` / porte) | Golpe Especial | Efeito Exclusivo (`effectType`) | Dano |
| --- | --- | --- | --- | --- | :---: |
| **Bigode** | `Clássico` | Manga cinza, luva vermelha (`1.0x`) | **Soco da Vigarice** | Finta + mola gigante giratória com notas e estrelas (`trickster`) | 8 pts |
| **Teté** | `Marombado` | Braço musculoso, bandagem branca, luva amarela (`1.25x`) | **Soco Anabolizado** | Braços gigantes, aura vermelha, onda de choque e super knockback (`roar_heavy`) | 10 pts |
| **Momó** | `Peludo` | Braço peludo, luva azul (`1.1x`) | **Soco Bola de Fogo** | Luva em chamas com projétil/rastro flamejante e faíscas (`fireball`) | 9 pts |
| **Nando** | `Chefe` | Manga escura, luva roxa (`1.05x`) | **Soco Sagrado** | Feixe celestial, auréola dourada e raio de energia sagrada (`holy_beam`) | 9 pts |
| **Murim** | `Monstro` | Braço musculoso extra largo, luva laranja (`1.38x`) | **Soco da Fuga pra Casa** | Avanço veloz verde-neon seguido de fuga automática com poeira (`dash_retreat`) | 9 pts |
| **Papai** | `Gambiarra` | Manga verde-petróleo, luva ciano (`0.86x`) | **Soco da Gambiarra** | Finta engenhosa + mola giratória (`trickster`) | 9 pts |
| **Juju** | `Riqueza` | Manga branca, punho dourado, luva rosa (`0.85x`) | **Soco da Riqueza** | Aura dourada e chuva de moedas douradas giratórias (`coin_shower`) | 9 pts |
| **Denilson** | `Peso Pesado / Baterista` | Braço musculoso, munhequeira preta, luva azul-royal (`1.22x`) | **Soco das Baquetas** | Virada dupla de bateria com notas musicais e baquetas giratórias (`drumstick_melody`) | 10 pts |
| **Atari** *(Secreto — Backdoor `π`)* | `O Clássico de 1980` | Braços e luvas 100% preto monocromático (`classic_monochrome`, `1.0x`) + entrada DeLorean | **Glitch** / **Ping Pong** | Glitch: 1.5s intangível + falha de cartucho (`atari_glitch`) · Ping Pong (Trás+Esp.): combo alternado 3–5x com magnetismo Y (`atari_ping_pong`) | 8 / 12 pts |
| **Sparring** | `Genérico` | Braço clássico, luva azul-clara (`1.0x`, 100% vetorial) | **Super Soco Arcade** | Explosão clássica arcade (`classic_burst`) | 8 pts |

> **Como adicionar ou editar personagens:** basta editar `public/assets/fighters.json` e colocar os sprites opcionais em `public/heads/<id>_topdown.png`, `<id>_hit.png`, `<id>_select.png` e `<id>_hud.png`. Caso alguma imagem não exista, o jogo reutiliza `headNormal` ou desenha automaticamente o placeholder vetorial (`"mustache"`, `"headband"`, `"wild_beard"` ou `"classic"`).

## Controles

Suporte nativo a **teclado** e **Gamepad API** (analógico/D-pad para mover, botões principais para socar/confirmar e `Y` / `Triângulo` / `R1` para Especial):

| Ação | Player 1 (P1) | Player 2 (P2) |
| --- | --- | --- |
| Mover (8 direções) | `W` `A` `S` `D` (ou setas no modo 1P) | `↑` `↓` `←` `→` |
| Socar / Confirmar | `Espaço` ou `F` (ou `Enter` no modo 1P) | `Enter` ou `L` |
| Golpe Especial (barra 100%) | `E`, `Shift Esq.` ou segurar soco (`0.35s`) | `K`, `Shift Dir.` ou segurar soco (`0.35s`) |
| Pausar / Retomar | `P` | `P` |
| Reiniciar luta | `R` | `R` |
| Voltar (Seleção / Chaves / Menu) | `Esc` | `Esc` |
| Ligar / Mutar som | `M` | `M` |
| Tela Cheia | Botão `Tela Cheia` na barra superior | Botão `Tela Cheia` na barra superior |

## Estrutura do Projeto

```text
crab-boxing/
├── crab-boxing.jpeg          # Arte de cabeçalho do projeto
├── main.go                   # Servidor Go embutido (go:embed web/dist/*), IP LAN e WebSockets (/ws, /ws/tournament)
├── window.go                 # Janela desktop dedicada isolada (--app= com perfil temporário, 100% pure Go)
├── go.mod                    # Módulo Go (gorilla/websocket)
├── index.html                # Página hospedeira responsiva com Canvas, botão Tela Cheia e barra de controles
├── package.json              # Dependências e scripts npm
├── tsconfig.json             # Configuração estrita do TypeScript
├── vite.config.ts            # Configuração Vite (bundle estático em web/dist/ + proxy dev)
├── Makefile                  # Atalhos de dev, typecheck, build, empacotamento e instalação
├── scripts/
│   ├── build-web.sh          # Build do front-end em web/dist/ (Linux/macOS)
│   ├── build-web.ps1         # Build do front-end em web/dist/ (Windows)
│   ├── build-go.sh           # Compilação do executável Go embutido (Linux/macOS)
│   ├── build-go.ps1          # Compilação do executável Go embutido (Windows)
│   ├── build-all.sh          # Build unificado web + Go (Linux/macOS)
│   ├── build-all.ps1         # Build unificado web + Go (Windows)
│   ├── package-releases.sh   # Empacota releases Linux (.tar.gz) e Windows (.zip) em dist-release/
│   ├── package-releases.ps1  # Empacota releases no Windows (PowerShell)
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
│   │   └── fighters.json     # Configuração do elenco (sprites, visualStyle e golpes especiais)
│   ├── heads/                # Sprites PNG das cabeças (*_topdown.png, *_hit.png, *_select.png, *_hud.png)
│   └── arms/                 # Sprites PNG opcionais de braços/luvas (ex.: tete_arm.png)
├── src/
│   ├── main.ts               # Loop principal, menu, seleção, torneio, LAN, controles/gamepad e tela cheia
│   ├── assets.ts             # Gerenciador não-bloqueante de sprites com fallback inteligente por slot
│   ├── audio.ts              # Áudio sintetizado arcade via Web Audio API (gongos, impactos, especiais e fanfarra)
│   ├── ai.ts                 # IA clássica da CPU (alinhamento Y, dança de ringue, escape das cordas e especiais)
│   ├── net.ts                # Cliente WebSocket LAN (1v1 e Campeonato) e descoberta do servidor (/api/info)
│   ├── tournament.ts         # Modelo do Modo Campeonato, inscrição de 4–8 vagas e gerador de chaves com BYEs
│   ├── physics.ts            # Física, colisões, socos, nariz, stun, knockback, golpes especiais e partículas
│   └── renderer.ts           # Renderização (cabeças + braços, especiais, HUD, seleção, chaves, VS e pódio)
├── web/
│   └── dist/                 # Saída do build estático (gerada pelo build e embutida no binário Go)
└── dist-release/             # Pacotes prontos para distribuição (.tar.gz e .zip, ignorado pelo Git)
```

## Como Executar em Desenvolvimento

Pré-requisito: **Node.js 20+** e **npm** (e **Go 1.22+** para compilar o executável desktop/LAN).

```bash
npm install
npm run dev
```

Acesse a URL exibida pelo Vite (padrão: `http://localhost:5173`).

## Scripts de Build e `Makefile`

O build completo verifica os tipos TypeScript (`tsc --noEmit`), gera o bundle estático em `web/dist/` e compila o binário único em Go com tudo embutido via `//go:embed web/dist/*`.

### Linux / macOS

```bash
# Apenas o front-end (web/dist/)
./scripts/build-web.sh        # ou: make build-web

# Apenas o binário Go (requer web/dist/ já gerado)
./scripts/build-go.sh         # ou: make build-go

# Build completo (front-end + executável Go)
./scripts/build-all.sh        # ou: make build-all

# Compilar e executar imediatamente
make run

# Limpar artefatos gerados (web/dist, dist-release e binários)
make clean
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

O projeto é **100% Pure Go (`CGO_ENABLED=0`)** e abre em janela desktop dedicada isolada (sem barra de endereços ou abas). Após gerar o front-end (`npm run build`), você pode fazer cross-compile direto do Linux para Windows, Linux ou macOS:

```bash
# Linux (amd64)
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o crab-boxing-linux .

# Windows (.exe sem janela de console)
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -ldflags="-s -w -H windowsgui" -o crab-boxing.exe .

# macOS (Apple Silicon / Intel)
CGO_ENABLED=0 GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w" -o crab-boxing-macos-arm64 .
CGO_ENABLED=0 GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w" -o crab-boxing-macos-amd64 .
```

Flags úteis ao executar o binário: `-port 8080` (alterar porta), `-server` (rodar apenas o servidor LAN sem abrir janela) e `-debug` (habilitar DevTools).

## Empacotamento de Releases (Linux `.tar.gz`, Windows `.zip` e macOS Apple Silicon `.tar.gz`)

Os pacotes prontos para download (gerados localmente em `dist-release/` ou publicados automaticamente via GitHub Releases) incluem:

- **Linux (64-bit):** `crab-boxing-linux-amd64.tar.gz` (inclui `install.sh` / `uninstall.sh` e ícones).
- **Windows (Instalador 64-bit — Recomendado):** `crab-boxing-windows-amd64-setup.exe` (instalador NSIS guiado com ícone, Menu Iniciar, Área de Trabalho e desinstalador).
- **Windows (Portátil 64-bit):** `crab-boxing-windows-amd64.zip` (inclui `Instalar.bat` / `uninstall.ps1` e ícone).
- **macOS (Apple Silicon — M1/M2/M3/M4):** `crab-boxing-macos-arm64.tar.gz` (inclui script de liberação do Gatekeeper e instruções rápidas).
- **Android:** `.apk` pronto para instalação.
- **Integridade:** `SHA256SUMS.txt` (gerado automaticamente na release).

Para gerar os pacotes localmente em `dist-release/`:

```bash
# Gera todos: Linux (.tar.gz), Windows (.zip) e macOS Apple Silicon (.tar.gz)
make package

# Ou individualmente:
make package-linux
make package-windows
make package-windows-installer # requer NSIS (makensis): sudo apt install nsis
make package-macos

# Ou apenas compilar o binário macOS Apple Silicon (darwin/arm64):
make build-macos-arm64
```

No Windows (PowerShell):

```powershell
.\scripts\package-releases.ps1 -Target all
# ou -Target linux | -Target windows | -Target macos
```

### macOS Apple Silicon (Gatekeeper)

Como o binário `crab-boxing-macos-arm64` é distribuído sem assinatura paga da Apple Developer, o pacote `crab-boxing-macos-arm64.tar.gz` inclui `jogar-macos.sh`, `install-macos.command`, `uninstall-macos.sh` e `LEIA-ME-MACOS.txt`. Na primeira execução, basta abrir o Terminal na pasta extraída e rodar:

```bash
bash jogar-macos.sh
# ou manualmente:
xattr -d com.apple.quarantine ./crab-boxing-macos-arm64 && chmod +x ./crab-boxing-macos-arm64 && ./crab-boxing-macos-arm64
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
# ou: make uninstall-linux
```

### Windows (PowerShell)

```powershell
# Instala em %LOCALAPPDATA%\CrabBoxing + atalhos com ícone no Menu Iniciar e Área de Trabalho
.\scripts\install-windows.ps1

# Para desinstalar:
.\scripts\uninstall-windows.ps1
```

## Build Android (`.apk` com Capacitor)

O projeto está configurado com **Ionic Capacitor** (`capacitor.config.ts` e pasta `android/`), travado em modo paisagem (`sensorLandscape`), tela cheia imersiva e com `usesCleartextTraffic="true"` + `androidScheme: "http"` para permitir partidas LAN (`ws://192.168.x.x:8080/ws`) no Wi-Fi local.

Pré-requisitos: **Java 17+ (JDK)** e **Android SDK / Android Studio**.

```bash
# 1. Compila o front-end (web/dist/) e sincroniza o projeto Android
make android-sync             # ou: npm run android:sync

# 2A. Gerar APK Debug (pronto para instalar)
make android-apk-debug        # saída: android/app/build/outputs/apk/debug/app-debug.apk

# 2B. Gerar APK Release assinado (usa android/keystore.properties local, fora do Git)
make android-apk-release      # saída: android/app/build/outputs/apk/release/app-release.apk

# 2C. Gerar ambos (Debug + Release)
make android-apk

# 3. Compilar e instalar direto no celular via USB (adb install -r)
make android-install          # instala versão Debug (ou make android-install-only)
make android-install-release  # instala versão Release assinada

# 4. Atualizar manualmente o documento 00 - LEIA-ME E NOVIDADES - Crab Boxing.docx
make update-docs

# 5. Abrir no Android Studio
npm run android:open
```

## Publicação Automática de Release (GitHub Actions)

Para publicar uma nova versão (Linux, Windows, Android APK, manual `.docx` e `SHA256SUMS.txt`) sem risco de criar a tag antes do commit ou conflitar com o workflow de CI, use o script parametrizado `scripts/release.sh`:

```bash
# Publica uma nova tag (valida build/testes locais, faz push e acompanha apenas o workflow de Release)
./scripts/release.sh v0.1.2

# Se houver alterações pendentes, commita automaticamente antes de criar a tag:
./scripts/release.sh v0.1.2 -m "feat: novidades da versão 0.1.2"

# Via Makefile:
make release TAG=v0.1.2
make release TAG=v0.1.2 MSG="feat: novidades da versão 0.1.2"

# Simular sem alterar Git (dry-run) ou consultar todas as opções:
./scripts/release.sh v0.1.2 --dry-run
./scripts/release.sh --help
```
