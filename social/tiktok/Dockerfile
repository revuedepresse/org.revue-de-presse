# The publisher's runtime: a browser to record with, a transcoder to make
# the recording playable, and the package manager that installs the rest.
#
# Built on Playwright's own image rather than a plain Node one, because the
# browser is the hard part: Chromium needs some seventy shared libraries,
# and the version it is driven by has to match the version of the library
# driving it. Playwright publishes an image per release with both already
# in place, so pinning the tag to the version in package.json makes that
# pairing a fact of the build rather than a thing to remember.
FROM mcr.microsoft.com/playwright:v1.66.1-noble

# Playwright bundles an ffmpeg of its own, for recording. It is not on the
# PATH and it is not the one this worker calls: the transcode runs
# `ffmpeg` as a command, turning the capture into something TikTok will
# accept. That is this package, and the capture is useless without it.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# The package manager is the one package.json names, rather than whichever
# happened to be in the image. Installed with npm, which the base ships:
# corepack is not bundled with Node any more.
RUN npm install --global pnpm@11.20.0

WORKDIR /var/www/publisher

# The release is mounted, not copied. A deploy that baked the code into an
# image would have to rebuild it to change a line, and the release layout
# this worker deploys into already decides which revision is live: the
# image carries the runtime, the mount carries the revision.
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    npm_config_update_notifier=false

# Nothing to run by default. The deploy's build step and the cron's run
# both name their own command, and a container that started a publish on
# `docker run` with no arguments would post a video the first time anybody
# tried the image out.
ENTRYPOINT []
CMD ["node", "--version"]
