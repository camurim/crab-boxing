package main

import (
	"embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"runtime"
	"strconv"
	"sync"

	"github.com/gorilla/websocket"
)

//go:embed web/dist/*
var embeddedDist embed.FS

var wsUpgrader = websocket.Upgrader{
	ReadBufferSize:  4096,
	WriteBufferSize: 16384,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type peer struct {
	conn *websocket.Conn
	mu   sync.Mutex
}

func (p *peer) writeText(payload []byte) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.conn.WriteMessage(websocket.TextMessage, payload)
}

func (p *peer) writeJSON(v any) error {
	data, err := json.Marshal(v)
	if err != nil {
		return err
	}
	return p.writeText(data)
}

type lanRoom struct {
	mu     sync.Mutex
	host   *peer
	client *peer
}

func (r *lanRoom) registerHost(p *peer) (*peer, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	oldHost := r.host
	r.host = p
	return oldHost, r.client != nil
}

func (r *lanRoom) registerClient(p *peer) (hasHost bool, alreadyFull bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.host == nil {
		return false, false
	}
	if r.client != nil {
		return true, true
	}
	r.client = p
	return true, false
}

func (r *lanRoom) getHost() *peer {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.host
}

func (r *lanRoom) getClient() *peer {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.client
}

func (r *lanRoom) remove(role string, p *peer) *peer {
	r.mu.Lock()
	defer r.mu.Unlock()
	if role == "host" && r.host == p {
		r.host = nil
		other := r.client
		r.client = nil
		return other
	}
	if role == "client" && r.client == p {
		r.client = nil
		return r.host
	}
	return nil
}

type tournamentHub struct {
	mu      sync.Mutex
	host    *peer
	clients map[string]*peer
	nextID  int
}

func newTournamentHub() *tournamentHub {
	return &tournamentHub{
		clients: make(map[string]*peer),
	}
}

func (h *tournamentHub) registerHost(p *peer) *peer {
	h.mu.Lock()
	defer h.mu.Unlock()
	old := h.host
	h.host = p
	return old
}

func (h *tournamentHub) addClient(p *peer) (peerID string, host *peer, ok bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.host == nil {
		return "", nil, false
	}
	h.nextID++
	peerID = fmt.Sprintf("peer-%d", h.nextID)
	h.clients[peerID] = p
	return peerID, h.host, true
}

func (h *tournamentHub) removeHost(p *peer) []*peer {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.host != p {
		return nil
	}
	h.host = nil
	list := make([]*peer, 0, len(h.clients))
	for id, c := range h.clients {
		list = append(list, c)
		delete(h.clients, id)
	}
	return list
}

func (h *tournamentHub) removeClient(peerID string, p *peer) *peer {
	h.mu.Lock()
	defer h.mu.Unlock()
	if cur, ok := h.clients[peerID]; ok && cur == p {
		delete(h.clients, peerID)
		return h.host
	}
	return nil
}

func (h *tournamentHub) getHost() *peer {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.host
}

func (h *tournamentHub) getClient(peerID string) *peer {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.clients[peerID]
}

func (h *tournamentHub) listClients() []*peer {
	h.mu.Lock()
	defer h.mu.Unlock()
	list := make([]*peer, 0, len(h.clients))
	for _, c := range h.clients {
		list = append(list, c)
	}
	return list
}

func detectLocalIP() string {
	// Descobre a interface de saída padrão sem transmitir pacotes reais
	if conn, err := net.Dial("udp", "8.8.8.8:80"); err == nil {
		defer conn.Close()
		if addr, ok := conn.LocalAddr().(*net.UDPAddr); ok && addr.IP != nil {
			if ip4 := addr.IP.To4(); ip4 != nil && !ip4.IsLoopback() {
				return ip4.String()
			}
		}
	}

	// Fallback: percorre interfaces de rede ativas
	ifaces, err := net.Interfaces()
	if err == nil {
		for _, iface := range ifaces {
			if iface.Flags&net.FlagUp == 0 || iface.Flags&net.FlagLoopback != 0 {
				continue
			}
			addrs, err := iface.Addrs()
			if err != nil {
				continue
			}
			for _, a := range addrs {
				var ip net.IP
				switch v := a.(type) {
				case *net.IPNet:
					ip = v.IP
				case *net.IPAddr:
					ip = v.IP
				}
				if ip4 := ip.To4(); ip4 != nil && !ip4.IsLoopback() {
					return ip4.String()
				}
			}
		}
	}

	return "127.0.0.1"
}

type serverInfo struct {
	IP    string `json:"ip"`
	Port  int    `json:"port"`
	URL   string `json:"url"`
	WsURL string `json:"wsUrl"`
}

