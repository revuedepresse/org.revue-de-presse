SHELL:=/bin/bash
.ONESHELL:
include ../common.mk

.PHONY: install env bootstrap post post-dry mail-captions mail-captions-print test typecheck help

install: check-node ## Install Node dependencies (and seed .env.local from .env.local.dist if missing)
	@# Installs the whole social workspace: pnpm resolves it from any package.
	@pnpm install
	@$(MAKE) --no-print-directory env

env: ## Seed .env.local from the template if missing, and tighten its mode
	@if [ ! -f .env.local ]; then cp .env.local.dist .env.local; echo "✓ created .env.local from template — fill in the missing values"; fi
	@# .env.local carries the TikTok Login Kit credentials. `cp` inherits the umask (0644 on the production host), so tighten
	@# unconditionally rather than only on creation — that also repairs deploys
	@# seeded before this line existed.
	@chmod 600 .env.local

bootstrap: ## Interactive: print TikTok Login Kit auth URL, complete OAuth, persist refresh_token
	@pnpm bootstrap

bootstrap-studio: ## Interactive, with the Direct Post scope /studio/tiktok needs
	@pnpm bootstrap:studio

bootstrap-begin: ## Print the authorize URL on stdout, remember the verifier, do not prompt
	@pnpm -s bootstrap:begin

unexport CALLBACK_URL
ifdef CALLBACK_URL
bootstrap-complete: export TIKTOK_CALLBACK_URL = $(value CALLBACK_URL)
endif
bootstrap-complete: ## Finish the exchange from CALLBACK_URL, do not prompt
	@test -n "$$TIKTOK_CALLBACK_URL" || (echo "CALLBACK_URL=... is required" >&2; exit 64)
	@pnpm -s bootstrap:complete


post: ## Cron entry: render scroll capture + publish to TikTok
	@pnpm post

post-dry: ## Same as `post` but skips the TikTok publish call
	@pnpm post:dry

post-all: ## Cron entry: one video per publisher list, in sequence
	@PUBLISHER_LIST=fr $(MAKE) --no-print-directory post
	@PUBLISHER_LIST=coop-medias $(MAKE) --no-print-directory post

post-all-dry: ## Same as `post-all` but publishes nothing
	@PUBLISHER_LIST=fr $(MAKE) --no-print-directory post-dry
	@PUBLISHER_LIST=coop-medias $(MAKE) --no-print-directory post-dry

mail-captions: ## Mail the day's captions, encrypted (DATE=YYYY-MM-DD to pick a day)
	@bin/mail-captions.sh $(DATE)

mail-captions-print: ## Same as `mail-captions` but prints the message and sends nothing
	@bin/mail-captions.sh --print $(DATE)

test: ## Run unit tests
	@pnpm test:run

typecheck: ## Run tsc --noEmit
	@pnpm typecheck

help: ## Show this help
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'
