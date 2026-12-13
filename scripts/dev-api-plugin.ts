import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin, type ViteDevServer } from 'vite';

const MAX_BODY_BYTES = 6_000_000;

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    size += buf.length;
    if (size > MAX_BODY_BYTES) throw new Error('Request body is too large.');
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return undefined;
  return JSON.parse(raw);
}

function makeRes(res: ServerResponse) {
  const out = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      res.setHeader(name, value);
    },
    status(code: number) {
      out.statusCode = code;
      res.statusCode = code;
      return out;
    },
    json(data: unknown) {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(data));
      return out;
    },
  };
  return out;
}

/**
 * Serve the Vercel functions (`api/*.ts`) inside the plain Vite dev server.
 * Without this, `npm run dev` answers /api/analyze with 404 and the app falls
 * back to rules, so the AI mode never runs locally.
 */
export function devApiPlugin(): Plugin {
  let mode = 'development';
  return {
    name: 'briefready-dev-api',
    apply: 'serve',
    configResolved(config) {
      mode = config.mode;
    },
    configureServer(server: ViteDevServer) {
      const env = loadEnv(mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value;
      }

      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (!path.startsWith('/api/')) return next();

        const name = path.slice('/api/'.length);
        if (
          name !== 'analyze' &&
          name !== 'transcribe' &&
          name !== 'styles' &&
          name !== 'questions' &&
          name !== 'write-brief'
        ) {
          res.statusCode = 404;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: 'Unknown endpoint.' }));
          return;
        }

        try {
          const body = await readJson(req);
          const mod = (await server.ssrLoadModule(`/api/${name}.ts`)) as {
            default: (req: unknown, res: unknown) => Promise<unknown>;
          };
          const fakeReq = { method: req.method, headers: req.headers, body } as unknown;
          await mod.default(fakeReq, makeRes(res));
        } catch {
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: 'The server failed to handle the request. Please try again.' }));
        }
      });
    },
  };
}
