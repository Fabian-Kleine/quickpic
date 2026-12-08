import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/**
 * Protects the screenshot endpoint from being used to reach internal
 * services (SSRF): loopback, private networks, link-local / cloud metadata
 * addresses and similar ranges are rejected.
 *
 * Set SCREENSHOT_ALLOW_PRIVATE_URLS=true to disable this (e.g. to capture a
 * site running on localhost during development).
 */

const blockList = new BlockList();

// IPv4
blockList.addSubnet("0.0.0.0", 8, "ipv4"); // "this" network
blockList.addSubnet("10.0.0.0", 8, "ipv4"); // private
blockList.addSubnet("100.64.0.0", 10, "ipv4"); // carrier-grade NAT
blockList.addSubnet("127.0.0.0", 8, "ipv4"); // loopback
blockList.addSubnet("169.254.0.0", 16, "ipv4"); // link-local / cloud metadata
blockList.addSubnet("172.16.0.0", 12, "ipv4"); // private
blockList.addSubnet("192.0.0.0", 24, "ipv4"); // IETF protocol assignments
blockList.addSubnet("192.0.2.0", 24, "ipv4"); // TEST-NET-1
blockList.addSubnet("192.168.0.0", 16, "ipv4"); // private
blockList.addSubnet("198.18.0.0", 15, "ipv4"); // benchmarking
blockList.addSubnet("198.51.100.0", 24, "ipv4"); // TEST-NET-2
blockList.addSubnet("203.0.113.0", 24, "ipv4"); // TEST-NET-3
blockList.addSubnet("224.0.0.0", 4, "ipv4"); // multicast
blockList.addSubnet("240.0.0.0", 4, "ipv4"); // reserved + broadcast

// IPv6
blockList.addAddress("::", "ipv6"); // unspecified
blockList.addAddress("::1", "ipv6"); // loopback
blockList.addSubnet("64:ff9b::", 96, "ipv6"); // NAT64
blockList.addSubnet("100::", 64, "ipv6"); // discard
blockList.addSubnet("fc00::", 7, "ipv6"); // unique local
blockList.addSubnet("fe80::", 10, "ipv6"); // link-local
blockList.addSubnet("ff00::", 8, "ipv6"); // multicast

export class BlockedUrlError extends Error {}

function privateUrlsAllowed() {
  return process.env.SCREENSHOT_ALLOW_PRIVATE_URLS === "true";
}

function isBlockedIp(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return blockList.check(address, "ipv4");
  if (family === 6) {
    // IPv4-mapped IPv6 (::ffff:127.0.0.1) -> check the embedded IPv4
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
    if (mapped?.[1]) return blockList.check(mapped[1], "ipv4");
    return blockList.check(address, "ipv6");
  }
  return true;
}

const BLOCKED_HOSTNAMES = [/^localhost$/i, /\.localhost$/i, /\.internal$/i];

const hostCache = new Map<string, Promise<boolean>>();

async function resolveIsPublic(hostname: string): Promise<boolean> {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (BLOCKED_HOSTNAMES.some((re) => re.test(host))) return false;
  if (isIP(host)) return !isBlockedIp(host);
  try {
    const addresses = await lookup(host, { all: true, verbatim: true });
    return (
      addresses.length > 0 && addresses.every((a) => !isBlockedIp(a.address))
    );
  } catch {
    return false;
  }
}

/** Returns true if the hostname only resolves to public addresses. */
export function isPublicHost(hostname: string): Promise<boolean> {
  if (privateUrlsAllowed()) return Promise.resolve(true);
  let cached = hostCache.get(hostname);
  if (!cached) {
    cached = resolveIsPublic(hostname);
    hostCache.set(hostname, cached);
    // Keep the cache short-lived so DNS changes are picked up
    setTimeout(() => hostCache.delete(hostname), 60_000).unref?.();
  }
  return cached;
}

/** Throws a BlockedUrlError if the URL points at a non-public address. */
export async function assertPublicUrl(url: string): Promise<void> {
  const { hostname } = new URL(url);
  if (!(await isPublicHost(hostname))) {
    throw new BlockedUrlError(
      "This URL points to a private or reserved network address and cannot be captured",
    );
  }
}
