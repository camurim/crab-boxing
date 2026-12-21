.PHONY: install dev typecheck build-web build-go build-macos-arm64 build build-all package package-linux package-windows package-windows-installer package-macos release run preview install-linux uninstall-linux android-sync android-apk-debug android-apk-release android-apk android-install android-install-only android-install-release android-clean update-docs clean

install:
	npm install

dev:
	npm run dev

typecheck:
	npm run typecheck

build-web:
	./scripts/build-web.sh

build-go:
	./scripts/build-go.sh

build-macos-arm64: build-web
	@mkdir -p dist-release
	CGO_ENABLED=0 GOOS=darwin GOARCH=arm64 $(shell command -v go || echo /usr/local/go/bin/go) build -ldflags="-s -w" -o dist-release/crab-boxing-macos-arm64 .
	@chmod 755 dist-release/crab-boxing-macos-arm64
	@echo "[build-macos-arm64] Binário gerado: dist-release/crab-boxing-macos-arm64"

build: build-all

build-all:
	./scripts/build-all.sh

package:
	./scripts/package-releases.sh all

package-linux:
	./scripts/package-releases.sh linux

package-windows:
	./scripts/package-releases.sh windows

package-windows-installer:
	./scripts/package-windows-installer.sh

package-macos:
	./scripts/package-releases.sh macos

release:
	@if [ -z "$(TAG)" ]; then \
		echo "Uso: make release TAG=v0.1.2 [MSG=\"mensagem de commit\"]"; \
		exit 1; \
	fi
	./scripts/release.sh "$(TAG)" $(if $(MSG),-m "$(MSG)",)

run: build-all
	./crab-boxing

install-linux:
	./scripts/install-linux.sh

uninstall-linux:
	./scripts/uninstall-linux.sh

preview:
	npm run preview

android-sync:
	npm run android:sync

android-apk-debug: android-sync
	cd android && ./gradlew assembleDebug
	@echo "[android-apk-debug] APK gerado em: android/app/build/outputs/apk/debug/app-debug.apk"

android-apk-release: android-sync
	cd android && ./gradlew assembleRelease
	@echo "[android-apk-release] APK assinado gerado em: android/app/build/outputs/apk/release/app-release.apk"

android-apk: android-sync
	cd android && ./gradlew assembleDebug assembleRelease
	@echo "[android-apk] APKs gerados em android/app/build/outputs/apk/{debug,release}/"

android-install: android-apk-debug
	adb install -r android/app/build/outputs/apk/debug/app-debug.apk

android-install-only:
	adb install -r android/app/build/outputs/apk/debug/app-debug.apk

android-install-release: android-apk-release
	adb install -r android/app/build/outputs/apk/release/app-release.apk

android-clean:
	cd android && ./gradlew clean

update-docs:
	python3 scripts/update-manual-docx.py

clean:
	rm -rf web/dist dist-release crab-boxing crab-boxing.exe crab-boxing-*
