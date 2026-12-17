# Consent-only Apps Script experiment

See [v3 readiness and isolated retest](READINESS.md) for the current phase. The following v2 recovery instructions apply only to the earlier media fix.

Disabled. No web entry point, client API, triggers, production configuration, file uploads, sender or client mail. The existing site and blank paper form remain unchanged. This is a synthetic editor proof, not a release of the Python service. No Python dependency runs in Apps Script.

## Local checks

From this folder run `python check.py` with the parent test dependencies, Node 24, Chromium and Playwright. The temporary build derives its inventory from ui/map.json and its data from test_intake.sample. The local browser harness adapts the existing UI in memory to capture strokes, omit file and ID number fields and exercise download. Chromium and the Node simulation are connected by the test harness only. Python independently parses the generated PDFs. No Drive or Gmail request is made.

The controlled Courier PDF is an alternate template. Review wrapping, disclosures and electronic signature language before considering real use. Only printable ASCII answers and bounded integer pen paths are supported. No binary files, ID copies or full ID numbers. Medical answers stay inside the restricted PDF. Require in-person identification and reconcile the adult ID declaration before any real use. Guardian rendering is an offline fixture only. No minor intake.

## Retest an existing sandbox

Replace Stage.gs and appsscript.json in the isolated editor project. Keep Fields.gs, Pdf.gs and the current folder selection. Restore MODE to synthetic-only for the test. Save and reload the editor. The script.external_request permission enables UrlFetchApp for an authenticated Drive v3 media GET. The implementation targets only www.googleapis.com and rejects redirects. Drive access remains drive.file. Do not authorize full Drive or mail access.

Run testStoredPdf first. It checks the most recent retained synthetic record from an interrupted verification, fetching and checking bytes without creating a file, returning data or renewing the receipt. If no record remains, skip to testSyntheticCopy. Run testSyntheticCopy once to exercise the entire receipt path with one new synthetic submission. Look for PASS in the execution log. Remove MODE after testing even on error. Never share IDs or tokens.

## One isolated authorization check, only after approval

1. Run `python build.py /tmp/consent-editor-check` with an unused path. In an empty standalone Apps Script project owned only by Jessie, copy just the generated files and manifest. Never use the Studio project. Do not deploy. Use the exact drive.file scope. The mock prepares the accepted alias as sender and sole recipient. Only after separate email approval would the Gmail API need https://www.googleapis.com/auth/gmail.send for a single isolated test. Do not use MailApp, GmailApp or broader Gmail permissions. There is no sending function. If required, enable the Drive API in the project's Google Cloud console. Stop if broader scopes are requested.
2. Set private Script Property MODE to synthetic-only. Run prepareSandbox_ once. This uses the project's own Advanced Drive service to create a dedicated top-level My Drive folder. A typed ID alone cannot grant drive.file access. Do not use the production folder. No Picker or token is served to a browser.
3. In My Drive explicitly select the new “LoveJoy synthetic consent only” folder, inspect Manage access for owner only, and copy the ID from its URL into SELECTED_SANDBOX in private Script Properties. It must match the app-created CANDIDATE and private app marker. Missing permission metadata, shared, trashed or inaccessible folders stop processing. Never grant broad Drive access to work around a failure.
4. Run testSyntheticCopy once. Check Executions for completion and inspect the sole signed test PDF in the new subfolder. Confirm private access at all three levels. The check repeats the submission with the same invite and verifies a protected read. Each separate editor run creates a different test invite. Remove MODE when finished. Keep all IDs and editor output private.

This proves only app-created sandbox access if successful. Access to an existing production folder would require a separate explicit grant such as a Google Picker selection under the same project and another owner-only verification. No such grant is implemented here.

The script uses a 48-hour hashed invite bound to the synthetic email and appointment, reserved object IDs under a script lock and a 15-minute receipt bound to that invite. The script accepts only the adult fixture. No tokens in URLs. A future client interface would require independent authentication and abuse controls, data retention and cleanup review, real device and quota checks, template and legal approval. Script Properties are private to the project and its editors. Do not add editors. Notifications are constructed then discarded. No live Gmail alias or delivery test is included.
