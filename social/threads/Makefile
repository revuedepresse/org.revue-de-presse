.DEFAULT_GOAL := help

help: ## Show this help
	@grep -hE '^[a-z-]+:.*?## ' $(MAKEFILE_LIST) | awk -F':.*?## ' '{printf "  %-16s %s\n", $$1, $$2}'

install: ## Install dependencies
	@pnpm install

bootstrap: ## Authorize the Threads app in a browser, once
	@pnpm --silent bootstrap

bootstrap-url: ## Print the authorize URL without opening a browser
	@pnpm --silent bootstrap:url

unexport CALLBACK
bootstrap-complete: export THREADS_CALLBACK_URL = $(value CALLBACK)
bootstrap-complete: ## Finish an authorization started elsewhere: CALLBACK="<url>"
	@pnpm --silent bootstrap -- --complete

test-calls: ## Exercise all three Threads permissions App Review asks for
	@pnpm --silent test-calls -- $(if $(VIDEO_URL),--video-url "$(VIDEO_URL)") $(if $(TEXT),--text "$(TEXT)") $(if $(KEEP),--keep)

test-call: ## Publish a text post: the one API call Meta wants before App Review
	@PUBLISH_MODE=live pnpm --silent publish -- --text-only --text "$(TEXT)"

publish-dry: ## Check a video URL is reachable, create nothing
	@pnpm --silent publish:dry -- --video-url "$(VIDEO_URL)" --text "$(TEXT)"

publish: ## Publish a video. This posts publicly.
	@PUBLISH_MODE=live pnpm --silent publish -- --video-url "$(VIDEO_URL)" --text "$(TEXT)"

delete-post: ## Take down one post: make delete-post POST_ID=<id>
	@pnpm --silent delete-post -- "$(POST_ID)"

take: ## Run the App Review take, pausing for you to click: make take VIDEO_URL=<url>
	@pnpm --silent take -- --video-url "$(VIDEO_URL)" $(if $(SEED),--seed $(SEED))

demo: export DEMO_CMD = $(CMD)
demo: ## Type a command on camera the way a hand would, then run it: make demo CMD='make bootstrap'
	@pnpm --silent demo -- $(if $(SEED),--seed $(SEED))

record: ## Capture the App Review screencast (name=authorization|publish|full)
	@bin/record-clip.sh $(or $(NAME),full) $(or $(SECONDS),240)

prepare: ## Transcode a capture made elsewhere: make prepare FROM=~/Desktop/clip.mov
	@bin/record-clip.sh $(or $(NAME),full) --from "$(FROM)"

# make cut NAME=threads_delete FROM=out/review/full.mp4 AUTH=0:04-0:48 USE=2:10-2:35
cut: ## Cut one permission's clip from the master take (NAME FROM AUTH USE)
	@CROP="$(CROP)" bin/cut-clip.sh "$(NAME)" "$(FROM)" "$(AUTH)" "$(USE)"

# make exits 2 on any failure and prints the code: to act on it, run `pnpm --silent post`.
post: ## Post yesterday's thread for one list: make post PUBLISHER_LIST=fr (dry unless PUBLISH_MODE=live)
	@pnpm --silent post

post-offered: ## Post a thread behind a minted URL: make post-offered PUBLISHER_LIST=fr
	@PUBLISHER_LIST="$(PUBLISHER_LIST)" ./bin/post-offered-thread.sh

post-offered-all: ## Cron entry: every list behind a minted URL, each attempted
	@failed=''; for l in fr coop-medias us; do \
		printf '=== %s ===\n' "$$l"; \
		PUBLISHER_LIST="$$l" ./bin/post-offered-thread.sh || failed="$$failed $$l"; \
	done; \
	if [ -n "$$failed" ]; then printf 'FAILED:%s\n' "$$failed" >&2; exit 1; fi; \
	printf 'all three lists published\n'

post-offered-all-dry: ## Same as post-offered-all, publishing nothing
	@failed=''; for l in fr coop-medias us; do \
		printf '=== %s ===\n' "$$l"; \
		PUBLISH_MODE=dry PUBLISHER_LIST="$$l" ./bin/post-offered-thread.sh || failed="$$failed $$l"; \
	done; \
	if [ -n "$$failed" ]; then printf 'FAILED:%s\n' "$$failed" >&2; exit 1; fi; \
	printf 'all three lists rendered\n'

check: ## Typecheck and run the tests
	@pnpm --silent typecheck && pnpm --silent test:run

.PHONY: post-offered post-offered-all post-offered-all-dry
.PHONY: help install bootstrap bootstrap-url bootstrap-complete test-calls test-call publish-dry publish post record prepare cut delete-post demo take check
