#!/usr/bin/env -S node --env-file=.env.local --import tsx
import { BLUESKY_PUBLIC_API } from '@revue-de-presse/addresses/bluesky-hosts';
import { readFile, writeFile, chmod, rename } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Agent } from '@atproto/api';
import { NodeOAuthClient, type NodeSavedSession, type NodeSavedState } from '@atproto/oauth-client-node';
import { loadConfig, ConfigError } from '../src/config.ts';
import {
  createRevueDePresseClient,
  UpstreamError,
} from '@revue-de-presse/social-shared/revueDePresseClient';
import { renderThread, graphemeLength, linksShownIn, truncateGraphemes } from '../src/renderThread.ts';
import { createMentionResolver } from '../src/mentionResolver.ts';
import { createEmbedBuilder } from '../src/embedBuilder.ts';
import { createUpstreamLinkResolver } from '../src/upstreamLinks.ts';
import { linkRangesForReply } from '../src/replyFacets.ts';
import { previewFacets } from '../src/facetPreview.ts';
import { postThread, BlueskyApiError } from '../src/blueskyClient.ts';
import { createFileSessionStore, createFileStateStore, createEnvSessionStore, withDeletionAudit } from '../src/oauthStore.ts';
import { buildClientMetadata, isConfidential } from '../src/clientMetadata.ts';
import { loadClientKeyset } from '../src/keyset.ts';
import { createRequestLock, lockDirForSessionFile } from '../src/requestLock.ts';
import { expiryStatus, readBootstrappedAt } from '../src/sessionLifetime.ts';
import {
  previousPublicationIds,
  readStateFile,
  recordPost,
  StateFileError,
  writeRotatedStateFile,
} from '../src/stateStore.ts';
import { hasAuthoredTodayInTz } from '../src/dailyGuard.ts';
import { logger } from '@revue-de-presse/social-shared/logger';
import { printable } from '@revue-de-presse/social-shared/printable';
import {
  localeForPublisherList,
  yesterdayIn,
  zoneForPublisherList,
} from '@revue-de-presse/social-shared/publisherLocale';
import { EXIT, worstExit } from '../src/exitCodes.ts';
import { PUBLISHER_LISTS, type PublisherList } from '../src/types.ts';

// How many publications a thread carries. The run refuses to post fewer.
const ITEMS_PER_THREAD = 3;



function setEqualsStrings(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sa = new Set(a);
  return b.every((v) => sa.has(v));
}

