import { createRealtime } from "@neon/realtime/server";
import { drizzleAdapter } from "@neon/realtime-drizzle";

export const realtime = createRealtime({
  secret: process.env.NEON_REALTIME_SECRET!,
  url: process.env.NEON_REALTIME_URL!,
  db: "neondb",
  adapter: drizzleAdapter(),
});
