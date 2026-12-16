# LoveJoy Studio · PR 5 testing and release

The website and Apps Script are separate. These instructions apply only after Jessie approves the relevant steps. Nothing here requires a new account or subscription.

## Prepare the existing project

1. Open Google Apps Script → LoveJoy Studio. Record the current deployment version and URL. Save private backup copies of Code.gs and appsscript.json.
2. In Project Settings enable “Show appsscript.json manifest file in editor”. Keep STUDIO_CALENDAR_ID and the Calendar v3 service unchanged.
3. In Editor open Code.gs. Replace the entire contents with the supplied Code.txt, then save. It already includes studio-rules.js, gift-pool.js and studio/Code.gs in that order. Do not paste them a second time.
4. Open appsscript.json. Replace its contents with the supplied appsscript.json and save. Confirm the calendar and email permissions are unchanged.
5. After approval for Google authorization, choose setupReviews in the function dropdown and click Run. Review the new Google Sheets permission carefully. The spreadsheets scope allows access to spreadsheets available to the account. This implementation uses a separate private guestbook workbook. It never reads or edits the certificate registry.
6. Open the execution log, follow the workbook link and verify sharing is Restricted. The script stores its ID in STUDIO_REVIEWS_SHEET_ID. Running setupReviews again reuses the workbook. Keep the ID private and preserve the header row and column order.
7. Run authorizeStudio. Expect “Calendar FreeBusy and email quota checks passed. No message sent.” This checks availability access and mail quota only.

## Release only with explicit approval

1. After approval for the backend update, use Deploy → Manage deployments → existing LoveJoy Market Booking Integration → pencil → Version → New version. Keep Web app, Execute as Me and Who has access Anyone. Deploy and confirm that the /exec URL is unchanged. Do not make the calendar or spreadsheet public.
2. Check the web app URL in a signed-out browser. The default response should contain ok and open arrays for 1, 3 and 6 hours. Add ?action=reviews to the URL. A fresh review sheet should return an empty reviews array. If either check fails, pause release. To roll back, edit the same deployment and select its previous version.
3. Test the draft website with the updated backend. Keep the website PR in draft until the owner separately approves publication. Recheck the real website origin after release. A local test cannot prove the production browser can read Google's redirect.

## Moderation and live checks

- New entries start Pending. In Reviews column C choose Approved for genuine, consented comments regardless of rating. Use Rejected for spam or inappropriate disclosures. Review names and public text for private details before approving. Feedback in column H is private. Never share or publish the workbook.
- The homepage loads the newest 30 approved entries on page load. Change a decision back to Pending or Rejected and refresh the page to remove an entry. Never approve a fabricated entry on a public feed. Check test moderation using an isolated test sheet or the included automated tests.
- Verify one clearly labeled test submission to hello@lovejoymarket.co using fictional contact information. Check the inbox, reply-to header, answers and attachment contents. Use a test image without personal details. Confirm that a failed request preserves answers. Never use customers as test recipients.
- Gift tests require the original IDs. Open Gift-email-maker.html locally and paste an original link. Copy the formatted message into a test email addressed only to the business inbox. Use a subject beginning TEST ONLY. Open the received message, unwrap and replay, then check the purchased duration and value and proceed to booking. Repeat for all three durations. Confirm the session and consultation, no additional deposit during the promotion, correct time choices, policy gates and upload removal. Submit one clearly marked test inquiry with two harmless test images. Check the actual attachments and reply-to in the business inbox. Do not mark any certificate used or add appointments.
- Gift-email.html is the standalone template. Replace {{GIFT_LINK}} with the original complete reveal URL only if preparing it manually. Send one individual email per certificate.
