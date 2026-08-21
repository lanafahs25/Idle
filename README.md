# Idle

Idle is a subscription-management web app that helps users see recurring charges in one place and, when Gmail is connected, identify subscription-related billing messages.

## Public pages

- `index.html` — public landing page
- `privacy.html` — privacy policy
- `terms.html` — terms of service

## App pages

- `signup.html` — Supabase email/password signup
- `login.html` — Supabase email/password login
- `dashboard.html` — authenticated subscription dashboard

## Frontend

- `style.css` — shared styling
- `auth.js` — Supabase authentication/session handling
- `script.js` — subscription database UI and Gmail OAuth start flow

## GitHub Pages

Deploy from the `main` branch and `/ (root)`.

Expected production URLs:

- Homepage: `https://lanafahs25.github.io/Idle/`
- Privacy policy: `https://lanafahs25.github.io/Idle/privacy.html`
- Terms: `https://lanafahs25.github.io/Idle/terms.html`

## Gmail OAuth

Gmail OAuth is handled through Supabase Edge Functions. Google client secrets and token-encryption secrets must remain in Supabase Secrets and must never be committed to this repository.

The frontend contains only the Supabase publishable key, which is designed for client-side use with Row Level Security.

## Live Demo

🔗 **Try Idle:** https://lanafahs25.github.io/Idle/

> Idle is currently a prototype. Gmail integration is functional but undergoing Google OAuth verification.
