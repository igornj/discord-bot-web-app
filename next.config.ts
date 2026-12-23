import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  compiler: {
    styledComponents: true,
  },
  serverExternalPackages: ['sharp'],
  async redirects() {
    return [
      { source: '/galeria', destination: '/', permanent: false },
      { source: '/upload', destination: '/', permanent: false },
    ];
  },
};

export default nextConfig;
