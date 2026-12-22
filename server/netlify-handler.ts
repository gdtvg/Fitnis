import type { Context } from "@netlify/functions";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { app } from "./app.ts";

// Express needs real Node.js sockets, so each function instance runs the app on a private loopback port.
let origin: Promise<string> | undefined;
function startApp(): Promise<string> {
  origin ??= new Promise<string>((resolve, reject) => {
    app.set("trust proxy", "loopback");
    const server = createServer(app);
    // Instances can be frozen between requests, so never reuse a possibly stale connection.
    server.maxRequestsPerSocket = 1;
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
  return origin;
}

/** Runs a Netlify Functions request through the shared Express app. */
export async function handleWithExpress(request: Request, context: Context): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const headers = new Headers({ "x-forwarded-for": context.ip });
  for (const name of ["content-type", "authorization"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const response = await fetch(`${await startApp()}${pathname}${search}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
  });

  return new Response(response.body, {
    status: response.status,
    headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
  });
}
