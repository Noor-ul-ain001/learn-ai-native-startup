export const MAX_MEDIA_BYTES = 6_000_000;
const WAIT_MS = 15_000;

/** Downloads one photo from the messaging platform, or refuses: never half a file, never without an end. */
export async function fetchPhoto(graph: string, mediaId: string, token: string, get: typeof fetch = fetch): Promise<{ contentType: string; base64: string }> {
	const headers = { authorization: `Bearer ${token}` };
	const ask = async (url: string) => {
		const res = await get(url, { headers, signal: AbortSignal.timeout(WAIT_MS) });
		if (!res.ok) throw new Error(`the photo could not be downloaded (${res.status})`);
		return res;
	};
	const meta = (await (await ask(`${graph}/${encodeURIComponent(mediaId)}`)).json()) as { url?: string; mime_type?: string };
	if (!meta.url) throw new Error("media not found");
	const bytes = new Uint8Array(await (await ask(meta.url)).arrayBuffer());
	if (bytes.length > MAX_MEDIA_BYTES) throw new Error("the photo is too big");
	let binary = "";
	for (const b of bytes) binary += String.fromCharCode(b);
	return { contentType: meta.mime_type ?? "application/octet-stream", base64: btoa(binary) };
}
