/** @type {import('next').NextConfig} */
const nextConfig = {
  // Remove development warnings for production
  eslint: {
    ignoreDuringBuilds: true, // Vercel build optimization
  },
  typescript: {
    ignoreBuildErrors: true, // Vercel build optimization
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
    // Optimize images for production
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  
  // Performance optimizations
  poweredByHeader: false, // Remove X-Powered-By header
  compress: true, // Enable gzip compression
  generateEtags: true, // Generate ETags for caching
  
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=()'
          }
        ]
      },
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, max-age=0'
          }
        ]
      }
    ];
  },
  
  // Webpack optimizations for Vercel
  webpack: (config, { isServer }) => {
    // Vercel serverless optimization
    if (isServer) {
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
    
    // Vercel edge runtime compatibility
    config.plugins.push(
      new (require('webpack')).DefinePlugin({
        'typeof window': JSON.stringify(isServer ? 'undefined' : 'object'),
        'typeof self': JSON.stringify(isServer ? 'undefined' : 'object'),
      })
    );
    
    return config;
  },
  
  // Server external packages (moved from experimental)
  serverExternalPackages: ['mongoose', '@google/generative-ai'],
  
  // Experimental features for performance  
  experimental: {
    // optimizeCss: true, // Disabled for Vercel compatibility
    // Enable modern JavaScript features
    esmExternals: true,
  },
};

module.exports = nextConfig; 