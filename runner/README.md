# Sitekeeper isolated runner

This is a separate Node service. Never execute imported project code in the Sites Worker or the runner host. The runner installs and builds source only in a disposable Vercel Sandbox microVM, without provider credentials in that VM.

## Operator setup (not customer onboarding)

1. Install dependencies in this directory with npm install; keep the resulting lockfile.
2. Configure a cryptographically random SITEKEEPER_RUNNER_KEY as a secret in both the private Sitekeeper runtime and the runner. Never put it in source control.
3. Set SITEKEEPER_ACCESS_TOKEN to this private Site's service credential, using the supported Sites connection settings. This credential authenticates only at the hosting boundary; the runner key authenticates the machine endpoint. Do not use a user cookie or fabricate identity headers.
4. Configure Vercel Sandbox credentials: VERCEL_TOKEN, VERCEL_TEAM_ID, VERCEL_PROJECT_ID, or supported VERCEL_OIDC_TOKEN. No credentials are passed to the sandbox. This may incur sandbox usage charges.
5. Copy .env.example to .env and fill values locally, then npm start. Do not paste secrets into chat.
6. Open a proposal in Sitekeeper, click Build preview, wait for the run to complete, open its temporary preview, and approve that exact build if satisfied.

## Current scope

Next.js only. The imported snapshot must include every source file needed for the build. npm install/ci runs with --ignore-scripts and registry-only network access. Network is denied before next build and next start. Sites requiring external build-time content, fonts, or credentials may fail deliberately. Installation and build commands have timeouts. No production secrets are provided. Success requires a zero-exit production build and HTTP 2xx homepage. This does not constitute visual, accessibility or performance validation.

A successful sandbox stays up for at most 20 minutes from creation and automatically stops. Sitekeeper expiry is conservatively one minute earlier. Failed/rejected results stop the sandbox immediately. UI cancellation prevents result acceptance, but cannot interrupt an already running remote command; its resource timeout remains the limit. Interrupted jobs remain running until cancelled; automatic retries are intentionally not implemented.

Approval stores the exact source hash of a valid preview. There is no publication operation yet: no production credentials, no repository writes and no automatic memory updates. Publishing must eventually promote an immutable tested artifact; rebuilding on approval is not equivalent.

## Verification status

Queue/authentication/lease/hash/approval logic is tested in local Cloudflare emulation. The Sandbox SDK adapter requires an authenticated end-to-end run before production use. No live Sandbox run has been verified in this environment.
