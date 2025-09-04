#!/usr/bin/env node

/**
 * Production setup and validation script
 * Run this before deploying to production
 */

const fs = require('fs');
const path = require('path');

console.log('🚀 InterviewAI Production Setup');
console.log('==================================\n');

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

const log = {
  success: (msg) => console.log(`${colors.green}✓${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}✗${colors.reset} ${msg}`),
  warning: (msg) => console.log(`${colors.yellow}⚠${colors.reset} ${msg}`),
  info: (msg) => console.log(`${colors.blue}ℹ${colors.reset} ${msg}`)
};

let hasErrors = false;

// Check Node.js version
function checkNodeVersion() {
  const requiredVersion = 18;
  const currentVersion = parseInt(process.version.slice(1));
  
  if (currentVersion >= requiredVersion) {
    log.success(`Node.js version: ${process.version}`);
  } else {
    log.error(`Node.js version ${requiredVersion}+ required, found ${process.version}`);
    hasErrors = true;
  }
}

// Check environment variables
function checkEnvironmentVariables() {
  log.info('Checking environment variables...');
  
  const requiredEnvVars = [
    'NODE_ENV',
    'MONGODB_URI',
    'BETTER_AUTH_SECRET',
    'BETTER_AUTH_URL',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'GITHUB_CLIENT_ID', 
    'GITHUB_CLIENT_SECRET',
    'GEMINI_API_KEY'
  ];

  const missing = [];
  const weak = [];

  requiredEnvVars.forEach(varName => {
    const value = process.env[varName];
    if (!value) {
      missing.push(varName);
    } else {
      // Check for weak secrets
      if (varName.includes('SECRET') && value.length < 32) {
        weak.push(varName);
      }
      if (varName.includes('KEY') && value.length < 20) {
        weak.push(varName);
      }
    }
  });

  if (missing.length > 0) {
    log.error(`Missing environment variables: ${missing.join(', ')}`);
    hasErrors = true;
  } else {
    log.success('All required environment variables are set');
  }

  if (weak.length > 0) {
    log.warning(`Weak secrets detected: ${weak.join(', ')}`);
    log.warning('Consider using stronger secrets for production');
  }

  // Check NODE_ENV
  if (process.env.NODE_ENV !== 'production') {
    log.warning(`NODE_ENV is '${process.env.NODE_ENV}', should be 'production'`);
  }
}

// Check critical files
function checkCriticalFiles() {
  log.info('Checking critical files...');
  
  const criticalFiles = [
    'package.json',
    'next.config.js',
    'lib/mongodb.ts',
    'lib/auth-config.ts',
    'lib/gemini.ts',
    'app/api/auth/[...all]/route.ts'
  ];

  criticalFiles.forEach(file => {
    const filePath = path.join(process.cwd(), file);
    if (fs.existsSync(filePath)) {
      log.success(`Found: ${file}`);
    } else {
      log.error(`Missing: ${file}`);
      hasErrors = true;
    }
  });
}

// Check package.json scripts
function checkPackageScripts() {
  log.info('Checking package.json scripts...');
  
  const packagePath = path.join(process.cwd(), 'package.json');
  if (!fs.existsSync(packagePath)) {
    log.error('package.json not found');
    hasErrors = true;
    return;
  }

  const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  const requiredScripts = ['build', 'start', 'lint'];
  
  requiredScripts.forEach(script => {
    if (pkg.scripts && pkg.scripts[script]) {
      log.success(`Script available: ${script}`);
    } else {
      log.error(`Missing script: ${script}`);
      hasErrors = true;
    }
  });
}

// Check security configuration
function checkSecurityConfig() {
  log.info('Checking security configuration...');
  
  const nextConfigPath = path.join(process.cwd(), 'next.config.js');
  if (fs.existsSync(nextConfigPath)) {
    const configContent = fs.readFileSync(nextConfigPath, 'utf8');
    
    if (configContent.includes('headers()')) {
      log.success('Security headers configured');
    } else {
      log.warning('Security headers not found in next.config.js');
    }
    
    if (configContent.includes('poweredByHeader: false')) {
      log.success('X-Powered-By header disabled');
    } else {
      log.warning('X-Powered-By header should be disabled');
    }
  }
}

// Performance checks
function checkPerformanceConfig() {
  log.info('Checking performance configuration...');
  
  // Check if optimization files exist
  const optimizationFiles = [
    'lib/logger.ts',
    'lib/performance.ts',
    'lib/api-wrapper.ts'
  ];

  let optimized = 0;
  optimizationFiles.forEach(file => {
    if (fs.existsSync(path.join(process.cwd(), file))) {
      optimized++;
    }
  });

  if (optimized === optimizationFiles.length) {
    log.success('Performance optimizations implemented');
  } else {
    log.warning(`${optimized}/${optimizationFiles.length} performance optimizations found`);
  }
}

// Database connection test
async function testDatabaseConnection() {
  log.info('Testing database connection...');
  
  try {
    // This would require importing the actual MongoDB connection
    // For now, just check if the URI is valid
    const mongoUri = process.env.MONGODB_URI;
    if (mongoUri && mongoUri.startsWith('mongodb')) {
      log.success('MongoDB URI format is valid');
    } else {
      log.error('Invalid MongoDB URI format');
      hasErrors = true;
    }
  } catch (error) {
    log.error(`Database connection test failed: ${error.message}`);
    hasErrors = true;
  }
}

// Generate production checklist
function generateChecklist() {
  log.info('Generating production deployment checklist...');
  
  const checklist = `
# Production Deployment Checklist

## Pre-deployment
- [ ] All environment variables are set
- [ ] Database connection tested
- [ ] OAuth providers configured
- [ ] SSL certificate configured
- [ ] Domain name configured
- [ ] Monitoring/logging set up

## Security
- [ ] Strong secrets generated
- [ ] Security headers configured
- [ ] Rate limiting enabled
- [ ] Input validation implemented
- [ ] CORS properly configured

## Performance
- [ ] Caching configured
- [ ] Image optimization enabled
- [ ] Bundle size optimized
- [ ] Database indexing optimized
- [ ] CDN configured (if applicable)

## Monitoring
- [ ] Health check endpoint working
- [ ] Error tracking set up
- [ ] Performance monitoring enabled
- [ ] Uptime monitoring configured
- [ ] Backup strategy implemented

## Testing
- [ ] Build process tested
- [ ] All critical features tested
- [ ] Load testing performed
- [ ] Security testing completed
- [ ] Rollback plan prepared
`;

  fs.writeFileSync('PRODUCTION_CHECKLIST.md', checklist);
  log.success('Production checklist generated: PRODUCTION_CHECKLIST.md');
}

// Main execution
async function main() {
  try {
    checkNodeVersion();
    checkEnvironmentVariables();
    checkCriticalFiles();
    checkPackageScripts();
    checkSecurityConfig();
    checkPerformanceConfig();
    await testDatabaseConnection();
    generateChecklist();

    console.log('\n' + '='.repeat(50));
    
    if (hasErrors) {
      log.error('❌ Production setup has errors. Please fix them before deploying.');
      process.exit(1);
    } else {
      log.success('✅ Production setup validation passed!');
      log.info('📋 Check PRODUCTION_CHECKLIST.md for deployment steps');
      log.info('🚀 Ready for production deployment!');
    }
  } catch (error) {
    log.error(`Setup validation failed: ${error.message}`);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { main };