async function readDidSummary(sessionFile: string): Promise<string | null> {
  try {
    return (await readFile(`${sessionFile}.did`, 'utf8')).trim();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

// Reading a quoted post's facets needs no session: the public AppView answers
// `resolveHandle` and `getPosts` unauthenticated. That is what lets --dry-run
// preview real facets without a bootstrap and without writing anything.

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      date: { type: 'string' },
      force: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      // One list only (fr or coop-medias), whatever BLUESKY_PUBLISH_LISTS says.
      list: { type: 'string' },
    },
    strict: true,
  });

  const cfg = loadConfig();
  let lists: PublisherList[] = cfg.publishLists;
  if (values.list !== undefined) {
    if (!PUBLISHER_LISTS.includes(values.list as PublisherList)) {
      logger.error({ list: values.list, known: PUBLISHER_LISTS }, 'unknown list');
      return EXIT.CONFIG;
    }
    lists = [values.list as PublisherList];
  }
  const envMode = cfg.blueskyOauthSessionEnv !== null;
  logger.info({ dateOverride: values.date ?? null, dryRun: values['dry-run'], force: values.force, envMode }, 'starting');

  const confidential = isConfidential(cfg);
  logger.info({ confidential }, confidential
    ? 'confidential client — atproto grants this session a 2-year ceiling'
    : 'PUBLIC client — atproto caps this session at 14 days; set BLUESKY_PRIVATE_JWK to lift it');

  const rawSessionStore = envMode
    ? createEnvSessionStore<NodeSavedSession>(cfg.blueskyOauthSessionEnv!)
    : createFileSessionStore<NodeSavedSession>(cfg.blueskySessionFile);
  // @atproto/oauth-client purges the session on any refresh error. Keep a copy
  // so a later run can say *why* the session is missing instead of reporting
  // the library's misleading "deleted by another process".
  const sessionStore = envMode
    ? rawSessionStore
    : withDeletionAudit<NodeSavedSession>(
        rawSessionStore,
        `${cfg.blueskySessionFile}.revoked`,
        (key, hadValue) => {
          if (hadValue) {
            logger.error(
              { did: key, auditFile: `${cfg.blueskySessionFile}.revoked` },
              'session PURGED by the OAuth client after a refresh failure — every later run will ' +
                'fail until `make bluesky-bootstrap` is re-run',
            );
          }
        },
      );
  const stateStore = createFileStateStore<NodeSavedState>(`${cfg.blueskySessionFile}.state`);

  let did: string | null;
  if (envMode) {
    const decoded = JSON.parse(Buffer.from(cfg.blueskyOauthSessionEnv!, 'base64').toString('utf8')) as { did: string };
    did = decoded.did;
  } else {
    did = await readDidSummary(cfg.blueskySessionFile);
    if (!did) {
      logger.error({ sessionFile: cfg.blueskySessionFile }, 'no .did summary alongside session file — run `make bluesky-bootstrap` first');
      return EXIT.CONFIG;
    }
  }

  if (!envMode) {
    const bootstrappedAt = await readBootstrappedAt(cfg.blueskySessionFile);
    if (bootstrappedAt) {
      const status = expiryStatus(bootstrappedAt, confidential);
      if (status.expired) {
        logger.error({ expiresAt: status.expiresAt.toISOString(), bootstrappedAt: bootstrappedAt.toISOString() },
          'session is past its absolute lifetime ceiling — re-run `make bluesky-bootstrap`');
      } else if (status.shouldWarn) {
        logger.warn({ expiresAt: status.expiresAt.toISOString(), daysRemaining: status.daysRemaining },
          'session approaching its absolute lifetime ceiling — schedule `make bluesky-bootstrap`');
      }
    }
  }

  let agent: Agent | null = null;
  if (!values['dry-run']) {
    // Distinguish "never bootstrapped / purged" from "refresh rejected" before
    // asking the library, which conflates both into "deleted by another process".
    const stored = await sessionStore.get(did);
    if (stored === undefined) {
      logger.error({ did, sessionFile: cfg.blueskySessionFile },
        'no stored session for this DID — it was never bootstrapped, or a previous refresh failure ' +
          'purged it. Re-run `make bluesky-bootstrap`.');
      return EXIT.CONFIG;
    }

    const client = new NodeOAuthClient({
      clientMetadata: buildClientMetadata(cfg),
      keyset: await loadClientKeyset(cfg),
      // Without this the library warns "No lock mechanism provided. Credentials
      // might get revoked." and falls back to a sleep-and-recheck heuristic.
      requestLock: createRequestLock({ dir: lockDirForSessionFile(cfg.blueskySessionFile) }),
      stateStore,
      sessionStore,
    });
    let oauthSession;
    try {
      oauthSession = await client.restore(did);
    } catch (err) {
      logger.error({ err, did, confidential }, 'OAuth restore failed — refresh rejected; re-run `make bluesky-bootstrap`');
      return EXIT.CONFIG;
    }
    agent = new Agent(oauthSession);

    if (!values.force) {
      try {
        if (await hasAuthoredTodayInTz(agent, did, cfg.tz)) {
          logger.warn({ did, tz: cfg.tz }, 'dailyGuard.skip — already authored a post today in tz');
          return EXIT.ALREADY_POSTED;
        }
      } catch (err) {
        logger.warn({ err }, 'dailyGuard.error — proceeding without calendar-day gate');
      }
    }
  } else {
    logger.info('dailyGuard.skipped-by-dryrun');
  }

  const upstream = createRevueDePresseClient({ baseUrl: cfg.apiBaseUrl, clientSecret: cfg.apiClientSecret });

  // One thread per list, each checked and recorded on its own; the daily
  // guard above ran once, before any of them.
  const publish = async (list: PublisherList): Promise<number> => {
    // Each list's day is counted on its own readers' clock, not on one zone
    // shared by the run: a single date here gives every list the same day,
    // which is only right while those zones agree.
    const targetDate = values.date ?? yesterdayIn(zoneForPublisherList(list));
      let highlights;
    try {
      highlights = await upstream.fetchTop(targetDate, { list, limit: ITEMS_PER_THREAD });
    } catch (err) {
      logger.error({ err, list }, 'upstream fetchTop failed');
      return EXIT.UPSTREAM;
    }
    if (highlights.length !== ITEMS_PER_THREAD) {
      logger.error({ targetDate, list, count: highlights.length, expected: ITEMS_PER_THREAD }, 'upstream did not return a full thread of highlights — refusing to post incomplete digest');
      return EXIT.UPSTREAM;
    }

    if (!values.force) {
      const prevIds = await previousPublicationIds(cfg.blueskyStateFile, list);
      const currentIds = highlights.map((h) => h.publicationId);
      if (prevIds && setEqualsStrings(prevIds, currentIds)) {
        logger.warn({ prevIds, currentIds, targetDate, list }, 'contentGuard.skip — top 3 unchanged since last post');
        return EXIT.DUPLICATE_CONTENT;
      }
    }

    let draft;
    try {
      draft = renderThread(highlights, targetDate, {
        footerUrl: cfg.postFooterUrls[localeForPublisherList(list)],
        hashtag: cfg.postHashtags[localeForPublisherList(list)],
        list,
        newsletterUrl: cfg.newsletterUrls[list],
      });
    } catch (err) {
      logger.error({ err, list }, 'render failed');
      return EXIT.UPSTREAM;
    }

    if (values['dry-run']) {
      const say = (text: string): void => void process.stdout.write(printable(text));
      const previewLinks = createUpstreamLinkResolver(new Agent(BLUESKY_PUBLIC_API));
      say(`=== ${list} ===\n--- LEAD (${graphemeLength(draft.lead.text)} graphemes) ---\n${draft.lead.text}\n\n`);
      for (let i = 0; i < draft.replies.length; i += 1) {
        const r = draft.replies[i];
        say(`--- REPLY ${i + 1} @${r.handle} (${graphemeLength(r.text)} g) embed=${r.embedUri} ---\n${r.text}\n`);
        // Facets as they would be if the reply carries an embed. Without one
        // the real run appends the embed URL and re-truncates, which shifts
        // these offsets; whether there is an embed is only known after a fetch
        // the dry run deliberately does not make.
        const upstream = await previewLinks.linksFor(r.embedUri);
        const links = linkRangesForReply({
          text: r.text,
          maxByte: Buffer.byteLength(r.text, 'utf8'),
          ownLinks: r.links,
          upstream,
        });
        for (const f of previewFacets({ text: r.text, mentions: r.mentions, links })) {
          const target =
            f.kind === 'link' ? `-> ${f.uri}`
            : f.kind === 'mention' ? `-> @${f.handle}`
            : '!! no facet — would render as plain text';
          const label = f.kind === 'unlinked' ? 'UNLINKED' : f.kind;
          say(`    ${label.padEnd(8)} ${f.byteStart}-${f.byteEnd} "${f.covers}" ${target}\n`);
        }
        say('\n');
      }
      if (draft.closing) {
        say(`--- CLOSING (${graphemeLength(draft.closing.text)} g) ---\n${draft.closing.text}\n\n`);
      }
      logger.info('dry-run complete — public reads only, nothing written or posted');
      return EXIT.OK;
    }

    if (!agent) {
      logger.error('internal: agent not initialised at post time');
      return EXIT.BLUESKY;
    }

    const resolver = createMentionResolver(agent);
    const embedBuilder = createEmbedBuilder({ agent });
    // The quoted post knows where its own shortened links really point; our
    // upstream API only passes the label along.
    const upstreamLinks = createUpstreamLinkResolver(agent);

    const enrichedReplies = await Promise.all(
      draft.replies.map(async (r) => {
        const [resolved, embed, upstream] = await Promise.all([
          Promise.all(r.mentions.map(async (m) => ({ ...m, did: await resolver.resolve(m.handle) }))),
          embedBuilder.build(r.embedUri),
          upstreamLinks.linksFor(r.embedUri),
        ]);

        let text = r.text;
        let ownLinks = r.links;
        let linkFacet: unknown | null = null;
        if (!embed) {
          const suffix = `\n${r.embedUri}`;
          const maxTextLen = 300 - graphemeLength(suffix);
          if (graphemeLength(text) > maxTextLen) {
            text = truncateGraphemes(text, maxTextLen);
            ownLinks = linksShownIn(text, r.fullText);
          }
          const linkStart = Buffer.byteLength(text, 'utf8') + 1;
          text = `${text}${suffix}`;
          const linkEnd = Buffer.byteLength(text, 'utf8');
          linkFacet = {
            index: { byteStart: linkStart, byteEnd: linkEnd },
            features: [{ $type: 'app.bsky.richtext.facet#link', uri: r.embedUri }],
          };
        }

        // truncateGraphemes only trims from the tail — a mention whose byteEnd
        // now exceeds the pre-suffix text length was clipped and must be
        // dropped. byteEnd is computed against the original r.text, which is
        // identical to the truncated text on its retained prefix.
        const truncatedByteLen = linkFacet
          ? Buffer.byteLength(text, 'utf8') - Buffer.byteLength(`\n${r.embedUri}`, 'utf8')
          : Buffer.byteLength(text, 'utf8');

        const facets: unknown[] = [];
        for (const m of resolved) {
          if (!m.did) continue;
          if (m.byteEnd > truncatedByteLen) continue;
          facets.push({
            index: { byteStart: m.byteStart, byteEnd: m.byteEnd },
            features: [{ $type: 'app.bsky.richtext.facet#mention', did: m.did }],
          });
        }
        const linkRanges = linkRangesForReply({
          text,
          maxByte: truncatedByteLen,
          ownLinks,
          upstream,
        });
        for (const l of linkRanges) {
          facets.push({
            index: { byteStart: l.byteStart, byteEnd: l.byteEnd },
            features: [{ $type: 'app.bsky.richtext.facet#link', uri: l.uri }],
          });
        }
        if (linkFacet) facets.push(linkFacet);

        return { text, facets, embed: embed ?? undefined };
      }),
    );

    // The newsletter invitation closes the thread, as one more reply.
    if (draft.closing) {
      const { byteStart, byteEnd, uri } = draft.closing.linkRange;
      enrichedReplies.push({
        text: draft.closing.text,
        facets: [{ index: { byteStart, byteEnd }, features: [{ $type: 'app.bsky.richtext.facet#link', uri }] }],
        embed: undefined,
      });
    }

    const leadFacets = draft.lead.linkRange
      ? [{
          index: { byteStart: draft.lead.linkRange.byteStart, byteEnd: draft.lead.linkRange.byteEnd },
          features: [{ $type: 'app.bsky.richtext.facet#link', uri: draft.lead.linkRange.uri }],
        }]
      : undefined;

    let rootUri: string;
    try {
      rootUri = await postThread(agent as never, {
        lead: { text: draft.lead.text, facets: leadFacets },
        enrichedReplies,
      });
    } catch (err) {
      logger.error({ err }, 'postThread failed');
      return EXIT.BLUESKY;
    }

    const publicationIds = highlights.map((h) => h.publicationId);
    await recordPost(cfg.blueskyStateFile, targetDate, rootUri, new Date().toISOString(), publicationIds, list);

    if (envMode && cfg.blueskyRotatedSessionFile) {
      const envStore = sessionStore as ReturnType<typeof createEnvSessionStore>;
      if (envStore.lastSet) {
        const payload = JSON.stringify({ did: envStore.lastSet.did, session: envStore.lastSet.value });
        const tmp = `${cfg.blueskyRotatedSessionFile}.tmp`;
        await writeFile(tmp, Buffer.from(payload, 'utf8').toString('base64'), { mode: 0o600 });
        await chmod(tmp, 0o600);
        await rename(tmp, cfg.blueskyRotatedSessionFile);
      }
    }

    if (envMode && cfg.blueskyRotatedStateFile) {
      const state = await readStateFile(cfg.blueskyStateFile);
      if (state) await writeRotatedStateFile(cfg.blueskyRotatedStateFile, state);
    }

    logger.info({ rootUri, targetDate, list }, 'posted');
    process.stdout.write(rootUri + '\n');
    return EXIT.OK;
  };

  const codes: number[] = [];
  for (const list of lists) {
    codes.push(await publish(list));
  }
  return worstExit(codes);
}


main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    if (err instanceof ConfigError || err instanceof StateFileError) {
      logger.error({ err }, 'config / state error');
      process.exit(EXIT.CONFIG);
    }
    if (err instanceof UpstreamError) process.exit(EXIT.UPSTREAM);
    if (err instanceof BlueskyApiError) process.exit(EXIT.BLUESKY);
    logger.error({ err }, 'unhandled error');
    process.exit(EXIT.BLUESKY);
  });
