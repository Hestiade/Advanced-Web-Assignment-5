// İrem AYRANPINAR
// 2300005623

import { Hono } from "hono";
import type { Db } from "./db.ts";
import { and, asc, count, eq } from "drizzle-orm";
import {
  checkPassword,
  createSession,
  type Env,
  hashPassword,
  requireAuth,
} from "./auth.ts";
import { tasks, users } from "./schema.ts";
import {
  Credentials,
  ListQuery,
  problem,
  TaskBody,
  TaskId,
  validationProblem,
} from "./validation.ts";

/** Build the whole application around a database, so tests can give it their own. */
export function createApp(database: Db) {
  const { db } = database;
  const app = new Hono<Env>();

  // Worked example: a health check.
  app.get("/health", (c) => c.json({ ok: true }));

  app.post("/auth/register", async (c) => {
    const body = await c.req.json().catch(() => undefined);
    const parsed = Credentials.safeParse(body);
    if (!parsed.success) {
      return c.json(validationProblem(parsed.error), 400);
    }

    const { email, password } = parsed.data;
    const [existingUser] = await db.select({ id: users.id }).from(users)
      .where(eq(users.email, email));
    if (existingUser) {
      return c.json(problem("email already registered"), 409);
    }

    const passwordHash = await hashPassword(password);
    const [user] = await db.insert(users).values({ email, passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id, email: users.email });

    if (!user) {
      return c.json(problem("email already registered"), 409);
    }

    return c.json(user, 201);
  });

  app.post("/auth/login", async (c) => {
    const body = await c.req.json().catch(() => undefined);
    const parsed = Credentials.safeParse(body);
    if (!parsed.success) {
      return c.json(validationProblem(parsed.error), 400);
    }

    const { email, password } = parsed.data;
    const [user] = await db.select().from(users).where(eq(users.email, email));

    if (!user || !(await checkPassword(password, user.passwordHash))) {
      return c.json(problem("invalid credentials"), 401);
    }

    const token = await createSession(database, user.id);
    return c.json({ token }, 200);
  });

  app.use("/api/*", requireAuth(database));

  const own = (id: number, userId: number) =>
    and(eq(tasks.id, id), eq(tasks.userId, userId));

  app.post("/api/tasks", async (c) => {
    const parsed = TaskBody.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success) return c.json(validationProblem(parsed.error), 400);

    const [task] = await db.insert(tasks)
      .values({ ...parsed.data, userId: c.get("userId") }).returning();

    if (!task) throw new Error("Task insert returned no row");
    return c.json(task, 201);
  });

  app.get("/api/tasks", async (c) => {
    const parsed = ListQuery.safeParse(c.req.query());
    if (!parsed.success) return c.json(validationProblem(parsed.error), 400);

    const { page, limit, status } = parsed.data;
    const userId = c.get("userId");
    const filter = and(
      eq(tasks.userId, userId),
      status === undefined ? undefined : eq(tasks.status, status),
    );

    const items = await db.select().from(tasks).where(filter)
      .orderBy(asc(tasks.id)).limit(limit).offset((page - 1) * limit);

    const [result] = await db.select({ total: count() }).from(tasks).where(filter);

    return c.json({ items, page, limit, total: result?.total ?? 0 });
  });

  app.get("/api/tasks/:id", async (c) => {
    const id = TaskId.safeParse(c.req.param("id"));
    if (!id.success) return c.json(problem("not found"), 404);

    const [task] = await db.select().from(tasks).where(own(id.data, c.get("userId")));
    return task ? c.json(task) : c.json(problem("not found"), 404);
  });

  app.put("/api/tasks/:id", async (c) => {
    const id = TaskId.safeParse(c.req.param("id"));
    if (!id.success) return c.json(problem("not found"), 404);

    const parsed = TaskBody.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success) return c.json(validationProblem(parsed.error), 400);

    const [task] = await db.update(tasks).set(parsed.data)
      .where(own(id.data, c.get("userId"))).returning();
    return task ? c.json(task) : c.json(problem("not found"), 404);
  });

  app.delete("/api/tasks/:id", async (c) => {
    const id = TaskId.safeParse(c.req.param("id"));
    if (!id.success) return c.json(problem("not found"), 404);

    const [removed] = await db.delete(tasks).where(own(id.data, c.get("userId")))
      .returning({ id: tasks.id });
    return removed ? c.json({ ok: true }) : c.json(problem("not found"), 404);
  });

  app.notFound((c) => c.json(problem("not found"), 404));

  app.onError((err, c) => {
    console.error(err);
    return c.json(problem("internal error"), 500);
  });
  return app;
}
