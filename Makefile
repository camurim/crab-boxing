.PHONY: install dev typecheck build-web build-go build build-all run preview install-linux uninstall-linux clean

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

run: build-all
	./crab-boxing

install-linux:
	./scripts/install-linux.sh

uninstall-linux:
	./scripts/uninstall-linux.sh

preview:
	npm run preview

clean:
	rm -rf web/dist crab-boxing crab-boxing.exe crab-boxing-*
