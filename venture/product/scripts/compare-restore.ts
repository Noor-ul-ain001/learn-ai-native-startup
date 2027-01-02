// The restore drill (docs/restore-drill.md): is the restored branch the books as they were? Reads only, and
// prints no address. Compares row counts, and every shop's month line for line by a fingerprint.
//   node --env-file=.dev.vars --env-file=.dev.vars.restore --import tsx scripts/compare-restore.ts
// .dev.vars.restore is git-ignored and holds one line: RESTORED_DATABASE_URL=<the restore-drill branch's address>
import { pathToFileURL } from "node:url";
import { neon } from "@neondatabase/serverless";

export interface Month { readonly shop: string; readonly month: string; readonly entries: number; readonly print: string }
export interface Books { readonly counts: Record<string, number>; readonly months: readonly Month[] }

/** What a person must look at. An empty list, with some months compared, means the restore is good. */
export function compareBooks(live: Books, restored: Books): { same: number; grown: number; problems: string[] } {
	const problems: string[] = [];
	if (!restored.months.length) problems.push("the restored copy holds no entries: nothing was compared");
	for (const [table, n] of Object.entries(restored.counts)) if (n > (live.counts[table] ?? 0)) problems.push(`${table}: the restored copy has more rows (${n}) than the live one (${live.counts[table] ?? 0})`);
	let same = 0;
	let grown = 0;
	for (const then of restored.months) {
		const now = live.months.find((m) => m.shop === then.shop && m.month === then.month);
		if (now?.print === then.print) same++;
		else if (now && now.entries > then.entries) grown++;
		else problems.push(`shop ${then.shop.slice(0, 6)}, ${then.month}: ${now ? "the same number of entries or fewer, but not the same ones" : "isn't in the live books any more"}`);
	}
	return { same, grown, problems };
}

export async function readBooks(url: string): Promise<Books> {
	const sql = neon(url);
	const counts = (await sql.query("select (select count(*)::int from entries) as entries, (select count(*)::int from statements) as statements, (select count(*)::int from audit) as audit, (select count(*)::int from usage) as usage"))[0] as Record<string, number>;
	const months = (await sql.query("select company_id as shop, to_char(day, 'YYYY-MM') as month, count(*)::int as entries, md5(string_agg(concat_ws('|', entry_id, day, account, label, amount, direction), ';' order by entry_id)) as print from entries group by 1, 2 order by 1, 2")) as Month[];
	return { counts, months };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { DATABASE_URL: live, RESTORED_DATABASE_URL: restored } = process.env;
	if (!live || !restored) throw new Error("DATABASE_URL and RESTORED_DATABASE_URL must both be set (see the top of this file)");
	if (new URL(live).hostname.replace("-pooler", "") === new URL(restored).hostname.replace("-pooler", "")) throw new Error("both addresses are the same branch: nothing would be proven");
	const [now, then] = await Promise.all([readBooks(live), readBooks(restored)]);
	for (const t of Object.keys(now.counts)) console.log(`${t.padEnd(11)} live ${now.counts[t]}   restored ${then.counts[t]}`);
	const r = compareBooks(now, then);
	console.log(`shop months: ${r.same} the same line for line, ${r.grown} with newer entries since`);
	for (const p of r.problems) console.log(`LOOK: ${p}`);
	if (r.problems.length) process.exitCode = 1;
}
