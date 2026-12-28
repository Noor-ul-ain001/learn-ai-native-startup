// Writes docs/openapi.json from the tools' schemas:  npx tsx scripts/build-openapi.ts
import { writeFileSync } from "node:fs";
import { openApi } from "../src/api/openapi.ts";
writeFileSync(new URL("../docs/openapi.json", import.meta.url), `${JSON.stringify(openApi(), null, 2)}\n`);
