/**
 * The checks that answer the same on any machine, run in one image so that
 * they do.
 *
 * A suite that measures time is not here and should not be: a container
 * shares the host's kernel and cores, so a figure read under a processor
 * slowdown is a property of the machine as much as of the code. Those live
 * under the e2e perf projects, pinned to one runner class.
 */
import { dag, Container, Directory, Secret, object, func, argument } from '@dagger.io/dagger';

// Node and pnpm are pinned where the workspaces pin them: .nvmrc and the
// "packageManager" field. A bump there has to be made here too, and
// `versions` reports what the image actually holds rather than what it was
// meant to.
const NODE_IMAGE = 'node:26-bookworm-slim';
const PNPM_VERSION = '11.20.0';

// The publisher renders video and its renderer tests drive ffmpeg rather than
// a double of it, as the build's own runner installs it. One image carries it
// for every workspace: a second image to save one package would be a second
// thing to cache, pull and keep current.
// make, because a test of the Makefile's own behaviour runs `make` and reads
// its exit status; the slim image carries no make, and a spawn that cannot
// find its binary reports no stderr at all rather than a failure to match.
const PACKAGES = ['ffmpeg', 'make'];

// The browser suite reads a built app through the browser Playwright ships,
// so it runs in Playwright's own image at the release the lockfile resolves.
// A mismatch between the two is a browser the test runner refuses to drive.
const PLAYWRIGHT_IMAGE = 'mcr.microsoft.com/playwright:v1.66.1-noble';

// What never belongs in the image: the host's installed trees, which would
// otherwise satisfy a frozen install with binaries built for another
// platform, and the build outputs, which the image makes itself. Leaving
// them out also keeps the context small, so a run starts rather than
// uploads.
const NOT_THE_SOURCE = [
  '**/node_modules',
  '**/.nuxt',
  '**/.output',
  '**/dist',
  '**/test-results',
  '**/playwright-report',
  '**/.git',
  '**/android',
  '**/app',
  '**/.turbo',
  '**/coverage',
  // Local sessions keep their checkouts under .claude/worktrees, and none of
  // it belongs to the tree a push carries: they are other working copies,
  // with their own installed trees and build outputs. Uploading them made the
  // context tens of megabytes, and their churn changed the digest whenever a
  // session touched its own worktree, so a cached answer missed for a reason
  // nothing pushed had changed.
  '**/.claude',
  'tmp',
];

// What the browser suite answers without: nothing it builds, serves or reads
// is in here, so a push that changes only this is answered from the last run.
// The site's build takes one module from the publisher. Another one it came
// to need would fail that build by name.
const NOT_FOR_THE_BROWSER = [
  '**/node_modules',
  '**/.nuxt',
  '**/.output',
  '**/dist',
  '**/test-results',
  '**/playwright-report',
  '**/.git',
  '**/android',
  '**/app',
  '**/.turbo',
  '**/coverage',
  '.claude',
  '.dagger',
  '.github',
  'scripts',
  'tmp',
  'var',
  'README.md',
  'ACCESSIBILITY-GRID.md',
  'LICENSE',
  'Makefile',
  'skills-lock.json',
  'social/**',
];

// How many of the browser suite's tests each part takes, in the order the
// runner lists them. Uneven so that the parts last as long as each other; the
// shares only set the balance, and every test is in one part whatever they say.
const BROWSER_SHARES = [332, 197, 237, 122];

// A workspace, the test script it answers to — nuxt and addresses run vitest
// once, the other two already do — and the siblings whose dependencies it
// needs installed. nuxt types the design system's own sources through an
// alias: without that workspace's dependencies the Vue components type
// against nothing and every handler is an implicit any.
const WORKSPACES = [
  { path: 'design-system', test: 'test', siblings: [] as string[] },
  { path: 'packages/addresses', test: 'test:run', siblings: [] as string[] },
  { path: 'social', test: 'test', siblings: [] as string[] },
  { path: 'nuxt', test: 'test:run', siblings: ['design-system'] },
];

