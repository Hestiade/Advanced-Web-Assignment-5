// İrem AYRANPINAR
// 2300005623

import { createApp } from "../src/app.ts";
import { createDb, migrate } from "../src/db.ts";
import { assert, assertEquals } from "@std/assert";

/**
 * Every test gets a fresh, empty database in its own temporary file.
 * (An in-memory database loses its tables after a transaction with libSQL,
 * so a temporary file is the safe choice.)
 */
export async function freshApp() {
  const file = await Deno.makeTempFile({ suffix: ".db" });
  const db = createDb(`file:${file}`);
  await migrate(db);
  return createApp(db);
}

export function jsonRequest(method: string, body: unknown, token?: string): RequestInit {
  const headers = new Headers({ "content-type": "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return { method, headers, body: JSON.stringify(body) };
}

export async function signIn(app: Awaited<ReturnType<typeof freshApp>>, email: string) {
  const request = jsonRequest("POST", { email, password: "task-test-123" });
  const registered = await app.request("/auth/register", request);
  assertEquals(registered.status, 201);

  const loggedIn = await app.request("/auth/login", request);
  assertEquals(loggedIn.status, 200);

  const { token } = await loggedIn.json();
  assert(typeof token === "string" && token.length > 0);
  return token;
}

export async function createTask(
  app: Awaited<ReturnType<typeof freshApp>>,
  token: string,
  body: { title: string; status?: string },
) {
  const res = await app.request("/api/tasks", jsonRequest("POST", body, token));
  assertEquals(res.status, 201);
  return await res.json();
}
