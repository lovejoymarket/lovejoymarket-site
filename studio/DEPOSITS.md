# Tattoo deposits · review branch

Off by default. The current public Studio URL, default gift build, manifest and Google services require no changes to keep operating. No new paid service. The branch has local provider simulations, not an authenticated Square result. Do not activate until Jessie approves and the sandbox checklist passes.

## Private sandbox setup after approval

1. In Square Developer Console select the sandbox seller and its **sandbox** location. Find its existing **Make It Official ♡** equivalents. Use three distinct, fixed USD variations at $50, $125 and $250, without taxes, tips or discounts. Do not edit prices or create catalog entries. If there is no matching sandbox catalog, stop for owner setup. The production IDs in Square.gs are blocked by the sandbox build.
2. Use a separate owner-only Apps Script project, owned test calendar with synthetic busy blocks, and private spreadsheet. Check sharing and inherited permissions yourself. The script has no Drive permission to audit sharing. Create a tab named `Deposits` with A1 `Booking v1` and B1 `Private inquiry`. No blank rows, sorting or editing while active.
3. Generate these outside Git and review before installing in the isolated editor.

   ```sh
   node studio/build-deposits.cjs > /tmp/DepositTest.gs
   node studio/build-deposits.cjs --manifest > /tmp/appsscript.json
   ```

   Enable Calendar API for a standard Cloud project. Approve only after review. The additions to existing Studio are `calendar.events.owned` for events on calendars owned by the executing account and `script.external_request` for Square. The former covers **all owned calendars**. Use an isolated owner for tests. Google's narrower `calendar.app.created` would require switching away from the existing calendar. Stop if the production calendar isn't owned by the executing account. The test manifest omits Gmail settings and Gmail send. MailApp uses the existing send_mail scope. Install the trigger by hand to avoid script.scriptapp.
4. In **Project Settings → Script Properties** only, set these values. Never paste keys into chat, browser JavaScript, logs, screenshots or Git. Restrict editor access since editors can read properties.

   | Property | Test value |
   | --- | --- |
   | STUDIO_CALENDAR_ID | Owner's isolated test calendar ID |
   | DEPOSIT_BOOK_ID | Isolated private spreadsheet ID |
   | DEPOSIT_OWNER | Owner-approved test inbox for synthetic references and booking alerts |
   | DEPOSIT_CLEANUP_MINUTES | Confirm with Jessie. Local tests use 15. The regular rules specify 20 minutes of consultation and only the old memorial schedule documents a 15-minute cleanup gap. |
   | DEPOSIT_RETURN | Trusted HTTPS preview URL ending in /deposit-return.html |
   | SQUARE_SANDBOX_LOCATION | Sandbox location ID |
   | SQUARE_SANDBOX_VARIATIONS | JSON object with string IDs, e.g. `{"1":"ONE","3":"THREE","6":"SIX"}` |
   | SQUARE_SANDBOX_TOKEN | Sandbox access token from Developer Console. Needs catalog read, order read/write and payment read/write for hosted checkout and reconciliation. |

5. Leave DEPOSIT_MODE absent. Run `checkDepositSandbox` in the editor. It reads all three variations, the registry, calendar availability and mail quota. No order, write or email. Add a time-driven trigger for `reconcileDeposits` every minute with immediate failure notifications. Check Executions and the generated DEPOSIT_TICK timestamp. Missed runs for three minutes block new holds. A paused script still reconciles pending payments.
6. **Only with deployment and test mail approval**, use a temporary sandbox web app running as the isolated owner. The generated manifest follows Studio's anonymous endpoint model. Treat the endpoint as public. Restrict the preview, limit test duration and use synthetic data only. Put only the test /exec URL in `depositPreview` in the private preview copy of studio-config.js. Leave `depositLive` false. Set DEPOSIT_MODE to `sandbox` only during supervised testing. The test build cannot send guestbook or gift submissions. Manual tattoo inquiries go to the test owner.

## Acceptance checks before any release

