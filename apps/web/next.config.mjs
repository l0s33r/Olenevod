/**
 * CSP is built at request time from NODE_ENV:
 * - development: 'unsafe-eval' is required by React dev/HMR, otherwise
 *   hydration breaks (buttons/useState dead, Reveal stuck at opacity 0);
 * - production: no 'unsafe-eval'.
 * Yandex Metrika domains are allowed by the policy but the script itself
 * is only injected after cookie consent AND a configured metric id
 * (see components/CookieBanner.tsx) — allowing a domain loads nothing.
 */
/** @param {string | undefined} nodeEnv */
export function buildCsp(nodeEnv) {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(nodeEnv !== "production" ? ["'unsafe-eval'"] : []),
    "https://mc.yandex.ru",
    "https://mc.yandex.com",
    "https://www.googletagmanager.com"
  ].join(" ");
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://mc.yandex.ru https://mc.yandex.com https://www.google-analytics.com",
    "font-src 'self' data:",
    "connect-src 'self' https://suggestions.dadata.ru https://api.yookassa.ru https://mc.yandex.ru https://mc.yandex.com https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'"
  ].join("; ");
}

/** @type {import("next").NextConfig} */
const nextConfig = {
  // Hide the floating Next.js dev-tools indicator (the small "N" button in dev).
  devIndicators: false,
  poweredByHeader: false,
  transpilePackages: ["@venison/core"],
  experimental: { optimizePackageImports: ["lucide-react"] },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: buildCsp(process.env.NODE_ENV)
          }
        ]
      },
      ...["/api/:path*", "/admin/:path*", "/account/:path*", "/track/:path*", "/checkout/:path*"].map((source) => ({source, headers:[{key:"Cache-Control",value:"private, no-store"},{key:"Referrer-Policy",value:"no-referrer"},{key:"X-Robots-Tag",value:"noindex, nofollow"}]})),
      {
        source: "/uploads/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }]
      }
    ];
  }
};

export default nextConfig;
