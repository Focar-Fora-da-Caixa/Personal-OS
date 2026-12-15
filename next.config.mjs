/** @type {import("next").NextConfig} */
const config = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  async redirects() {
    return [{
      source: "/:path*",
      has: [{ type: "host", value: "www\\.pepuos\\.com" }],
      destination: "https://pepuos.com/:path*",
      permanent: true,
    }];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }, { source: "/conheca", headers: [
      { key: "X-Robots-Tag", value: "index, follow" },
    ] }];
  },
};
export default config;
