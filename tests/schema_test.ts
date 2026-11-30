// İrem AYRANPINAR — 2300005623
import { assert, assertEquals } from "@std/assert";
import { createDb, migrate } from "../src/db.ts";
import { tasks, users } from "../src/schema.ts";

Deno.test("the tasks table uses the expected database defaults", async () => {
  const database = createDb("file::memory:");
  try {
    await migrate(database);

    const [user] = await database.db.insert(users).values({
      email: "deneme@deneme.test",
      passwordHash: "keske-kinder-yesem",
    }).returning();
    assert(user);

    await database.db.insert(tasks).values({
      userId: user.id,
      title: "Do Web-Programming-Assignment-5",
    });

    const [task] = await database.db.select().from(tasks);
    assert(task);
    assertEquals(task.userId, user.id);
    assertEquals(task.status, "todo");
    assertEquals(task.priority, "medium");
    assertEquals(task.notes, null);
    assert(task.createdAt > 0);
  } finally {
    database.client.close();
  }
});
