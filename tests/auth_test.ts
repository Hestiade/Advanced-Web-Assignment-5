// İrem AYRANPINAR
// 2300005623

import { assert, assertEquals } from "@std/assert";
import { freshApp } from "./helpers.ts";
void freshApp;

const credentials = {
  email: "bytebats@asimov.com",
  password: "like-i-would-say-421",
};

function registerOptions(body: { email: string; password: string }): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

Deno.test("register returns 201 and only id and email", async () => {
  const app = await freshApp();
  const res = await app.request("/auth/register", registerOptions(credentials));

  assertEquals(res.status, 201);
  assertEquals(await res.json(), { id: 1, email: credentials.email });
});

Deno.test("register rejects a duplicate email with 409", async () => {
  const app = await freshApp();
  const first = await app.request("/auth/register", registerOptions(credentials));
  assertEquals(first.status, 201);

  const second = await app.request("/auth/register", registerOptions(credentials));
  assertEquals(second.status, 409);
  assertEquals(await second.json(), { error: "email already registered", issues: [] });
});

Deno.test("register rejects invalid input with 400", async () => {
  const app = await freshApp();
  const res = await app.request(
    "/auth/register",
    registerOptions({ email: "false-mail", password: "aaa" }),
  );

  assertEquals(res.status, 400);
  const body = await res.json();
  assertEquals(body.error, "validation failed");
  assert(body.issues.length > 0);
});
