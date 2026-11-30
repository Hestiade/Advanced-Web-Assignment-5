// İrem AYRANPINAR
// 2300005623

import { assert, assertEquals } from "@std/assert";
import { freshApp } from "./helpers.ts";
void freshApp;

function jsonRequest(method: string, body: unknown, token?: string): RequestInit {
  const headers = new Headers({ "content-type": "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return { method, headers, body: JSON.stringify(body) };
}

async function signIn(app: Awaited<ReturnType<typeof freshApp>>, email: string) {
  const request = jsonRequest("POST", { email, password: "task-test-123" });
  const registered = await app.request("/auth/register", request);
  assertEquals(registered.status, 201);

  const loggedIn = await app.request("/auth/login", request);
  assertEquals(loggedIn.status, 200);

  const { token } = await loggedIn.json();
  assert(typeof token === "string" && token.length > 0);
  return token;
}

Deno.test("the task owner can create, list, read, update, and delete", async () => {
  const app = await freshApp();
  const token = await signIn(app, "owner@example.test");
  const headers = { Authorization: `Bearer ${token}` };

  const created = await app.request(
    "/api/tasks",
    jsonRequest("POST", { title: "Ödevi bitir" }, token),
  );
  assertEquals(created.status, 201);
  const task = await created.json();
  assertEquals(task.status, "todo");

  const path = `/api/tasks/${task.id}`;
  const list = await app.request("/api/tasks", { headers });
  assertEquals(list.status, 200);
  assertEquals((await list.json()).items, [task]);

  const read = await app.request(path, { headers });
  assertEquals(read.status, 200);
  assertEquals(await read.json(), task);

  const updated = await app.request(
    path,
    jsonRequest("PUT", { title: "Ödevi bitir", status: "done" }, token),
  );
  assertEquals(updated.status, 200);
  assertEquals((await updated.json()).status, "done");

  const removed = await app.request(path, { method: "DELETE", headers });
  assertEquals(removed.status, 200);
  assertEquals(await removed.json(), { ok: true });
  assertEquals((await app.request(path, { headers })).status, 404);
});

Deno.test("another user cannot see, update, or delete the task", async () => {
  const app = await freshApp();
  const ownerToken = await signIn(app, "owner@example.test");
  const otherToken = await signIn(app, "other@example.test");
  const headers = { Authorization: `Bearer ${otherToken}` };

  const created = await app.request(
    "/api/tasks",
    jsonRequest("POST", { title: "Sahibine ait görev" }, ownerToken),
  );
  assertEquals(created.status, 201);
  const task = await created.json();

  const list = await app.request("/api/tasks", { headers });
  assertEquals(list.status, 200);
  assertEquals((await list.json()).items, []);

  const path = `/api/tasks/${task.id}`;
  const attempts = [
    { method: "GET", headers },
    jsonRequest("PUT", { title: "Yeni başlık" }, otherToken),
    { method: "DELETE", headers },
  ];

  for (const options of attempts) {
    const res = await app.request(path, options);
    assertEquals(res.status, 404);
    assertEquals(await res.json(), { error: "not found", issues: [] });
  }

  const original = await app.request(path, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assertEquals(original.status, 200);
  assertEquals(await original.json(), task);
});
