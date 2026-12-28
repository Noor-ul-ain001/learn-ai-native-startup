// One shop's trouble must not stop the next shop's work. Returns how many failed.
export async function eachAlone<T>(items: readonly T[], work: (item: T) => Promise<void>, failed: (item: T, error: unknown) => void): Promise<number> {
	let failures = 0;
	for (const item of items) {
		try {
			await work(item);
		} catch (error) {
			failures++;
			failed(item, error);
		}
	}
	return failures;
}