@object()
export class Ci {
  /**
   * The image every check runs in: node at the pinned release, pnpm at the
   * pinned release, what the renderer needs, and nothing else.
   *
   * Pass a published address to pull that instead of assembling it. The two
   * are the same recipe — `publishBase` writes one from this — so what a run
   * actually used is readable through `versions`.
   */
  @func()
  base(published = ''): Container {
    const assembled =
      published === ''
        ? dag
            .container()
            .from(NODE_IMAGE)
            // Node 26's image no longer ships corepack, so pnpm is installed
            // at the pinned release rather than activated.
            .withExec(['npm', 'install', '--global', '--no-fund', `pnpm@${PNPM_VERSION}`])
            .withExec(['apt-get', 'update'])
            .withExec(['apt-get', 'install', '--yes', '--no-install-recommends', ...PACKAGES])
            .withExec(['rm', '-rf', '/var/lib/apt/lists'])
        : dag.container().from(published);

    return (
      assembled
        // One store across every workspace and every run. It is content
        // addressed, so sharing it is a cache and never a way for one
        // workspace's tree to reach another's.
        .withEnvVariable('PNPM_STORE_DIR', '/pnpm-store')
        .withMountedCache('/pnpm-store', dag.cacheVolume('rdp-pnpm-store'), { owner: 'node' })
    );
  }

  /**
   * Publish the base so a runner pulls it rather than assembling it: the
   * address is a registry path, the secret a token that may write there.
   *
   * What it spares a cold runner is the package manager's own install and the
   * package fetch — the same work on every run, depending on nothing in the
   * repository.
   */
  @func()
  async publishBase(address: string, username: string, token: Secret): Promise<string> {
    return this.base()
      .withRegistryAuth(address.split('/')[0], username, token)
      .publish(address);
  }

  /**
   * One workspace's tree, mounted and installed.
   *
   * The whole repository, not the one directory: a workspace reads its
   * siblings and the repository's own files — the design system's tests read
   * the accessibility grid beside this module. Enumerating those was wrong
   * twice, and the context is filtered anyway.
   */
  private at(
    source: Directory,
    path: string,
    siblings: readonly string[],
    published: string,
  ): Container {
    const installed = this.base(published)
      // As somebody rather than as root. A check that a script refuses a file
      // it cannot read does not pass as root, which ignores the permission
      // bits the test sets, and the build's own runner is not root either.
      .withDirectory('/src', source, { owner: 'node' })
      .withEnvVariable('HOME', '/home/node')
      .withUser('node')
      .withWorkdir(`/src/${path}`)
      .withExec(['pnpm', 'config', 'set', 'store-dir', '/pnpm-store'])
      .withExec(['pnpm', 'install', '--frozen-lockfile']);

    return siblings.reduce(
      (so, sibling) =>
        so
          .withWorkdir(`/src/${sibling}`)
          .withExec(['pnpm', 'install', '--frozen-lockfile'])
          .withWorkdir(`/src/${path}`),
      installed,
    );
  }

  /** Typecheck and test one workspace, by its path as the repository spells it. */
  @func()
  async workspace(
    @argument({ ignore: NOT_THE_SOURCE }) source: Directory,
    name: string,
    published = '',
  ): Promise<string> {
    const which = WORKSPACES.find((one) => one.path === name);
    if (which === undefined) {
      throw new Error(
        `no workspace named "${name}"; this module knows ${WORKSPACES.map((one) => one.path).join(
          ', ',
        )}`,
      );
    }

    let container = this.at(source, which.path, which.siblings, published);
    // nuxt's typecheck reads what `nuxt prepare` writes, and a tree that has
    // never been prepared types against nothing.
    if (which.path === 'nuxt') {
      container = container.withExec(['pnpm', 'exec', 'nuxt', 'prepare']);
    }
    // The studio photographs its cards in the browser its own lockfile names.
    if (which.path === 'social') {
      const playwright = '/src/social/tiktok/node_modules/.bin/playwright';
      container = container
        .withUser('root')
        .withExec([playwright, 'install-deps', 'chromium'])
        .withUser('node')
        .withExec([playwright, 'install', '--only-shell', 'chromium']);
    }

    return container.withExec(['pnpm', 'typecheck']).withExec(['pnpm', which.test]).stdout();
  }

  /** Build the app, and check what the build wrote. */
  @func()
  async build(
    @argument({ ignore: NOT_THE_SOURCE }) source: Directory,
    published = '',
  ): Promise<string> {
    return this.at(source, 'nuxt', ['design-system'], published)
      .withExec(['pnpm', 'exec', 'nuxt', 'prepare'])
      .withExec(['pnpm', 'build'])
      .withExec(['pnpm', 'verify:build'])
      .stdout();
  }

