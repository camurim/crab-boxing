package main

import (
	"fmt"
	"net"
	"testing"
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
