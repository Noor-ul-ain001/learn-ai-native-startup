// Creates the company tables of steps 23 to 30 on the database in DATABASE_URL, over HTTPS. It only
// adds: running it twice changes nothing. The founder approves each run.
//   node --env-file=.dev.vars --import tsx scripts/migrate-platform.ts
import { neon } from "@neondatabase/serverless";
import { PLATFORM_SCHEMAS, statements } from "../src/platform/schema.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL must be set in .dev.vars");
const http = neon(url);
for (const [name, sql] of Object.entries(PLATFORM_SCHEMAS)) {
	for (const statement of statements(sql)) await http.query(statement);
	console.log(`${name}: ready`);
}
