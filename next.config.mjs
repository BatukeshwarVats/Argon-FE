// Browser always talks to its own origin. Next proxies /api/* to the backend
// in-process, which sidesteps CORS regardless of which port Next picked.
const API_UPSTREAM = (
  process.env.API_UPSTREAM_URL ?? "http://localhost:4000"
).replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
      { protocol: "https", hostname: "**" },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_UPSTREAM}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
