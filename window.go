package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

func findAppRuntime() string {
	switch runtime.GOOS {
	case "windows":
		candidates := []string{
			filepath.Join(os.Getenv("ProgramFiles(x86)"), "Microsoft", "Edge", "Application", "msedge.exe"),
			filepath.Join(os.Getenv("ProgramFiles"), "Microsoft", "Edge", "Application", "msedge.exe"),
			filepath.Join(os.Getenv("ProgramFiles"), "Google", "Chrome", "Application", "chrome.exe"),
			filepath.Join(os.Getenv("ProgramFiles(x86)"), "Google", "Chrome", "Application", "chrome.exe"),
			filepath.Join(os.Getenv("LocalAppData"), "Google", "Chrome", "Application", "chrome.exe"),
			filepath.Join(os.Getenv("ProgramFiles"), "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
			filepath.Join(os.Getenv("LocalAppData"), "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
		}
		for _, path := range candidates {
			if path != "" {
				if _, err := os.Stat(path); err == nil {
					return path
				}
			}
		}
		for _, bin := range []string{"msedge", "chrome", "brave"} {
			if p, err := exec.LookPath(bin); err == nil {
				return p
			}
		}

	case "darwin":
		candidates := []string{
			"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
			"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
			"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
			"/Applications/Chromium.app/Contents/MacOS/Chromium",
		}
		for _, path := range candidates {
			if _, err := os.Stat(path); err == nil {
				return path
			}
		}

	default:
		for _, bin := range []string{
			"google-chrome",
			"google-chrome-stable",
			"chromium",
			"chromium-browser",
			"brave-browser",
			"microsoft-edge",
		} {
			if p, err := exec.LookPath(bin); err == nil {
				return p
			}
		}
	}
	return ""
}

func runDesktopWindow(url string, debug bool) error {
	runtimeBin := findAppRuntime()
	if runtimeBin != "" {
		profileDir, err := os.MkdirTemp("", "crab-boxing-window-*")
		if err != nil {
			return fmt.Errorf("erro ao criar perfil temporário da janela: %w", err)
		}
		defer os.RemoveAll(profileDir)

		args := []string{
			fmt.Sprintf("--app=%s", url),
			fmt.Sprintf("--user-data-dir=%s", profileDir),
			"--window-size=1160,840",
			"--class=crab-boxing",
			"--no-first-run",
			"--no-default-browser-check",
			"--disable-extensions",
			"--disable-sync",
			"--disable-background-networking",
			"--autoplay-policy=no-user-gesture-required",
		}
		if debug {
			args = append(args, "--auto-open-devtools-for-tabs")
		}

		cmd := exec.Command(runtimeBin, args...)
		// Mantém o terminal limpo de logs internos do motor gráfico
		if debug {
			cmd.Stdout = os.Stdout
			cmd.Stderr = os.Stderr
		}

		if err := cmd.Start(); err != nil {
			return fmt.Errorf("erro ao iniciar janela do jogo: %w", err)
		}
		return cmd.Wait()
	}

	// Fallback caso não haja runtime Chromium/Edge instalado
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		return fmt.Errorf("não foi possível abrir a janela do jogo (%w)", err)
	}
	fmt.Printf("Aberto no navegador padrão (%s). Pressione Ctrl+C para encerrar.\n", url)
	select {}
}
