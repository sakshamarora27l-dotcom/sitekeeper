# Sitekeeper alpha 0.2

A persistent website engineering workspace, using an existing AI client rather than an embedded chat UI.

## Working slice

- Per-user durable project snapshots and decisions in D1.
- Public GitHub import pinned to a commit (35 selected text files), or explicit source JSON import (80 files / 600 KB total / 60 KB per file).
- Deterministic source extraction: framework, components, pages, six-digit hex colors, CSS font families.
- Bounded lexical context retrieval (8 files, 18,000 source characters), with all decisions and a file manifest. This is a baseline, not semantic retrieval.
- Persistent complete-file proposals with base-revision checks, review status, and downloadable artifacts. Review does not alter the snapshot or repository.
- Static heuristics flag new hex colors, missing img alt attributes, and dangerous HTML patterns. Independent build, SEO and performance validation are unavailable; static browser smoke tests are described below.
- Stateless MCP over HTTP at /mcp: discovery, list_websites, get_website_context, read_website_file, remember_website_decision, propose_website_change. Sites authenticates the connection; data access is scoped by signed-in user ID. No approval or deployment tool is exposed to the model.
- Example project is clearly labeled. Sample review is session-only; saving a decision creates a persistent copy.

## Running and verification

Use the repository package scripts. Generate migrations with db:generate after schema edits. Apply local migrations using the starter README workflow. Type-check with `node node_modules/typescript/bin/tsc --noEmit`. Run `node scripts/test-engine.mjs` for bounded retrieval and source-validation tests.

## Product and security boundaries

This is an alpha for validating the continuity and review workflow, not the complete maintenance service. GitHub access is public read-only. No API inference is billed or invoked. Imported static code runs only in opaque-origin sandboxed browser frames. Source views are escaped; repository fetches are restricted to GitHub API endpoints. Common secret patterns and sensitive paths are rejected, but this is not an exhaustive DLP scanner. Import only source you are authorized to provide and do not include credentials. Stored source is returned to the same authenticated owner only. Repository text is untrusted data. Browser write endpoints check Origin. D1 mutations use prepared statements and compare-and-swap for concurrent decisions/reviews.

Hosting is private and depends on Sites identity headers. It is not a public SaaS signup implementation. No claim is made about Claude/free-plan compatibility. The example preview is illustrative HTML, not a built project preview.

## Build-and-preview foundation (0.2)

Added a durable, per-user build queue, exclusive machine leases, source fingerprints, temporary preview links, and approval bound to an unexpired tested source version. A separate Vercel Sandbox adapter lives in `runner/`. Its operator setup and remaining verification are documented in `runner/README.md`. Runtime credentials are not configured in this deployment, so no live build is claimed. The queue API rejects build requests until a runner key is configured. UI offers build status and preview review inside each proposal; MCP adds request_website_preview and get_website_builds. Approval is browser-only and still does not publish.

Server tests cover runner authentication, owner isolation, duplicate queueing, exclusive claim, stale/mismatched results, preview expiry, cancellation, and exact-build approval. Run `node scripts/test-api.mjs`. Live Sandbox execution and external-client MCP invocation remain unverified.

## Next milestones

1. GitHub App: narrow repository permissions, webhook verification, live commit refresh, encrypted credential storage and revocation. Add deletion/export and data retention controls before onboarding external users.
2. Isolated runner: bounded resources, no production secrets, restricted network, dependency policy, build/type checks and executable preview. External untrusted code must never run in this web worker.
3. Browser validation: compare before/after at mobile and desktop sizes; run accessibility, SEO and performance checks and preserve artifacts.
4. Human approval tied to exact tested commit and artifact. Create a PR, publish that artifact, detect concurrent changes, and provide rollback to a known version. Update source-derived memory only after authoritative repository state changes.
5. Validate one external AI integration end-to-end and measure per-operation storage, build, network and support costs before offering the $5 plan.