- Run `node studio/check.cjs`, `node studio/gift-check.cjs`, `node studio/deposit-check.cjs` and `node studio/deposit-mobile.cjs` from the root. The last requires Playwright and Chromium (set CHROMIUM to its executable path). These use no live services. The mobile test runs real site scripts with intercepted requests, a fixed Eastern season and 390 × 844 touch emulation.
- In the isolated preview use Square **sandbox cards only**. Repeat all three prices on a phone, including the embedded calendar. Confirm the exact item, no price overrides, one-use link behavior in two tabs, a disabled second payment, order reference and returned fragment. Verify Square's actual order/tender and capture timestamps, checkout domains, redirect behavior and cancellation response. No successful redirect is sufficient by itself.
- Race two overlapping times, include a blackout, cross March 14, and try a weekday full day. Test the policy gate and both photo roles. Test an abandoned checkout, delayed payment, scheduler outage, delayed return and repeated trigger. Inspect the **actual** canceled order, disabled link and payments listing before accepting release behavior. Verify the three-minute heartbeat, trigger quotas and failure alerts.
- Inspect a confirmed event for only **Booked** and the time block including consultation and cleanup. No description, location, guests or client details. Confirm owner alerts and photo attachments, client status without personal data, one confirmation on duplicate processing, and manual/certificate routes using the normal Studio regression harness.
- Remove DEPOSIT_MODE first, finish reconciliation and resolve any review rows before removing the test trigger or deployment. Retire sandbox keys and delete synthetic records according to the owner's retention policy.

## Operations

The script lock serializes reservations and event writes within one project. Never run independent writers on the same ledger. Calendar FreeBusy includes existing busy events and blackouts. A direct external calendar edit cannot participate in a script lock. Avoid simultaneous manual edits. The server checks again before inserting and sends conflicts to review. A test timeout or provider error may keep time unavailable beyond 15 minutes. The deadline is enforced by the payment timestamp. Link shutdown runs on the next trigger, then another tick checks the canceled order and location payments before release. Late funds, multiple tenders and unresolved states need Jessie. There are no automatic refunds or second charges.

Column A tracks the order, private checkout reference, receipt hash, time, deadline, verification and alert state. Column B contains submitted details as JSON. Reference photos use the existing private owner email channel. Set retention for abandoned inquiries, spreadsheet history and mailbox attachments before launch. The return page checks a random receipt for up to 24 hours, strips it from browser history and displays only status. Confirmation is on the return page, with owner mail. No additional client email is sent.

For REVIEW, stop new intake if necessary. Compare the private row against Square orders and payments, check the link is inactive and inspect the exact Calendar event before any manual action. Never release because of age alone. Reconcile funds and contact the client privately. Leave unresolved rows blocked. With intake paused and the trigger stopped, the owner can correct the private state to RELEASED only after verifying cancellation, no outstanding funds and no event, or CONFIRMED after verifying payment and the matching event. Preserve the original audit trail. Restart the trigger before resuming. Check Sent for UNCERTAIN alerts before any manual resend.

For a verified reschedule request on an integration-created event only, Jessie sets DEPOSIT_MOVE privately to a JSON object with `ref` from column A, `revision` equal to the current moves count, `fullyPaid` as a verified boolean, and `to` as a UTC ISO timestamp ending in Z. Run `moveDepositAppointment` in the editor. The function checks availability, notice, allowance and event identity. Successful moves remove the command. Clear a rejected command manually. A failed move can block both times for review. A deposit permits two changes with at least 24 hours' notice. Fully paid appointments allow one change. Both are nonrefundable. Further changes need a new deposit. Older events and certificate terms remain manual.

## Release gate

No approval implied. After successful sandbox review, generate the optional integrated versions with `--studio` and `--studio --manifest` for owner review. This includes the existing gift bundle. Keep generated files private. Preserve existing properties, validate the calendar owner, use a separate production booking sheet and explicitly confirm cleanup. The integrated build uses only the specified live location and variations, `SQUARE_LIVE_TOKEN` from private properties, hello@lovejoymarket.co and the branded site return page. It requires DEPOSIT_MODE set to `approved-live` plus `depositLive` enabled with an empty preview URL for the public UI. Verify the trigger and status page before enabling. No checkout mode is enabled in this branch. To pause new holds remove DEPOSIT_MODE and turn off depositLive. Keep reconciliation and the private ledger accessible until all holds settle.
