# LoveJoy guestbook setup (draft; owner approval required)

The current site uses the existing Google Apps Script web app. The guestbook extends that project, not a new account or subscription.

1. Before editing the existing Apps Script project, save its current source and manifest. Confirm the running deployment matches the repository, including the existing FreeBusy date-range correction.
2. Integrate the updated studio/Code.gs with studio-rules.js and gift-pool.js exactly as in the current bundle. Update the manifest with studio/appsscript.json. The additional spreadsheets scope permits the script to create and manage the private review registry. The prior calendar and email scopes are unchanged.
3. In the Apps Script editor run setupReviews once. Review and authorize permissions. It creates a private spreadsheet and saves its ID in script properties; rerunning reuses that sheet. Do not share the sheet publicly.
4. Run authorizeStudio and confirm the previous calendar and email quota checks still pass.
5. Update the existing web app deployment to a new version, retaining its URL, execute-as-owner and public access configuration. Do not create a duplicate deployment unless necessary.
6. From a review/test page verify that GET ?action=reviews returns an empty approved list, a clearly labeled test review is stored as Pending, and the test review does not appear publicly. Approve the test, verify the response contains only the four consented public fields, then remove the test row. Test a rejected/no-consent submission and a 1-star review to ensure that every rating is handled equivalently. Test formula-like input and literal HTML to confirm they remain text. Verify duplicate requests, mobile usability, and the existing inquiry email and calendar flows before publishing.
7. In the private Reviews tab use the Moderation dropdown. Approve authentic reviews regardless of rating; reject spam, abuse, or entries exposing private information. Private feedback is never shown publicly. Do not fabricate reviews. The homepage displays the latest 30 approved, consented entries and fetches them on page load.

The frontend intentionally disables review submission when the deployed backend has not been updated. Existing bookings and email workflows are unchanged in the source, but must be regression-tested before live deployment.
