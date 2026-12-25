export interface ChangelogRelease {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export interface ChangelogData {
  currentVersion: string;
  releases: ChangelogRelease[];
}

export const DEFAULT_CHANGELOG: ChangelogData = {
  currentVersion: 'v0.1.4',
  releases: [
    {
      version: 'v0.1.4',
      date: '2026-12',
      title: 'Modo Rogue-Lite, Nêmesis, Novo Elenco & Multiplataforma',
      highlights: [
        'Correção no launcher desktop Windows: health-check antes de abrir o navegador, desligamento gracioso e heartbeat de sessão (/__crab_ping e /__crab_bye) para manter o servidor ativo quando o Edge delega a janela para outro processo!',
        'Novo Instalador Windows 64-bit (crab-boxing-windows-amd64-setup.exe) cross-compilado no Linux com NSIS (MUI2 PT-BR, ícone oficial, atalhos no Menu Iniciar/Área de Trabalho e desinstalador) e integrado ao GitHub Actions!',
        'Suporte oficial a macOS Apple Silicon (darwin/arm64): cross-compilação Pure Go (CGO_ENABLED=0) e empacotamento crab-boxing-macos-arm64.tar.gz com script jogar-macos.sh para liberar o Gatekeeper automaticamente!',
        'Novo Modo Rogue-Lite (10 fases progressivas): ganhe pontos de desempenho com Bônus de Nêmesis (+120 pts), compre buffs temporários (Café, BlueBull, Feijoada, Água de Coco e mais) e evolua cada lutador na Loja Permanente (até 6 slots, desconto, reroll, Segunda Chance e desbloqueio do 2º Golpe Especial)!',
        'Sistema modular de Nêmesis / Rivalidades: reações animadas e sonoras no início do round (susto e suor frio do Bigode contra Cadu, desprezo do Juju, corações e disfarce do Momó contra Murim) e falas exclusivas de vitória e derrota!',
        'Novo segredo retrô na Tela de Seleção: dizem que um backdoor escondido no canto da tela (homenagem a 1995/1980) destrava um lutador clássico monocromático com Portal Temporal e dois Especiais exclusivos!',
        'Novo lutador jogável: Cadu (O Palhaço), direto de Funland no Mapa-Múndi, com o especial Soco 67 (farmando aura + golpe em zigue-zague com confete e buzina de palhaço) e rivalidade secreta contra o Bigode!',
        'Novo lutador jogável: All-Z (O Fotógrafo), de A Pequena Aldeia no Mapa-Múndi, com o especial Soco Fotográfico (enquadramento de câmera [REC], flash ofuscante e clique de obturador)!',
        'Novo lutador jogável: Gabiru (O Esquecido), de A Pequena Aldeia no Mapa-Múndi, com o especial Soco Ritalina (balõezinhos "?" seguidos de investida veloz em hiperfoco)!',
        'Novo lutador jogável: Xiney (O Carcará Sanguinolento), direto da nova localidade Vish! no Mapa-Múndi, com o especial Soco do Grau (empinada, respingos carmesim e acelerada de moto)!',
        'Nova Tela de Seleção com Carrossel Rolável escalável (suporte a 20+ lutadores): scroll suave, arraste/swipe no touch e mouse, roda do mouse, setas ◀/▶, atalhos Q/E e L1/R1, além de faixa compacta no Lobby do Campeonato!',
        'Segredo Arcade na Tela de Seleção: há rumores de que o clássico Konami Code libera um desafiante marinho secreto com dois Golpes Especiais exclusivos!',
        'Novo lutador: Denilson (Peso Pesado / Baterista de Holly Land) com o especial Soco das Baquetas + Modo História fixado em 6 lutas regulares sorteadas por campanha!',
        'QR Code & Deep Link (crabboxing://join) no Multiplayer LAN: gere o QR na sala Host e escaneie pelo app Android ou câmera nativa para entrar sem digitar IP!',
        'Suporte Mobile/Android & APK nativo (Capacitor): modo paisagem (sensorLandscape) em tela cheia, controles virtuais multi-touch e conexão LAN Wi-Fi!',
        'Counter Hit: interrompa o Golpe Especial do rival para aplicar stun estendido (1.2s), +1 pt bônus e +15% na barra!',
        'Tela Pós-Luta estilo Street Fighter II com retratos Vitória/Derrota, frases exclusivas e placar de golpes.',
        'Limpeza completa dos Especiais (cancelSpecial): zero vazamento visual após interrupção ou fim de round.',
        'Modo História (World Warrior) e novos lutadores com golpes especiais únicos (como o Soco da Riqueza do Juju).',
      ],
    }
  ],
};

function isValidRelease(raw: unknown): raw is ChangelogRelease {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.version === 'string' &&
    typeof obj.date === 'string' &&
    typeof obj.title === 'string' &&
    Array.isArray(obj.highlights) &&
    obj.highlights.every((item) => typeof item === 'string')
  );
}

export async function loadChangelog(): Promise<ChangelogData> {
  try {
    const res = await fetch('./assets/changelog.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (data && typeof data === 'object') {
      const obj = data as Record<string, unknown>;
      if (
        typeof obj.currentVersion === 'string' &&
        Array.isArray(obj.releases) &&
        obj.releases.length > 0 &&
        obj.releases.every(isValidRelease)
      ) {
        return {
          currentVersion: obj.currentVersion,
          releases: obj.releases,
        };
      }
    }
  } catch {
    // Fallback silencioso para o changelog embutido no bundle
  }
  return DEFAULT_CHANGELOG;
}
