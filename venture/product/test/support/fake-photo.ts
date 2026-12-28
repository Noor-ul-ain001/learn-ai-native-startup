// A made-up page photo with its real hash. Apart from app.ts so the evals can use it outside Vitest.
import { createHash } from "node:crypto";

/** A synthetic page photo: random bytes stand in for the image; only the hash matters to the door. */
export function fakePhoto(seed: string): { sha256: string; contentType: "image/jpeg"; base64: string } {
	const bytes = Buffer.from(`synthetic page ${seed}`);
	return { sha256: createHash("sha256").update(bytes).digest("hex"), contentType: "image/jpeg", base64: bytes.toString("base64") };
}
