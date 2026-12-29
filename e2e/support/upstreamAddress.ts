/**
 * Where the stand-in upstream answers.
 *
 * It sits on its own, importing nothing, because both the server and the
 * fixtures it serves need the address: with it declared beside the server,
 * the fixtures imported the server and the server imported the fixtures,
 * and the fixtures' own module body ran before the address existed.
 */
export const UPSTREAM_PORT = Number(process.env.E2E_UPSTREAM_PORT ?? 4000);

export const UPSTREAM_URL = `http://localhost:${UPSTREAM_PORT}`;
