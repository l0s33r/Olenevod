.PHONY: install dev verify build deploy backup
install:
	npm ci
dev:
	npm run dev
verify:
	npm run lint && npm run typecheck && npm test
build:
	npm run build
deploy:
	./scripts/deploy.sh
backup:
	./scripts/backup.sh
