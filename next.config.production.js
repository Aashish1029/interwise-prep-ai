/** @type {import('next').NextConfig} */
const nextConfig = {
  // Remove development warnings for production
  eslint: {
    ignoreDuringBuilds: true, // Temporarily ignore ESLint for production build
  },
  typescript: {
    ignoreBuildErrors: true, // Temporarily ignore TypeScript errors for production build
  },
  
  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  
  // Performance optimizations
  poweredByHeader: false,
  compress: true,
  generateEtags: true,
  
  // Server external packages
  serverExternalPackages: ['mongoose', '@google/generative-ai'],
  
  // Simplified webpack configuration
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Ignore client-side dependencies on server
      config.externals = [...(config.externals || []), 'speech-recognition'];
      
      // Add fallbacks for browser APIs
      config.resolve.fallback = {
        ...config.resolve.fallback,
        crypto: false,
        stream: false,
        util: false,
        fs: false,
        path: false,
      };
    }
    
    return config;
  },
  
  // Experimental features
  experimental: {
    optimizeCss: true,
  },
};

module.exports = nextConfig;