Pricing is intentionally not implemented until measured costs and supported operations exist. The primary validation is whether users successfully return for a second and third website change.

## MVP 0.3: testing first

On Overview, select Forma Studio and use **Start test workspace**. This persists a private copy. Copy the test prompt into your existing AI, then import its replacement-file JSON; alternatively stage the explicitly prepared sample change. Review source checks and before/after code, then approve or reject. Reload to verify persistence. Decisions saved in Website Brain appear in the next context packet.

The MCP endpoint also exposes `create_test_website` for explicitly requested tests. Follow with `get_website_context`, `read_website_file`, and `propose_website_change`. Hosting identity is still required; external Claude OAuth compatibility is not implemented.

This iteration is an experiment, not a final architecture or production release. It adds no inference dependency. Sample staging uses a fixed fixture, never claims AI generation, and approval never deploys. Real preview builds still need the separately configured runner.

## Static test-site maintenance (MVP 0.4)

Plain HTML/CSS/classic-JavaScript snapshots with `index.html` and no `package.json`
can be reviewed and applied inside Sitekeeper. The proposal review offers an
opaque-origin, sandboxed before/after iframe and desktop/mobile viewport controls.
It bundles saved styles/scripts and the fixed Mylo portrait set. External fonts,
network requests, forms, nested frames and persistent browser storage are disabled.
This is a manual preview, not an automated visual/accessibility/performance pass.

`/api/static` requires owner identity and a matching Origin. Preview returns a
hash of the merged source; applying requires that hash, the current revision and
an explicit review acknowledgement. A single conditional D1 update atomically
stores active source, one previous source snapshot, a new revision and a change
receipt. Concurrent application/rejection and stale versions are guarded. Undo
restores only source, keeps current decisions, and creates another new revision.
The MVP retains one undo snapshot, up to 200 history events, and bounds the full
stored project to 1.8 MB. Older source revisions are not retained.

MCP context and file reads use the same active source. Rollback files are excluded
from list responses, and proposal statuses are derived from the atomic receipts.
`/test-site?project=<id>` displays the signed-in owner's current saved source.
Neither apply nor undo modifies the original Netlify site or any external repo.
Existing review-only behavior and the separate Next.js runner remain available
for non-static projects. Apply/undo are deliberately UI actions, not MCP tools.

Validation: `node scripts/test-api.mjs` exercises the real Mylo files, hashes,
owner/origin checks, concurrent apply, current-source retrieval, stale revisions,
rejection, preserved decisions and undo using a local D1 instance. The engine and
Mylo behavior suites remain in `scripts/test-engine.mjs` and `scripts/test-mylo.mjs`.

## Browser smoke checks (MVP 0.5)

Static proposal review now runs current and proposed source at 1280px and 390px.
It checks page rendering and uncaught errors, page-level horizontal overflow, and
(for the Mylo fixture) profile details, matching, sending a message, and a reply.
Existing failures and newly introduced failures are shown separately. Any required
failure blocks Apply, including an existing failure in the proposed version.

Owner-scoped check receipts bind results to a proposal, revision and source hash.
Apply requires the latest completed passing receipt, less than 15 minutes old,
plus explicit preview review. Starting another run invalidates earlier receipts.
These are browser-reported checks: the imported page and probe share a JavaScript
realm, and an owner can fabricate results. They are not independent CI, protection
against malicious code, visual verification, or accessibility/performance audits.

Settings & AI setup includes **Run safety demo** for Mylo. It tests a disposable
broken send-message handler and then a harmless source comment without saving
a proposal or changing the website. Real browser acceptance must be run there;
API tests use fixture reports and verify enforcement, not browser execution.

Smoke checks disable CSS animation/transition in disposable frames to avoid off-screen animation throttling. Profile details are tested on desktop only because Mylo hides that control on mobile. A broken-chat demo counts as detected only when the baseline flow passes and the changed version specifically fails message sending at both widths.
