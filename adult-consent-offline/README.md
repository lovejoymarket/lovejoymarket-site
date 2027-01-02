# No-login adult consent (private on-device PDF fallback)

This is based on the existing adult direct-intake form and PDF generator from the approved consent project source (PR #9 head), with the Google RPC calls removed. Data remains in the tab until the customer saves the PDF. There is no backend, third-party JavaScript, analytics, sessionStorage/localStorage, email, or upload. A restrictive CSP blocks network connections and form submission. Artist signature/date remain blank. The completed PDF contains medical and ID information; it is not submitted or emailed. Bring it privately to the appointment for review. Keep the existing minor workflow and online adult intake available without changing their endpoints or storage.

## Verification and release
- Node parses the entire bundled script.
- Synthetic record rendered using the bundled PDF code: two valid PDF pages; synthetic ID embedded, client signature present, artist signature/date blank.
- Browser-level testing still required if not separately recorded; verify mobile Safari and Chromium, start, incomplete validation, ID selection, reading gates, signing, PDF download, blank artist fields, no network requests, back/edit and clear.
- Do not promote this to an online submission flow until a dedicated anonymous submission endpoint can prove receipt and owner-only Drive storage. Do not email medical or ID details through the inquiry handler.
