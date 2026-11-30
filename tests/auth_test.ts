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

Deno.test("login returns a session token", async () => {
  const app = await freshApp();
  const registered = await app.request("/auth/register", registerOptions(credentials));
  assertEquals(registered.status, 201);

  const res = await app.request("/auth/login", registerOptions(credentials));
  assertEquals(res.status, 200);

  const { token } = await res.json();
  assert(typeof token === "string" && token.length > 0);
});

Deno.test("wrong password and unknown email both return 401", async () => {
  const app = await freshApp();
  const registered = await app.request("/auth/register", registerOptions(credentials));
  assertEquals(registered.status, 201);

  const attempts = [
    { ...credentials, password: "wrong-password-123" },
    { ...credentials, email: "deneme2@mail.com" },
  ];

  for (const attempt of attempts) {
    const res = await app.request("/auth/login", registerOptions(attempt));
    assertEquals(res.status, 401);
    assertEquals(await res.json(), { error: "invalid credentials", issues: [] });
  }
});

Deno.test("protected routes reject missing or invalid tokens", async () => {
  const app = await freshApp();
  app.get("/api/auth-test", (c) => c.json({ userId: c.get("userId") }));

  const attempts: HeadersInit[] = [{}, { Authorization: "Bearer invalid-token" }];
  for (const headers of attempts) {
    const res = await app.request("/api/auth-test", { headers });
    assertEquals(res.status, 401);
    assertEquals(await res.json(), { error: "unauthorized", issues: [] });
  }
});

Deno.test("a valid session gives the protected route the user ID", async () => {
  const app = await freshApp();
  app.get("/api/auth-test", (c) => c.json({ userId: c.get("userId") }));

  const registered = await app.request("/auth/register", registerOptions(credentials));
  assertEquals(registered.status, 201);
  const { id } = await registered.json();

  const loggedIn = await app.request("/auth/login", registerOptions(credentials));
  assertEquals(loggedIn.status, 200);
  const { token } = await loggedIn.json();

  const res = await app.request("/api/auth-test", {
    headers: { Authorization: `Bearer ${token}` },
  });
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { userId: id });
});
