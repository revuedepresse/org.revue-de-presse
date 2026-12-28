SHELL:=/bin/bash
.ONESHELL:
include ../common.mk

.PHONY: install env keygen bootstrap post post-cron post-dry test typecheck help

install: check-node ## Install Node dependencies (and seed .env.local from .env.local.dist if missing)
	@# Installs the whole social workspace: pnpm resolves it from any package.
	@pnpm install
	@$(MAKE) --no-print-directory env

env: ## Seed .env.local from the template if missing, and tighten its mode
	@if [ ! -f .env.local ]; then cp .env.local.dist .env.local; echo "✓ created .env.local from template — fill in the missing values"; fi
	@# .env.local carries API_CLIENT_SECRET and the OAuth client signing key.
	@# `cp` inherits the umask (0644 on the production host), so tighten
	@# unconditionally rather than only on creation — that also repairs deploys
	@# seeded before this line existed.
	@chmod 600 .env.local

keygen: ## Generate the ES256 client key (public half -> nuxt/public/bluesky-jwks.json, private half printed once)
	@pnpm keygen $(if $(strip $(KID)),--kid $(KID)) $(if $(strip $(REPLACE)),--replace)

bootstrap: ## Interactive: open atproto auth URL, complete the OAuth flow, write .bluesky-session.json
	@pnpm bootstrap

post: ## Post yesterday's top 3 as a Bluesky thread (raw exit codes; see post-cron for cron)
	@pnpm post

post-cron: ## Cron entry: like `post`, but the two benign gate exits report success
	@# The gates are ordinary outcomes, not faults: 1 = already posted today,
	@# 5 = the top 3 is unchanged since the last post. Cron mails on any
	@# non-zero exit, so surfacing them as failures trains everyone to ignore
	@# the mail — and then a real 2/3/4 goes unread too.
	@# One logical line on purpose: `rc=$$?` has to observe the exit status of
	@# `pnpm post` in the same shell, which a second recipe line would not.
	@# `pnpm post` answering 1 is only a gate when the CLI ran: pnpm itself
	@# exits 1 when it cannot start a script at all. Ask it to start one
	@# first, so that failure is reported instead of read as a gate.
	@pnpm exec true || { echo "✗ bluesky toolchain unusable — run 'make bluesky-install'" >&2; exit 4; }
	@pnpm post; rc=$$?; \
	 case $$rc in \
	   0) ;; \
	   1) echo "· already posted today — nothing to do" ;; \
	   5) echo "· top 3 unchanged since the last post — nothing to do" ;; \
	   *) echo "✗ bluesky post failed (exit $$rc)" >&2; exit $$rc ;; \
	 esac

post-dry: ## Same as `post` but renders the thread and logs it; no PDS calls
	@pnpm post:dry

test: ## Run unit tests
	@pnpm test:run

typecheck: ## Run tsc --noEmit
	@pnpm typecheck

help: ## Show this help
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'
