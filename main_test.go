package main

import (
	"context"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestListenWithFallbackUsesNextFreePort(t *testing.T) {
	// Reserva duas portas consecutivas para simular conflito
	first, err := net.Listen("tcp", ":0")
	if err != nil {
		t.Fatalf("failed to open ephemeral listener: %v", err)
	}
	defer first.Close()
	basePort := first.Addr().(*net.TCPAddr).Port

	second, err := net.Listen("tcp", fmt.Sprintf(":%d", basePort+1))
	occupiedSecond := err == nil
	if occupiedSecond {
		defer second.Close()
	}

	ln, gotPort, err := listenWithFallback(basePort, 20)
	if err != nil {
		t.Fatalf("listenWithFallback failed: %v", err)
	}
	defer ln.Close()

	if gotPort == basePort {
		t.Fatalf("expected fallback port different from occupied basePort %d", basePort)
	}
	if occupiedSecond && gotPort == basePort+1 {
		t.Fatalf("expected fallback port different from occupied port %d", basePort+1)
	}
	if gotPort <= basePort {
		t.Fatalf("expected incremented port > %d, got %d", basePort, gotPort)
	}
}

func TestListenWithFallbackZeroPort(t *testing.T) {
	ln, port, err := listenWithFallback(0, 10)
	if err != nil {
		t.Fatalf("listenWithFallback(0) failed: %v", err)
	}
	defer ln.Close()

	if port <= 0 || port > 65535 {
		t.Fatalf("expected valid ephemeral port, got %d", port)
	}
}

func TestListenWithFallbackInvalidPort(t *testing.T) {
	for _, invalid := range []int{-1, 65536, 99999} {
		ln, _, err := listenWithFallback(invalid, 5)
		if err == nil {
			ln.Close()
			t.Fatalf("expected error for invalid port %d, got nil", invalid)
		}
	}
}

func TestWaitForServerReadySuccess(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	err := waitForServerReady(
		context.Background(),
		srv.URL,
		3*time.Second,
		50*time.Millisecond,
		20*time.Millisecond,
		nil,
	)
	if err != nil {
		t.Fatalf("esperava sucesso no health-check, mas falhou: %v", err)
	}
}

func TestWaitForServerReadyTimeout(t *testing.T) {
	ln, port, err := listenWithFallback(0, 1)
	if err != nil {
		t.Fatalf("erro ao reservar porta para teste: %v", err)
	}
	_ = ln.Close()

	unusedURL := fmt.Sprintf("http://127.0.0.1:%d", port)
	err = waitForServerReady(
		context.Background(),
		unusedURL,
		350*time.Millisecond,
		50*time.Millisecond,
		0,
		nil,
	)
	if err == nil {
		t.Fatalf("esperava erro de timeout para porta fechada %s", unusedURL)
	}
}

func TestClientSessionHeartbeatAndBye(t *testing.T) {
	distFS, err := fs.Sub(embeddedDist, "web/dist")
	if err != nil {
		t.Fatalf("erro ao acessar web/dist embutido: %v", err)
	}

	session := newClientSession()
	mux := http.NewServeMux()
	attachSessionEndpoints(mux, distFS, session)

	// Health-check interno não deve marcar cliente ativo
	hcReq := httptest.NewRequest(http.MethodHead, "/", nil)
	hcReq.Header.Set("X-CrabBoxing-Healthcheck", "1")
	mux.ServeHTTP(httptest.NewRecorder(), hcReq)
	if session.connected.Load() {
		t.Fatalf("health-check interno não deveria marcar sessão como conectada")
	}

	// Ping real da janela marca cliente conectado
	pingReq := httptest.NewRequest(http.MethodGet, "/__crab_ping", nil)
	pingRec := httptest.NewRecorder()
	mux.ServeHTTP(pingRec, pingReq)
	if pingRec.Code != http.StatusNoContent {
		t.Fatalf("esperava 204 em /__crab_ping, obteve %d", pingRec.Code)
	}
	if !session.connected.Load() {
		t.Fatalf("esperava sessão conectada após /__crab_ping")
	}

	// GET em / serve o index.html sem erro
	indexReq := httptest.NewRequest(http.MethodGet, "/", nil)
	indexRec := httptest.NewRecorder()
	mux.ServeHTTP(indexRec, indexReq)
	if indexRec.Code != http.StatusOK || !strings.Contains(indexRec.Body.String(), "Crab Boxing") {
		t.Fatalf("esperava status 200 com conteúdo Crab Boxing em /, obteve %d", indexRec.Code)
	}

	// /__crab_bye deve encerrar WaitUntilClosed rapidamente
	done := make(chan struct{})
	go func() {
		session.WaitUntilClosed(context.Background(), 5*time.Second, 5*time.Second)
		close(done)
	}()

	byeReq := httptest.NewRequest(http.MethodPost, "/__crab_bye", nil)
	mux.ServeHTTP(httptest.NewRecorder(), byeReq)

	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatalf("WaitUntilClosed não encerrou após /__crab_bye")
	}
}
