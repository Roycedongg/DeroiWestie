# Grooming feature setup

1. Create a Supabase project.
2. Run `supabase/grooming.sql` in the Supabase SQL editor.
3. Create a private Storage bucket:
   - default bucket name: `grooming-photos`
   - or set `SUPABASE_GROOMING_BUCKET` to another bucket name.
4. Add environment variables to Vercel/local `.env.local`:

```bash
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
SUPABASE_GROOMING_BUCKET="grooming-photos"

GROOMING_ADMIN_PASSWORD="choose-a-strong-password"
GROOMING_SESSION_SECRET="generate-a-long-random-secret"

# Optional Square integration
SQUARE_ACCESS_TOKEN="your-square-personal-access-token"
SQUARE_ENVIRONMENT="production"
SQUARE_VERSION="2026-09-16"
SQUARE_DEROI_ATTRIBUTE_KEY="deroi_grooming_profile"
NEXT_PUBLIC_SITE_URL="https://deroiwestie.com"
```

The browser never receives `SUPABASE_SERVICE_ROLE_KEY` or `SQUARE_ACCESS_TOKEN`.
The first version sends the customer live link manually through WeChat/SMS.
