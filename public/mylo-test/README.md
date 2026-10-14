# Mylo test copy

Recovered from the user-supplied public /app-demo page on 2026-10-06:
https://6abcf72e84404ecf06880b24--taupe-mousse-a5d1e9.netlify.app/app-demo

This is a separate test copy. It does not update that Netlify deployment.
Original portraits, brand colors, layout and type are retained. Embedded portraits
are extracted into profiles/ so source can be read and changed independently.

Changes requested: richer believable demo profiles and better/funnier replies.
All 14 profiles now have an occupation, neighbourhood, personal biography, specific
prompt and social preference. personalities.js contains the fictional profile
details and deterministic topic-aware reply rules. demo.js contains the original
app interactions with improved chat handling. index.html contains original styles
and responsive additions.

No inference API is used. Replies are scripted, vary by topic and profile, avoid
reusing a topic's available lines, and disclose when the script runs out. They are
not general-purpose AI conversation. The original photos are reused, not new
photographs of real members. Demo messages are stored only in browser localStorage
under mylo-sitekeeper-test-v2. Google Fonts remains an external font dependency.

The test opens directly in discovery. Like Aditi or Rohan, open the match, then ask
about food, work, hobbies or weekends. Reset via Profile to replay the flow.

Verification: node scripts/test-mylo.mjs from the Sitekeeper repository root.
