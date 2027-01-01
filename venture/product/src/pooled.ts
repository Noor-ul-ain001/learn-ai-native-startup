/**
 * Neon's pooled address for the same database, so many requests share few connections (step 28, D10).
 * Safe here because the role and the shop are set for one transaction only, never for the connection.
 * Any other host is left as it is.
 */
export function pooled(url: string): string {
	return url.replace(/@(ep-[a-z0-9-]+?)(-pooler)?(\.[a-z0-9.-]*neon\.tech)/, "@$1-pooler$3");
}
