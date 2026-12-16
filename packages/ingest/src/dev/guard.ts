const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLocalDatabaseUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    return false;
  }
  if (url.searchParams.has("host") || url.searchParams.has("hostaddr")) {
    return false;
  }
  return LOCAL_HOSTS.has(url.hostname.toLowerCase());
}
