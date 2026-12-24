import { createRealtimeClient } from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";
import { desc } from "drizzle-orm";
import { db } from "../src/db/index";
import { todos } from "../src/db/schema";
import { realtime } from "../src/lib/realtime";

async function main() {
  const query = db
    .select({ id: todos.id, title: todos.title })
    .from(todos)
    .orderBy(desc(todos.id))
    .limit(10);
  const sealed = await realtime.seal({ query });

  const client = createRealtimeClient({
    url: process.env.NEON_REALTIME_URL!,
    parsers: { ...drizzleParsers },
  });

  const sub = client.subscribe(sealed);

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Timed out waiting for live status")),
      15000
    );
    sub.onStateChange((state) => {
      if (state.status === "live") {
        clearTimeout(timeout);
        resolve();
      } else if (state.status === "error") {
        clearTimeout(timeout);
        reject(state.error);
      }
    });
  });

  const uniqueTitle = `Neon Realtime live test ${Date.now()}`;

  const received = new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Timed out waiting for live row")),
      15000
    );
    sub.onChange(() => {
      const snapshot = sub.getSnapshot();
      const match = snapshot?.find((row) => row.title === uniqueTitle);
      if (match) {
        console.log("Subscriber received row:", JSON.stringify(match));
        clearTimeout(timeout);
        resolve();
      }
    });
  });

  const [inserted] = await db
    .insert(todos)
    .values({ title: uniqueTitle })
    .returning({ id: todos.id, title: todos.title });
  console.log("Inserted row:", JSON.stringify(inserted));

  await received;
  sub.unsubscribe();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
