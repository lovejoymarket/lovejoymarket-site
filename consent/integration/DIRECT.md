# LoveJoy Market · Direct consent

Use this version for the code-free workflow. The earlier Portal, Artist, invitation and editor harness files are separate prototypes. Never combine them with this project.

## Browser handoff for one private test

Wait for Jessie’s explicit approval of a private Google test. Work only in LoveJoy Consent — Synthetic Testing. Verify owner-only access, no active public deployments, no other editors or triggers, MODE absent and the existing matching CANDIDATE and SELECTED_SANDBOX. Stop on a mismatch. Back up the project privately. Preserve properties. Never paste IDs or private records in chat.

1. Count the existing sandbox appointment folders privately. In the prior Direct project, replace Direct.gs, Fields.gs and Form.html together (the generated sample dates must match) from project/ in this ZIP. Compare the other files and leave identical ones alone. Stop if the remaining project files differ unexpectedly. Keep the existing manifest if equivalent. Use Advanced Drive v3 and only drive.file and script.external_request. Stop for unexpected grants. Never change LoveJoy Studio, production Drive, Gmail or the website.
2. Verify RELEASE_ is false. Prepare only an owner-only editor web test via Deploy → Test deployments → Web app. Never use public access. Use the /dev URL as the sole owner. Temporarily set MODE to synthetic-only during this attended test. Do not use Run on doGet.
3. Open the form on the owner’s iPad. Tap Start my form. Scroll each reading to its end and acknowledge it. Keep all sample answers unchanged. Select the supplied synthetic-id.jpg, check required acknowledgments, draw a continuous practice squiggle and add a small separate tap, review and submit exactly once. Use no real details. The test validates the image payload then substitutes the bundled synthetic pixels for storage. The practice signature is embedded. If saving is uncertain, do not retry. Note only the uppercase stage shown on screen. Never share a screenshot with answers or raw execution details.
4. Immediately delete MODE even on failure. Verify that a fresh visit is disabled. Compare the folder count with the baseline. Pass only if exactly one owner-only appointment folder was added and contains exactly one owner-only Artist.pdf. Open it to verify exactly two pages, the complete synthetic ID, visible client strokes, and completely blank artist signature and artist date. Do not sign or modify either page. Report only sanitized results. Do not email, merge or publish.

## Practice diagnostics

Start a fresh /dev visit after saving the update. The two-hour practice session uses the Eastern date at start even across midnight. Live date rules are unchanged. A tap without a line draws no ink and is ignored. Draw a full practice signature.

Only a fixed stage appears on failure. REQUEST, SESSION, SANDBOX and RATE_LIMIT precede normal processing. DATES, SAMPLE_ANSWERS, SIGNATURE, IMAGE, SAMPLE_IMAGE and VALIDATION distinguish input checks. PDF_RENDER, PDF_CHECKSUM, DRIVE_IDS and RESERVATION locate generation and reservation failures. RETRY_CHECKSUM, FOLDER_WRITE, PDF_WRITE, VERIFY_STORAGE and COMPLETE concern an existing reservation. TRANSPORT means the browser received no usable server result. Always check Drive even on failure. No diagnostic logs or extra permissions are required.

## Development and release boundaries

Run python direct_check.py and python direct.py /tmp/LoveJoy-Direct.zip in consent/integration. The local test simulates Google including the blank adult path. The delivered ZIP cannot enable real intake. The website destination remains empty with a paper fallback.

Before a separate authorized release, confirm local consent requirements, privacy notice and retention of IDs and signed copies. Approve and select the private parent and root folders with the same Drive app through drive.file. Check both permissions and ancestry. No broad Drive scope. Configure PRIVATE_PARENT and PRIVATE_ROOT privately. A separately reviewed release build and MODE approved-live are both necessary. Verify the client-only deployment with synthetic data before connecting its /exec URL in tattoo-consent.html. Remove MODE to disable writes. A successful response requires verified Drive storage. The PDF footer records pending review and manual Markup does not change that label.

A two-hour in-memory browser token supports retries in the same tab. A fresh session can create a separate submission. The server retains temporary hashes and reservation metadata, pruned on later starts. No retrieval endpoint exists. The four reading versions are checked on submit. Scrolling and acknowledgment cannot prove comprehension. The blank form cannot authenticate identity. Verify ID in person. Initial global limits are 60 starts and 24 attempts per clock hour, plus a 15-second minimum and hidden spam field. Automated traffic could exhaust quotas. Assess capacity before public use. Never hand over an owner-signed-in device.

## Adult client package after folder selection

Build with `python direct.py --release-candidate /tmp/Client-Intake.zip`. Use only its six project files in LoveJoy Consent - Client Intake. Keep MODE absent while installing. Preserve PRIVATE_PARENT and PRIVATE_ROOT. Remove the temporary Picker, StorageSetup and all old editor/test files from the project. Keep only Direct.gs, Stage.gs, Fields.gs, Pdf.gs, Form.html and appsscript.json. Public functions are doGet, beginForm and submitForm. The release requires approved-live and checks owner-only access. Never grant full Drive access.

Confirm the privacy and retention decisions above before opening intake. Run as the deploying owner with anonymous access to the form only. Set MODE to approved-live, verify the exact deployment /exec URL signed out using synthetic details through review only, then set that URL in tattoo-consent.html. Release that page from current main without merging other draft material. Verify the public route and PDF fallback. Do not submit. Delete MODE to close intake, verify a fresh visit fails closed and remove the page destination to return to paper only.
