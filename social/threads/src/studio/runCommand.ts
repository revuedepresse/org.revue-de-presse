import { spawn } from 'node:child_process';

export type Ran = { code: number; output: string };

/** Runs a program on its arguments as they are, with no shell to read them. */
export function runWith(program: string, args: readonly string[]): Promise<Ran> {
  return new Promise((done) => {
    const child = spawn(program, [...args], { stdio: ['inherit', 'pipe', 'pipe'] });
    let output = '';

    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk: Buffer) => {
        output += chunk.toString();
        process.stdout.write(chunk);
      });
    }

    child.on('error', () => done({ code: 1, output }));
    child.on('close', (code) => done({ code: code ?? 1, output }));
  });
}
