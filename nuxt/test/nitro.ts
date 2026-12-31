/**
 * The server globals a Nitro handler reaches for, and the event it is
 * handed, as a spec supplies them.
 *
 * A handler takes an H3Event, and a spec gives it an object carrying only
 * the few members that handler reads. Reconciling those two is one
 * assertion, which belongs in one place: written at every call site it was
 * 54 of them, each saying `as any`, and each switching the checker off for
 * the whole expression rather than for the one thing being stood in for.
 */

/** What a handler is given here: the members our handlers actually read. */
export type StubEvent = {
  __query: Record<string, string>;
  __cookies: Record<string, string>;
  __headers: Record<string, string>;
  node: {
    res: {
      getHeader: (name: string) => string | undefined;
      setHeader: (name: string, value: string) => void;
      once?: (name: string, listener: () => void) => void;
    };
    req?: { headers?: Record<string, string | string[] | undefined> };
  };
};

/**
 * A handler as the spec calls it: it takes the event the server would
 * give it, and the stub stands in for that one.
 */
export type Handler<T = unknown> = (event: never) => T | Promise<T>;

/** Hand a stub event to a handler, saying once that it stands in for one. */
export const handing = <T>(handler: Handler<T>, event: StubEvent): T | Promise<T> =>
  // The one reconciliation. `satisfies` cannot stand here: it checks the
  // stub's shape and leaves its type alone, and the type is what has to
  // change. A predicate cannot either — it would make the same claim in a
  // function's signature, and there is no runtime check behind it, since
  // nothing about a plain object makes it the event a server builds. The
  // parameter is `never` so that any handler may be passed; the cost of
  // that is this line, and it is paid once.
  handler(event as never);

/** An event carrying nothing, for a handler that refuses before reading. */
export const nothing = (): StubEvent => {
  const headers: Record<string, string> = {};

  return {
    __query: {},
    __cookies: {},
    __headers: headers,
    node: {
      res: {
        getHeader: (name: string) => headers[name.toLowerCase()],
        setHeader: (name: string, value: string) => {
          headers[name.toLowerCase()] = value;
        },
      },
    },
  };
};

/**
 * Call a handler that reads nothing off its event. It is handed a real
 * stub rather than an empty object, so this needs no reconciliation of its
 * own: the one above is the only place that makes it.
 */
export const handingNothing = <T>(handler: Handler<T>): T | Promise<T> =>
  handing(handler, nothing());

/** The globals Nitro would have defined, as the specs need them. */
export type NitroGlobals = {
  useRuntimeConfig?: () => Record<string, unknown>;
  getQuery?: (event: StubEvent) => Record<string, string>;
  getCookie?: (event: StubEvent, name: string) => string | undefined;
  setHeader?: (event: StubEvent, name: string, value: string) => void;
  setResponseHeader?: (event: StubEvent, name: string, value: string) => void;
  defineEventHandler?: <T>(handler: Handler<T>) => Handler<T>;
  createError?: (e: { statusCode?: number; statusMessage?: string }) => Error;
  $fetch?: unknown;
};

/**
 * The global object, named with the members a spec is allowed to set.
 * Node's own type for it states none of these, so a spec that set them
 * directly had to silence the checker; this says what may be set instead.
 */
export const serverGlobals = globalThis as typeof globalThis & NitroGlobals;

/** A call the stubbed $fetch recorded: its address, then its options. */
export type FetchCall = [string, { body?: unknown; headers?: Record<string, string> }?];

/** The stubbed $fetch, as a spec reads the calls back off it. */
export type StubbedFetch = {
  mock: { calls: FetchCall[] };
};

/** Read the recorded calls off whatever the spec put on the global. */
export const callsOf = (fetched: unknown): FetchCall[] => {
  const stub = fetched as StubbedFetch | undefined;

  return stub?.mock?.calls ?? [];
};

/** An error a stubbed upstream throws: an Error that carries a status. */
export type UpstreamError = Error & { statusCode?: number; status?: number };

/** Build one, so a spec states the status rather than asserting the type. */
export const refusing = (message: string, statusCode?: number): UpstreamError =>
  Object.assign(new Error(message), statusCode === undefined ? {} : { statusCode });
