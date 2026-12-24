import dns from "node:dns/promises";
import net from "node:net";

function isPrivateOrRestrictedIPv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8 current network
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrRestrictedIp(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (net.isIPv4(lower)) {
    return isPrivateOrRestrictedIPv4(lower);
  }
  if (!net.isIPv6(lower)) return true;
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("::ffff:")) {
    return isPrivateOrRestrictedIPv4(lower.slice(7));
  }
  // fc00::/7 unique local, fe80::/10 link-local, ff00::/8 multicast
  if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80") || lower.startsWith("ff")) {
    return true;
  }
  return false;
}

/**
 * Validates that an external PostgreSQL connection string uses postgres/postgresql,
 * points to a non-local hostname, and resolves strictly to public IP addresses (SSRF defense).
 */
export async function assertSafeExternalPgUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid PostgreSQL connection URL.");
  }

  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error("Only postgres:// or postgresql:// connection strings are allowed.");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error("Local or internal database hostnames are not permitted.");
  }

  if (net.isIP(host)) {
    if (isPrivateOrRestrictedIp(host)) {
      throw new Error("Private, loopback, or metadata IP addresses are not permitted.");
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true }).catch(() => []);
  if (records.length === 0) {
    throw new Error("Database hostname could not be resolved.");
  }
  for (const rec of records) {
    if (isPrivateOrRestrictedIp(rec.address)) {
      throw new Error("Database hostname resolves to a restricted or private IP address.");
    }
  }

  return parsed;
}

/**
 * Validates that an external GPU gateway/tunnel URL uses HTTPS (or public origin),
 * points to a non-local hostname, and resolves strictly to public IP addresses (SSRF defense).
 */
export async function assertSafeExternalHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid gateway tunnel URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Remote GPU tunnel URLs must use https:// (for example a Cloudflare Tunnel or HTTPS reverse proxy).");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error("Local or internal hostnames are not permitted for remote cloud tunnels.");
  }

  if (net.isIP(host)) {
    if (isPrivateOrRestrictedIp(host)) {
      throw new Error("Private, loopback, or metadata IP addresses are not permitted.");
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true }).catch(() => []);
  if (records.length === 0) {
    throw new Error("Tunnel hostname could not be resolved.");
  }
  for (const rec of records) {
    if (isPrivateOrRestrictedIp(rec.address)) {
      throw new Error("Tunnel hostname resolves to a restricted or private IP address.");
    }
  }

  return parsed;
}
