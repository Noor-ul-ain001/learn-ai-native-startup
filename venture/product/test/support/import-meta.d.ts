// Vite's import.meta.glob, used by the static check that no tool imports an adapter or a database
// client (test/node/failure-cases.test.ts). Only the form that test uses is declared.
interface ImportMeta {
	glob(pattern: string, options: { query: "?raw"; import: "default"; eager: true }): Record<string, unknown>;
}

declare module "*.jsonl?raw" {
	const text: string;
	export default text;
}
