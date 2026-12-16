// Switches row-level security on the notes table, to show the tests failing
// without it. Runs as the Neon project owner (a member of toolkit_owner).
//
// Usage:  node scripts/rls-switch.mjs status | force-off | force-on | disable | enable
// Always finish with "enable" and "force-on", then check with "status".
import { connect, loadDevVars, urlFor } from "./db.mjs";

const ACTIONS = {
	status: null,
	"force-off": "ALTER TABLE notes NO FORCE ROW LEVEL SECURITY",
	"force-on": "ALTER TABLE notes FORCE ROW LEVEL SECURITY",
	disable: "ALTER TABLE notes DISABLE ROW LEVEL SECURITY",
	enable: "ALTER TABLE notes ENABLE ROW LEVEL SECURITY",
};

const action = process.argv[2];
if (!(action in ACTIONS)) {
	console.error(`Usage: node scripts/rls-switch.mjs ${Object.keys(ACTIONS).join(" | ")}`);
	process.exit(1);
}

loadDevVars();
const db = await connect(urlFor("DATABASE_URL_OWNER"));
try {
	if (ACTIONS[action]) await db.query(ACTIONS[action]);
	const {
		rows: [t],
	} = await db.query(
		"SELECT relrowsecurity AS enabled, relforcerowsecurity AS forced FROM pg_class WHERE oid = 'public.notes'::regclass",
	);
	console.log(`notes: rls enabled=${t.enabled} forced=${t.forced}`);
} finally {
	await db.end();
}
