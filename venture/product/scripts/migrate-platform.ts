// Creates the company tables of steps 23 to 30 on the database in DATABASE_URL, over HTTPS. It only
// adds: running it twice changes nothing, and a run that fails changes nothing either. The founder approves each run.
//   node --env-file=.dev.vars --import tsx scripts/migrate-platform.ts
import { neon } from "@neondatabase/serverless";
import { migrateAll, PLATFORM_SCHEMAS } from "../src/platform/schema.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL must be set in .dev.vars");
const http = neon(url);
await migrateAll(PLATFORM_SCHEMAS, async (all) => void (await http.transaction(all.map((s) => http.query(s)))));
for (const name of Object.keys(PLATFORM_SCHEMAS)) console.log(`${name}: ready`);