  /**
   * The four workspaces. They run at once, because nothing one of them does is
   * visible to another, and each is reported with its own output rather than
   * interleaved. The build is the browser suite's: it makes the app it reads,
   * and checks what was written.
   */
  @func()
  async all(
    @argument({ ignore: NOT_THE_SOURCE }) source: Directory,
    published = '',
  ): Promise<string> {
    const settled = await Promise.allSettled(
      WORKSPACES.map((one) => this.workspace(source, one.path, published)),
    );

    const report: string[] = [];
    const failed: string[] = [];
    settled.forEach((reply, at) => {
      const name = WORKSPACES[at].path;
      if (reply.status === 'rejected') {
        failed.push(name);
        report.push(`\n✘ ${name}\n${String(reply.reason)}\n`);
        return;
      }
      report.push(`\n✓ ${name}\n`);
    });

    if (failed.length > 0) {
      throw new Error(`${report.join('')}\nfailed: ${failed.join(', ')}`);
    }

    return report.join('');
  }

  /**
   * The browser suite, against an app built in the same container.
   *
   * It is headless either way; what running it here settles is which browser
   * and which operating system answered. The timing-sensitive measurements
   * are not in this suite — they are under the perf projects, pinned to one
   * runner class — because a container shares the host's cores and cannot
   * make a figure read the same on two machines.
   *
   * The whole suite, or with a part (from 1) only that share of it.
   */
  @func()
  async browserSuite(
    @argument({ ignore: NOT_FOR_THE_BROWSER }) source: Directory,
    part = 0,
  ): Promise<string> {
    if (!Number.isInteger(part) || part < 0 || part > BROWSER_SHARES.length) {
      throw new Error(`no part ${part}: the browser suite has ${BROWSER_SHARES.length}`);
    }

    const shares = `PWTEST_SHARD_WEIGHTS=${BROWSER_SHARES.join(':')} `;
    const first =
      part === 0
        ? 'pnpm test:functional --retries=1'
        : `${shares}pnpm test:functional --shard=${part}/${BROWSER_SHARES.length} --retries=1`;

    return (
      dag
        .container()
        .from(PLAYWRIGHT_IMAGE)
        .withExec(['npm', 'install', '--global', '--no-fund', `pnpm@${PNPM_VERSION}`])
        .withEnvVariable('PNPM_STORE_DIR', '/pnpm-store')
        // Playwright's image ships pwuser rather than node, and the browsers
        // it holds are installed for that account.
        .withMountedCache('/pnpm-store', dag.cacheVolume('rdp-pnpm-store'), { owner: 'pwuser' })
        .withDirectory('/src', source, { owner: 'pwuser' })
        .withEnvVariable('HOME', '/home/pwuser')
        // What the suite's own fixtures answer as, rather than a live API:
        // the build bakes the address in, so it is set before the build and
        // not only around the run.
        .withEnvVariable('NUXT_API_BASE_URL', 'http://localhost:4000')
        .withEnvVariable('NUXT_API_CLIENT_SECRET', 'mock-client-secret')
        .withUser('pwuser')
        // The app the suite reads, built beside it: a suite pointed at a
        // stale build answers about code nobody is pushing.
        .withWorkdir('/src/design-system')
        .withExec(['pnpm', 'install', '--frozen-lockfile'])
        .withWorkdir('/src/nuxt')
        .withExec(['pnpm', 'install', '--frozen-lockfile'])
        .withWorkdir('/src/e2e')
        .withExec(['pnpm', 'install', '--frozen-lockfile'])
        // Ahead of the build: a type error in the specs is cheaper to
        // surface than after a full Nuxt build.
        .withExec(['pnpm', 'typecheck'])
        .withWorkdir('/src/nuxt')
        .withExec(['pnpm', 'build'])
        // `nuxt build` exits 0 even when it resolved no pages at all, so a
        // green build is not evidence that the app exists.
        .withExec(['pnpm', 'verify:build'])
        .withWorkdir('/src/e2e')
        // One retry, as the build allows; then, if the suite still fails, a
        // second pass over only what failed. The suite takes minutes and the
        // failures are usually a handful, so confirming a flake should cost
        // those tests rather than all of them. One exec, because a failing
        // exec ends the chain and there would be nothing left to ask again.
        .withExec([
          'sh',
          '-c',
          `${first} || `
            + 'pnpm test:functional --last-failed --retries=1',
        ])
        .stdout()
    );
  }

  /** The files the browser suite is given, and so the ones that make it run again. */
  @func()
  async browserSource(
    @argument({ ignore: NOT_FOR_THE_BROWSER }) source: Directory,
  ): Promise<string> {
    return (await source.glob('**/*')).filter((one) => !one.endsWith('/')).join('\n');
  }

  /** What the image holds, so a run can say rather than assume. */
  @func()
  async versions(published = ''): Promise<string> {
    return this.base(published)
      .withExec(['sh', '-c', 'node --version && pnpm --version && ffmpeg -version | head -1'])
      .stdout();
  }
}
