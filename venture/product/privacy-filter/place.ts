// Turns the model's marked tokens into places in the text. Pure, so it is tested without the model.
export interface Span { label: string; start: number; end: number; score: number }
export interface Marked { readonly entity: string; readonly index: number; readonly score: number }

/**
 * `byteLengths` holds how many UTF-8 bytes of the text each token covers. One Urdu letter is often split
 * over two tokens, so words can't be looked up in the text: places are counted in bytes, and a letter
 * that is only partly marked is hidden whole.
 */
export function placeSpans(text: string, byteLengths: readonly number[], marked: readonly Marked[]): Span[] {
	const letterAt: number[] = []; // for each byte, where its letter starts and ends in the text
	const letterEnd: number[] = [];
	let at = 0;
	for (const letter of text) {
		for (let n = Buffer.byteLength(letter); n > 0; n--) {
			letterAt.push(at);
			letterEnd.push(at + letter.length);
		}
		at += letter.length;
	}
	const starts: number[] = [];
	let bytes = 0;
	for (const n of byteLengths) {
		starts.push(bytes);
		bytes += n;
	}
	// Part of the text was changed or cut off before the model saw it. No answer, so the caller fails closed.
	if (bytes !== letterAt.length) throw new Error("the model did not read the whole text");

	const groups: { tag: string; first: number; last: number; scores: number[] }[] = [];
	let open = false;
	for (const m of marked) {
		const [, prefix = "I", tag = m.entity] = /^([BIES])-(.+)$/.exec(m.entity) ?? [];
		const group = groups.at(-1);
		if (open && group?.tag === tag && group.last === m.index - 1 && prefix !== "B" && prefix !== "S") {
			group.last = m.index;
			group.scores.push(m.score);
		} else groups.push({ tag, first: m.index, last: m.index, scores: [m.score] });
		open = prefix !== "E" && prefix !== "S";
	}
	return groups.flatMap((g) => {
		const from = starts[g.first];
		const to = from === undefined ? undefined : starts[g.last]! + byteLengths[g.last]! - 1;
		if (from === undefined || to === undefined || letterAt[from] === undefined || letterEnd[to] === undefined) throw new Error("a span could not be placed in the text");
		let start = letterAt[from];
		let end = letterEnd[to];
		while (start < end && /\s/.test(text[start]!)) start++;
		while (end > start && /\s/.test(text[end - 1]!)) end--;
		return start < end ? [{ label: g.tag, start, end, score: g.scores.reduce((a, b) => a + b, 0) / g.scores.length }] : [];
	});
}
