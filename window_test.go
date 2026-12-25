package main

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestTailBuffer(t *testing.T) {
	b := &tailBuffer{max: 10}
	_, _ = b.Write([]byte("12345"))
	if got := b.String(); got != "12345" {
		t.Fatalf("expected 12345, got %q", got)
	}
	_, _ = b.Write([]byte("67890abc"))
	if got := b.String(); got != "4567890abc" {
		t.Fatalf("expected 4567890abc, got %q", got)
	}
	_, _ = b.Write([]byte("0123456789XYZ"))
	if got := b.String(); got != "3456789XYZ" {
		t.Fatalf("expected 3456789XYZ, got %q", got)
	}
}

func TestLaunchChromiumRuntimeCapturesStderrOnFailure(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell script test is unix-only")
	}
	dir := t.TempDir()
	fakeBrowser := filepath.Join(dir, "fake-chromium")
	script := "#!/bin/sh\necho 'ERROR: Missing X server or $DISPLAY' >&2\nexit 1\n"
	if err := os.WriteFile(fakeBrowser, []byte(script), 0o755); err != nil {
		t.Fatalf("failed to write fake browser: %v", err)
	}

	err := launchChromiumRuntime(context.Background(), fakeBrowser, "http://127.0.0.1:8080", false, nil)
	if err == nil {
		t.Fatal("expected error from failing fake browser, got nil")
	}
	msg := err.Error()
	if !strings.Contains(msg, fakeBrowser) {
		t.Errorf("expected error to mention binary %q, got: %s", fakeBrowser, msg)
	}
	if !strings.Contains(msg, "Missing X server or $DISPLAY") {
		t.Errorf("expected error to include captured stderr, got: %s", msg)
	}
}

func TestRunDesktopWindowWithoutDisplayOnLinux(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("linux-only test")
	}
	t.Setenv("DISPLAY", "")
	t.Setenv("WAYLAND_DISPLAY", "")

	err := runDesktopWindow(context.Background(), "http://127.0.0.1:8080", false, nil)
	if err == nil {
		t.Fatal("expected error when DISPLAY and WAYLAND_DISPLAY are empty")
	}
	if !strings.Contains(err.Error(), "DISPLAY") || !strings.Contains(err.Error(), "WAYLAND_DISPLAY") {
		t.Errorf("expected error to mention DISPLAY and WAYLAND_DISPLAY, got: %v", err)
	}
}
