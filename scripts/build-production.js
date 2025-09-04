#!/usr/bin/env node

/**
 * Production Build Script for InterviewAI
 * Handles build process with proper error handling and fallbacks
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Starting InterviewAI Production Build...\n');

// Check if .next directory exists and clean it
if (fs.existsSync('.next')) {
  console.log('🧹 Cleaning previous build...');
  fs.rmSync('.next', { recursive: true, force: true });
}

// Set production environment variables
process.env.NODE_ENV = 'production';
process.env.NEXT_TELEMETRY_DISABLED = '1';

// Run the build with proper error handling
const buildProcess = spawn('npx', ['next', 'build'], {
  stdio: 'inherit',
  shell: true,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    // Disable source maps for production
    GENERATE_SOURCEMAP: 'false',
    // Optimize for production
    NODE_OPTIONS: '--max-old-space-size=4096'
  }
});

buildProcess.on('close', (code) => {
  if (code === 0) {
    console.log('\n✅ Production build completed successfully!');
    console.log('\n📊 Build Statistics:');
    
    // Show build output information
    const buildDir = '.next';
    if (fs.existsSync(buildDir)) {
      const staticDir = path.join(buildDir, 'static');
      if (fs.existsSync(staticDir)) {
        console.log(`   📁 Build directory: ${buildDir}`);
        console.log(`   📁 Static assets: ${staticDir}`);
      }
    }
    
    console.log('\n🚀 Ready for deployment!');
    console.log('   Run "npm start" to test the production build locally');
    
  } else {
    console.error(`\n❌ Build failed with exit code ${code}`);
    console.log('\n🔧 Troubleshooting tips:');
    console.log('   1. Check environment variables are properly set');
    console.log('   2. Ensure all dependencies are installed');
    console.log('   3. Review any TypeScript or build errors above');
    process.exit(code);
  }
});

buildProcess.on('error', (error) => {
  console.error('❌ Build process error:', error);
  process.exit(1);
});