/** @type {import('next').NextConfig} */

const securityHeaders = [
  // Prevent clickjacking
  { key: "X-Frame-Options", value: "DENY" },
  // Prevent MIME sniffing
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Stop referrer leaking to external sites
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Force HTTPS for 1 year, include subdomains
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  // Disable browser features that aren't needed
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Basic XSS protection for older browsers
  { key: "X-XSS-Protection", value: "1; mode=block" },
  // Content Security Policy — allows same-origin + Supabase + NextAuth
  //
  // # Status & history
  //
  // Two prior attempts at a strict nonce-based CSP failed:
  //   1. Direct enforcement (broke production — framework chunks blocked
  //      under 'strict-dynamic' because Next.js wasn't applying nonces).
  //   2. Report-only observation (deployed safely — but reports showed
  //      Next.js 16's `getScriptNonceFromHeader` doesn't extract our
  //      nonce, even with dynamic rendering forced and headers() read
  //      in the layout. Appears to be a Next.js 16 / Turbopack quirk).
  //
  // Current state: report-only nonce CSP runs alongside this enforced
  // policy (set in proxy.ts), so we keep visibility without enforcement.
  //
  // Hardening within current constraints: 'unsafe-eval' is REMOVED.
  // React production doesn't use eval/new Function. This closes the
  // most dangerous half of our previous "unsafe" surface — an XSS
  // attacker with a script injection now can't pivot to dynamic code
  // construction.
  //
  // 'unsafe-inline' is kept (Next.js framework still emits inline
  // scripts without nonces). This is the imperfect baseline we'll
  // live with until either:
  //   - Next.js 16 fixes nonce propagation, OR
  //   - We migrate off Turbopack to use experimental SRI, OR
  //   - We accept the dynamic rendering cost AND find a way to make
  //     the framework actually apply nonces.
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // unsafe-inline kept for framework scripts; unsafe-eval REMOVED.
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      // The customer host (2026-12-22, item 18 part 1d; §6.43 point 7): the estimate
      // email's logo and photo, shown in Send's review as the customer will see them.
      // (They were on cdn.shopify.com, which nothing else here loads from.)
      // Under both of its names (2026-12-31, the rebrand): lib/customerHost CUSTOMER_HOSTS.
      "img-src 'self' data: blob: https://*.supabase.co https://estimates.jkcabinets2you.com https://estimates.sagewoodandbrass.com",
      "font-src 'self'",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.upstash.io",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
];

const nextConfig = {
  // Build a self-contained "standalone" output that Docker can run with
  // just `node server.js` — no need to copy node_modules into the image.
  // This dramatically shrinks the production image (~150MB instead of
  // ~800MB) and is the recommended approach for containerized Next.js.
  //
  // Required because our Kamal deploy builds a Docker image from this
  // project. The Dockerfile copies .next/standalone and .next/static
  // into a minimal node:alpine final stage.
  output: "standalone",

  // ⚠ THE ESTIMATE PDF'S RENDERER RUNS AS ITSELF (2026-12-17, item 18 part 1b):
  // React PDF (lib/estimatePdf) is loaded from node_modules at run time, not
  // bundled -- its layout engine and font code read their own files, and the
  // standalone output carries it whole. Its fonts are public/estimate-pdf/.
  serverExternalPackages: ["@react-pdf/renderer"],

  experimental: {
    // ⚠ THE LARGEST REQUEST THE APP CAN RECEIVE (2026-10-07). proxy.ts runs on
    // every route, and Next buffers each request body for it -- by default up
    // to 10 MB, and a longer body is CUT OFF, not refused: the route then
    // cannot read the form and answers 400. Proven in production: a claim
    // arrived as 15,009,757 bytes, Next logged "Request body exceeded 10MB
    // for /api/public/claims", and the customer was told to email instead.
    // The same cap broke quotes over 10 MB (they allow 50) and staff uploads
    // over 10 MB (they allow 20 per file).
    //
    // 64 MB clears the largest legitimate request -- a claim's six 10 MB
    // photos and its fields -- with room to spare. MUST EQUAL
    // CLAIM_MAX_REQUEST_BYTES in lib/claimIntake.ts, which refuses a larger
    // claim with a clear 413 before Next can truncate it.
    proxyClientMaxBodySize: 64 * 1024 * 1024,
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // ⚠ THE CUSTOMER'S ESTIMATE PAGE, ITS ANSWERS AND ITS PDF (2026-12-19, item
      // 18 part 1c; §6.33 point 6) -- on the customer host only
      // (proxy.ts): never indexed, never cached, and the link -- the customer's
      // key to it -- never sent on as a referrer. Later entries override the
      // same key above.
      {
        source: "/e/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      // The estimate email's two pictures (lib/customerHost), kept a week by whoever loads them.
      {
        source: "/mail/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      {
        source: "/api/public/estimate/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ];
  },
};

export default nextConfig;
