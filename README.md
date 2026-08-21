# Idle

Idle is a subscription detection and cancellation-dashboard prototype.

## Current prototype flow

- Email/password signup and login are implemented locally with `localStorage` for UI testing only.
- The dashboard includes a simulated inbox connection and scan.
- Clicking **Connect inbox** loads realistic sample detected subscriptions.
- Users can review recurring spend, renewal dates, flagged subscriptions, and open direct cancellation pages where available.
- Manual subscription entry remains available as a fallback.

## Important

The current prototype does **not** access a real email inbox and is not production-safe authentication. Before public deployment with real users, replace local authentication with a real backend (for example Supabase Auth) and implement Gmail OAuth/API access securely.