func listenWithFallback(startPort, maxAttempts int) (net.Listener, int, error) {
	if startPort < 0 || startPort > 65535 {
		return nil, 0, fmt.Errorf("porta inválida: %d (use 0 ou 1-65535)", startPort)
	}
	if startPort == 0 {
		ln, err := net.Listen("tcp", ":0")
		if err != nil {
			return nil, 0, err
		}
		return ln, ln.Addr().(*net.TCPAddr).Port, nil
	}
	if maxAttempts < 1 {
		maxAttempts = 1
	}

	var lastErr error
	for i := 0; i < maxAttempts; i++ {
		candidate := startPort + i
		if candidate > 65535 {
			break
		}
		ln, err := net.Listen("tcp", fmt.Sprintf(":%d", candidate))
		if err == nil {
			return ln, candidate, nil
		}
		lastErr = err
	}

	// Último fallback: deixa o SO escolher qualquer porta livre
	if ln, err := net.Listen("tcp", ":0"); err == nil {
		return ln, ln.Addr().(*net.TCPAddr).Port, nil
	}

	return nil, 0, fmt.Errorf("nenhuma porta disponível a partir de %d (%d tentativas): %w", startPort, maxAttempts, lastErr)
}

func main() {
	// Janelas nativas (GTK/Cocoa/Win32) exigem execução na thread principal do SO
	runtime.LockOSThread()

	defaultPort := 8080
	if envPort := os.Getenv("PORT"); envPort != "" {
		if parsed, err := strconv.Atoi(envPort); err == nil && parsed > 0 {
			defaultPort = parsed
		}
	}

	portFlag := flag.Int("port", defaultPort, "Porta HTTP/WebSocket inicial do servidor Crab Boxing (incrementa automaticamente se ocupada)")
	serverOnlyFlag := flag.Bool("server", false, "Executar apenas como servidor LAN sem abrir janela nativa")
	debugFlag := flag.Bool("debug", false, "Habilitar DevTools na janela nativa")
	flag.Parse()

	distFS, err := fs.Sub(embeddedDist, "web/dist")
	if err != nil {
		log.Fatalf("Erro ao carregar assets embutidos web/dist: %v", err)
	}

	requestedPort := *portFlag
	ln, port, err := listenWithFallback(requestedPort, 100)
	if err != nil {
		log.Fatalf("Erro ao abrir porta %d: %v", requestedPort, err)
	}
	if requestedPort != 0 && port != requestedPort {
		log.Printf("Porta %d indisponível; usando porta alternativa %d.", requestedPort, port)
	}

	localIP := detectLocalIP()
	localURL := fmt.Sprintf("http://localhost:%d", port)
	lanURL := fmt.Sprintf("http://%s:%d", localIP, port)
	wsURL := fmt.Sprintf("ws://%s:%d/ws", localIP, port)

	room := &lanRoom{}
	tHub := newTournamentHub()
	mux := http.NewServeMux()

	// Endpoint com informações de rede para exibir na tela do Host
	mux.HandleFunc("/api/info", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(serverInfo{
			IP:    localIP,
			Port:  port,
			URL:   lanURL,
			WsURL: wsURL,
		})
	})

	// Endpoint WebSocket para salas LAN em tempo real
	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		role := r.URL.Query().Get("role")
		if role != "host" && role != "client" {
			http.Error(w, "role inválido (use host ou client)", http.StatusBadRequest)
			return
		}

		conn, err := wsUpgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("[ws] erro no upgrade (%s): %v", role, err)
			return
		}

		p := &peer{conn: conn}
		defer conn.Close()

		if role == "host" {
			oldHost, hasClient := room.registerHost(p)
			if oldHost != nil {
				_ = oldHost.writeJSON(map[string]any{
					"type":    "error",
					"message": "Nova sala criada em outra aba.",
				})
				_ = oldHost.conn.Close()
			}

			_ = p.writeJSON(map[string]any{
				"type":    "room_created",
				"hostUrl": lanURL,
			})

			if hasClient {
				if client := room.getClient(); client != nil {
					_ = p.writeJSON(map[string]any{"type": "peer_joined"})
					_ = client.writeJSON(map[string]any{"type": "peer_joined"})
				}
			}
		} else {
			hasHost, alreadyFull := room.registerClient(p)
			if !hasHost {
				_ = p.writeJSON(map[string]any{
					"type":    "error",
					"message": "Nenhuma sala LAN aberta neste servidor. Crie a sala no Host primeiro.",
				})
				return
			}
			if alreadyFull {
				_ = p.writeJSON(map[string]any{
					"type":    "error",
					"message": "A sala LAN já está cheia (2 jogadores conectados).",
				})
				return
			}

			if host := room.getHost(); host != nil {
				_ = host.writeJSON(map[string]any{"type": "peer_joined"})
				_ = p.writeJSON(map[string]any{"type": "peer_joined"})
			}
		}

		// Loop de repasse de mensagens entre Host e Cliente
		for {
			msgType, payload, err := conn.ReadMessage()
			if err != nil {
				break
			}
			if msgType != websocket.TextMessage {
				continue
			}

			var target *peer
			if role == "host" {
				target = room.getClient()
			} else {
				target = room.getHost()
			}

			if target != nil {
				if err := target.writeText(payload); err != nil {
					log.Printf("[ws] erro ao encaminhar mensagem (%s): %v", role, err)
				}
			}
		}

		// Notifica o outro jogador ao desconectar
		if other := room.remove(role, p); other != nil {
			_ = other.writeJSON(map[string]any{"type": "peer_left"})
		}
	})

	// Endpoint WebSocket multi-cliente para Modo Campeonato LAN
	mux.HandleFunc("/ws/tournament", func(w http.ResponseWriter, r *http.Request) {
		role := r.URL.Query().Get("role")
		if role != "host" && role != "client" {
			http.Error(w, "role inválido (use host ou client)", http.StatusBadRequest)
			return
		}

		conn, err := wsUpgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("[ws/tournament] erro no upgrade (%s): %v", role, err)
			return
		}

		p := &peer{conn: conn}
		defer conn.Close()

		if role == "host" {
			oldHost := tHub.registerHost(p)
			if oldHost != nil {
				_ = oldHost.writeJSON(map[string]any{
					"type":    "tournament_error",
					"message": "Novo campeonato LAN criado em outra aba.",
				})
				_ = oldHost.conn.Close()
			}

			_ = p.writeJSON(map[string]any{
				"type":    "tournament_created",
				"hostUrl": lanURL,
			})

			for {
				msgType, payload, err := conn.ReadMessage()
				if err != nil {
					break
				}
				if msgType != websocket.TextMessage {
					continue
				}

				// Verifica se a mensagem do Host é direcionada a um cliente específico ou broadcast
				var envelope struct {
					TargetPeerID string `json:"targetPeerId"`
				}
				_ = json.Unmarshal(payload, &envelope)

				if envelope.TargetPeerID != "" {
					if target := tHub.getClient(envelope.TargetPeerID); target != nil {
						_ = target.writeText(payload)
					}
				} else {
					for _, c := range tHub.listClients() {
						_ = c.writeText(payload)
					}
				}
			}

			for _, c := range tHub.removeHost(p) {
				_ = c.writeJSON(map[string]any{"type": "tournament_closed"})
				_ = c.conn.Close()
			}
			return
		}

		// Cliente do Campeonato LAN
		peerID, host, ok := tHub.addClient(p)
		if !ok || host == nil {
			_ = p.writeJSON(map[string]any{
				"type":    "tournament_error",
				"message": "Nenhum campeonato LAN aberto neste servidor. Crie o campeonato no Host primeiro.",
			})
			return
		}

		_ = p.writeJSON(map[string]any{
			"type":    "tournament_welcome",
			"peerId":  peerID,
			"hostUrl": lanURL,
		})
		_ = host.writeJSON(map[string]any{
			"type":   "tournament_peer_joined",
			"peerId": peerID,
		})

		for {
			msgType, payload, err := conn.ReadMessage()
			if err != nil {
				break
			}
			if msgType != websocket.TextMessage {
				continue
			}

			// Injeta o peerId verificado no envelope antes de encaminhar ao Host
			var msgMap map[string]any
			if err := json.Unmarshal(payload, &msgMap); err != nil {
				continue
			}
			msgMap["peerId"] = peerID
			if h := tHub.getHost(); h != nil {
				_ = h.writeJSON(msgMap)
			}
		}

		if h := tHub.removeClient(peerID, p); h != nil {
			_ = h.writeJSON(map[string]any{
				"type":   "tournament_peer_left",
				"peerId": peerID,
			})
		}
	})

	// Arquivos estáticos embutidos do front-end (web/dist/)
	fileServer := http.FileServer(http.FS(distFS))
	mux.Handle("/", fileServer)

	srv := &http.Server{Handler: mux}

	fmt.Println("==========================================")
	fmt.Println("  CRAB BOXING — Aplicativo Desktop & LAN")
	fmt.Println("==========================================")
	fmt.Printf("  Local: %s\n", localURL)
	fmt.Printf("  LAN:   %s\n", lanURL)
	fmt.Println("==========================================")

	if *serverOnlyFlag {
		fmt.Println("Modo servidor dedicado ativo (-server). Pressione Ctrl+C para encerrar.")
		if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("Erro ao iniciar servidor HTTP: %v", err)
		}
		return
	}

	go func() {
		if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Printf("Erro no servidor HTTP: %v", err)
		}
	}()

	if err := runDesktopWindow(localURL, *debugFlag); err != nil {
		log.Printf("Aviso: %v", err)
		fmt.Printf("Servidor continua ativo. Acesse manualmente: %s\n", localURL)
		select {}
	}

	_ = srv.Close()
}
