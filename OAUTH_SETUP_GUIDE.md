# InterviewAI OAuth Setup Guide

This guide will help you complete the setup of Google and GitHub OAuth authentication using better-auth.

## ✅ What's Been Completed

All the code migration has been successfully completed:

- ✅ Installed better-auth
- ✅ Updated User models to support OAuth
- ✅ Created better-auth configuration and API routes
- ✅ Updated AuthContext to work with better-auth
- ✅ Created new OAuth login components
- ✅ Updated middleware for better-auth sessions
- ✅ Removed old JWT authentication files and routes
- ✅ Fixed all API routes to use better-auth
- ✅ Build passes successfully

## 🔧 Next Steps - OAuth Provider Setup

### 1. Environment Variables

Copy `.env.example` to `.env.local` and fill in the required values:

```bash
cp .env.example .env.local
```

### 2. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable Google+ API
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client IDs"
5. Set application type to "Web application"
6. Add authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` (development)
   - `https://your-domain.com/api/auth/callback/google` (production)
7. Copy Client ID and Client Secret to your `.env.local`:
   ```
   GOOGLE_CLIENT_ID=your_google_client_id_here
   GOOGLE_CLIENT_SECRET=your_google_client_secret_here
   ```

### 3. GitHub OAuth Setup

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Fill in the details:
   - Application name: InterviewAI
   - Homepage URL: `http://localhost:3000` (development)
   - Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
4. Click "Register application"
5. Copy Client ID and generate Client Secret, then add to `.env.local`:
   ```
   GITHUB_CLIENT_ID=your_github_client_id_here
   GITHUB_CLIENT_SECRET=your_github_client_secret_here
   ```

### 4. Generate Better Auth Secret

Generate a secure random secret for better-auth:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Add it to your `.env.local`:
```
BETTER_AUTH_SECRET=your_generated_secret_here
```

### 5. Complete Environment File

Your final `.env.local` should look like this:

```env
# Database
MONGODB_URI=your_mongodb_connection_string

# Better Auth Configuration  
BETTER_AUTH_SECRET=your_generated_secret_here
BETTER_AUTH_URL=http://localhost:3000

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# GitHub OAuth
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
```

## 🚀 Test the Setup

1. Start your development server:
   ```bash
   pnpm dev
   ```

2. Navigate to `http://localhost:3000/login`

3. You should see OAuth login buttons for Google and GitHub

4. Test both providers to ensure they work correctly

## 🛠️ Troubleshooting

### Common Issues:

1. **"Provider configuration missing" error**
   - Ensure all environment variables are set correctly
   - Restart your development server after changing `.env.local`

2. **OAuth redirect errors**
   - Check that redirect URIs in OAuth provider settings match your app URLs
   - Ensure the callback URLs end with the correct provider name

3. **Database connection issues**
   - Verify your MongoDB connection string is correct
   - Ensure your database is accessible

### Debug Mode

If you encounter issues, you can enable debug logging in your better-auth config by adding:

```typescript
export const auth = betterAuth({
  // ... existing config
  logger: {
    level: "debug"
  }
});
```

## 📝 What Changed

### Removed Files:
- `lib/auth.ts` (old JWT functions)
- `app/api/auth/login/route.ts`
- `app/api/auth/signup/route.ts` 
- `app/api/auth/logout/route.ts`
- `app/api/auth/check/route.ts`

### New Files:
- `lib/auth-config.ts` (better-auth configuration)
- `lib/auth-client.ts` (client-side auth helpers)
- `lib/auth-helpers.ts` (server-side auth helpers)
- `app/api/auth/[...all]/route.ts` (better-auth API handler)
- `components/auth-components/OAuthLoginButtons.tsx`
- `models/Account.ts` and `models/Session.ts`
- `public/images/github.svg`

### Updated Files:
- All interview API routes now use better-auth sessions
- Login and signup pages now use OAuth only
- AuthContext updated for better-auth
- User model simplified (removed password field)
- Middleware updated for better-auth sessions

Your application is now fully migrated to use OAuth authentication with better-auth! 🎉