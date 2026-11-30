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
  const token = await signIn(app, "kullanici@mail.com");
  const headers = { Authorization: `Bearer ${token}` };

  const created = await app.request(
    "/api/tasks",
    jsonRequest("POST", { title: "Finish Web Assignment" }, token),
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
    jsonRequest("PUT", { title: "Finish Web Assignment", status: "done" }, token),
  );
  assertEquals(updated.status, 200);
  assertEquals((await updated.json()).status, "done");

  const removed = await app.request(path, { method: "DELETE", headers });
  assertEquals(removed.status, 200);
  assertEquals(await removed.json(), { ok: true });
  const afterDelete = await app.request(path, { headers });
  assertEquals(afterDelete.status, 404);
  assertEquals(await afterDelete.json(), { error: "not found", issues: [] });
});

Deno.test("another user cannot see, update, or delete the task", async () => {
  const app = await freshApp();
  const ownerToken = await signIn(app, "kullanici@example.test");
  const otherToken = await signIn(app, "yedek@example.test");
  const headers = { Authorization: `Bearer ${otherToken}` };

  const created = await app.request(
    "/api/tasks",
    jsonRequest("POST", { title: "'s task" }, ownerToken),
  );
  assertEquals(created.status, 201);
  const task = await created.json();

  const list = await app.request("/api/tasks", { headers });
  assertEquals(list.status, 200);
  assertEquals((await list.json()).items, []);

  const path = `/api/tasks/${task.id}`;
  const attempts = [
    { method: "GET", headers },
    jsonRequest("PUT", { title: "New Title" }, otherToken),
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

Deno.test("an invalid task status returns 400 with validation issues", async () => {
  const app = await freshApp();
  const token = await signIn(app, "kullanici@mail.com");

  const res = await app.request(
    "/api/tasks",
    jsonRequest("POST", { title: "Finish Web Assignment", status: "cancelled" }, token),
  );

  assertEquals(res.status, 400);
  const body = await res.json();
  assertEquals(body.error, "validation failed");
  assertEquals(body.issues[0].path, ["status"]);
});

Deno.test("an unknown route returns a JSON 404", async () => {
  const app = await freshApp();
  const res = await app.request("/not-a-route");

  assertEquals(res.status, 404);
  assertEquals(await res.json(), { error: "not found", issues: [] });
});

Deno.test("a server error returns a generic JSON 500", async () => {
  const app = await freshApp();
  app.get("/test-error", () => {
    throw new Error("test-only detail");
  });

  const res = await app.request("/test-error");
  assertEquals(res.status, 500);
  assertEquals(await res.json(), { error: "internal error", issues: [] });
});

Deno.test("task list returns the correct page and filtered total", async () => {
  const app = await freshApp();
  const token = await signIn(app, "filtre@mail.com");
  const headers = { Authorization: `Bearer ${token}` };

  for (
    const [title, status] of [
      ["First", "done"],
      ["Second", "done"],
      ["Third", "done"],
      ["INCOMING", "todo"],
    ]
  ) {
    const created = await app.request(
      "/api/tasks",
      jsonRequest("POST", { title, status }, token),
    );
    assertEquals(created.status, 201);
  }

  const res = await app.request("/api/tasks?page=2&limit=2&status=done", { headers });
  assertEquals(res.status, 200);

  const body = await res.json();
  assertEquals(body.page, 2);
  assertEquals(body.limit, 2);
  assertEquals(body.total, 3);
  assertEquals(body.items.length, 1);
  assertEquals(body.items[0].title, "Third");
});

Deno.test("invalid list parameters return 400", async () => {
  const app = await freshApp();
  const token = await signIn(app, "query@mail.com");
  const headers = { Authorization: `Bearer ${token}` };

  for (
    const [query, field] of [
      ["page=abc", "page"],
      ["limit=101", "limit"],
      ["status=paused", "status"],
    ]
  ) {
    const res = await app.request(`/api/tasks?${query}`, { headers });
    assertEquals(res.status, 400);

    const body = await res.json();
    assertEquals(body.error, "validation failed");
    assertEquals(body.issues[0].path, [field]);
  }
});
