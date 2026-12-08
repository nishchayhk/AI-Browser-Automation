import { lookup } from "node:dns/promises";
import net from "node:net";

export interface UrlValidationResult {
  isValid: boolean;
  normalizedUrl?: string;
  error?: string;
}

export interface UrlSecurityOptions {
  allowLocalDemos?: boolean;
}

/**
 * Ports used by the local demo servers.
 * Preserves existing regression test capabilities.
 */
const ALLOWED_DEMO_PORTS = new Set(["4173", "4174", "4175", "4176"]);

/**
 * Cloud metadata endpoints and hostnames to explicitly block.
 */
const BLOCKED_HOSTNAMES = new Set([
  "metadata.google.internal",
  "metadata",
  "instance-data",
  "169.254.169.254",
]);

/**
 * Check whether an IP string is a private, loopback, link-local,
 * or cloud metadata address.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  if (!net.isIP(ip)) {
    return false;
  }

  // Check IPv4
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
      return true;
    }

    const [b0, b1] = parts;

    // 0.0.0.0/8 (current network)
    if (b0 === 0) return true;

    // 127.0.0.0/8 (loopback)
    if (b0 === 127) return true;

    // 10.0.0.0/8 (private)
    if (b0 === 10) return true;

    // 172.16.0.0/12 (private: 172.16.0.0 - 172.31.255.255)
    if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;

    // 192.168.0.0/16 (private)
    if (b0 === 192 && b1 === 168) return true;

    // 169.254.0.0/16 (link-local, cloud metadata)
    if (b0 === 169 && b1 === 254) return true;

    // 100.64.0.0/10 (carrier-grade NAT)
    if (b0 === 100 && b1 >= 64 && b1 <= 127) return true;

    // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved)
    if (b0 >= 224) return true;

    return false;
  }

  // Check IPv6
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();

    // ::1 (loopback)
    if (lower === "::1" || lower === "0:0:0:0:0:0:0:1") return true;

    // :: (unspecified)
    if (lower === "::" || lower === "0:0:0:0:0:0:0:0") return true;

    // fe80::/10 (link-local)
    if (lower.startsWith("fe80:") || lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return true;

    // fc00::/7 (unique local address)
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;

    // IPv4-mapped IPv6 (::ffff:127.0.0.1 etc.)
    if (lower.startsWith("::ffff:")) {
      const ipv4Part = ip.slice(7);
      if (net.isIPv4(ipv4Part)) {
        return isPrivateOrReservedIp(ipv4Part);
      }
    }

    return false;
  }

  return false;
}

/**
 * Checks if a hostname is an internal, loopback, or private host.
 */
export function isRestrictedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    BLOCKED_HOSTNAMES.has(lower)
  ) {
    return true;
  }

  if (net.isIP(lower)) {
    return isPrivateOrReservedIp(lower);
  }

  return false;
}

/**
 * Checks whether the given URL points to a known local demo site.
 */
export function isDemoSiteUrl(parsedUrl: URL): boolean {
  const isLoopbackHost =
    parsedUrl.hostname === "127.0.0.1" ||
    parsedUrl.hostname === "localhost" ||
    parsedUrl.hostname === "::1";

  return isLoopbackHost && ALLOWED_DEMO_PORTS.has(parsedUrl.port);
}

/**
 * Validates a target website URL for format, allowed schemes, and SSRF security.
 * Resolves hostnames via DNS to verify they do not point to internal/private addresses.
 */
export async function validateTargetUrl(
  rawUrl: string,
  options: UrlSecurityOptions = {}
): Promise<UrlValidationResult> {
  const trimmed = rawUrl.trim();

  if (!trimmed) {
    return {
      isValid: false,
      error: "Website URL cannot be empty.",
    };
  }

  let parsed: URL;

  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValid: false,
      error: "Invalid URL format. Please provide a valid HTTP or HTTPS URL (e.g., https://example.com).",
    };
  }

  // 1. Only HTTP and HTTPS protocols are permitted.
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      isValid: false,
      error: `Unsupported URL protocol: "${parsed.protocol}". Only "http:" and "https:" are allowed.`,
    };
  }

  // 2. Reject credentials in URL (e.g. https://user:pass@example.com).
  if (parsed.username || parsed.password) {
    return {
      isValid: false,
      error: "URLs with embedded credentials (username/password) are not permitted.",
    };
  }

  // 3. Reject empty hostname.
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    return {
      isValid: false,
      error: "Website URL hostname cannot be empty.",
    };
  }

  // 4. Check if this is an authorized demo site.
  if (options.allowLocalDemos && isDemoSiteUrl(parsed)) {
    return {
      isValid: true,
      normalizedUrl: parsed.toString(),
    };
  }

  // 5. Block explicit metadata hostnames.
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    return {
      isValid: false,
      error: "Access to cloud metadata endpoints is prohibited.",
    };
  }

  // 6. Block localhost and loopback domain variants for non-demo URLs.
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    return {
      isValid: false,
      error: "Internal and localhost domains are not permitted for target websites.",
    };
  }

  // 7. If hostname is an IP literal, check directly.
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      return {
        isValid: false,
        error: `Private or reserved IP addresses (${hostname}) are not permitted.`,
      };
    }
  } else {
    // 8. Hostname is a domain name. Resolve via DNS to ensure no private/loopback IP resolution (SSRF / DNS rebinding protection).
    try {
      const addresses = await lookup(hostname, { all: true });

      if (!addresses || addresses.length === 0) {
        return {
          isValid: false,
          error: `Could not resolve domain name: "${hostname}". Check if the website exists.`,
        };
      }

      for (const entry of addresses) {
        if (isPrivateOrReservedIp(entry.address)) {
          return {
            isValid: false,
            error: `Domain "${hostname}" resolves to a restricted or private IP address (${entry.address}).`,
          };
        }
      }
    } catch (dnsError) {
      return {
        isValid: false,
        error: `DNS resolution failed for "${hostname}". Website might be unreachable.`,
      };
    }
  }

  return {
    isValid: true,
    normalizedUrl: parsed.toString(),
  };
}
