.PHONY: install dev typecheck build-web build-go build build-all package package-linux package-windows run preview install-linux uninstall-linux clean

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

build: build-all

build-all:
	./scripts/build-all.sh

package:
	./scripts/package-releases.sh all

package-linux:
	./scripts/package-releases.sh linux

package-windows:
	./scripts/package-releases.sh windows

run: build-all
	./crab-boxing

install-linux:
	./scripts/install-linux.sh

uninstall-linux:
	./scripts/uninstall-linux.sh

preview:
	npm run preview

clean:
	rm -rf web/dist dist-release crab-boxing crab-boxing.exe crab-boxing-*
