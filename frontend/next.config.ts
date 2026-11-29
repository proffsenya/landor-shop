import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  webpack(config, { dev }) {
    if (!dev) config.cache = false;
    return config;
  },
};

export default config;
