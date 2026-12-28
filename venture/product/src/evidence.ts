// Page photos as evidence in R2 (architecture.md: "Neon + R2 under the company's key").
// The object key is built from the signed-in company and the photo's hash, never from tool input,
// so one shop can never write into or read from another's folder. Content-addressed: putting the
// same photo twice writes the same object, so a replay after a crash is safe.

export interface EvidenceStore {
	/** Stores the photo and returns the reference the door keeps in place of the bytes. */
	putPagePhoto(companyId: string, day: string, photo: { sha256: string; contentType: string; base64: string }): Promise<string>;
	getPagePhoto(companyId: string, ref: string): Promise<{ contentType: string; base64: string } | null>;
}

export const R2_REF_PREFIX = "r2:";

export function pagePhotoKey(companyId: string, day: string, sha256: string): string {
	if (!/^[A-Za-z0-9:_-]+$/.test(companyId)) throw new Error("invalid company id");
	if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^[0-9a-f]{64}$/.test(sha256)) throw new Error("invalid photo key");
	return `companies/${companyId}/pages/${day}/${sha256}`;
}

const toBytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const toBase64 = (bytes: Uint8Array) => {
	let s = "";
	for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(s);
};

/** SHA-256 of a photo's bytes, as hex; null when the text is not base64. */
export async function photoSha256(base64: string): Promise<string | null> {
	let bytes;
	try {
		bytes = toBytes(base64);
	} catch {
		return null;
	}
	return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function r2EvidenceStore(bucket: R2Bucket): EvidenceStore {
	return {
		async putPagePhoto(companyId, day, photo) {
			const key = pagePhotoKey(companyId, day, photo.sha256);
			const bytes = toBytes(photo.base64);
			if ((await photoSha256(photo.base64)) !== photo.sha256) throw new Error("the photo does not match its hash");
			await bucket.put(key, bytes, { httpMetadata: { contentType: photo.contentType }, customMetadata: { company: companyId, day } });
			return `${R2_REF_PREFIX}${key}`;
		},
		async getPagePhoto(companyId, ref) {
			if (!ref.startsWith(`${R2_REF_PREFIX}companies/${companyId}/`)) return null;
			const object = await bucket.get(ref.slice(R2_REF_PREFIX.length));
			if (!object) return null;
			return { contentType: object.httpMetadata?.contentType ?? "application/octet-stream", base64: toBase64(new Uint8Array(await object.arrayBuffer())) };
		},
	};
}
