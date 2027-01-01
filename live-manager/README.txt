FLAGGED OUT V3.37 - YOUTUBE LIVE MANAGER (RDP)
=============================================
Requires Python 3.9+ on Windows. No pip packages, no extra server required.
1. Extract ALL files to one folder on one trusted RDP.
2. Google Cloud Console: create/select your project, enable YouTube Data API v3.
   Configure OAuth consent for your own account, then create OAuth client type
   Desktop app. Download the client JSON. If consent app is in Testing,
   Google can expire refresh tokens after 7 days; reconnect as necessary.
3. Start the manager and import the downloaded OAuth JSON in the dashboard.
   Alternatively double-click OPEN_SETUP_FOLDER.bat and copy the JSON into that folder
   named client_secret.json. Keep that folder private; never upload to GitHub.
4. Double-click START_LIVE_MANAGER.bat. Local browser opens at
   http://127.0.0.1:8765/live-manager.html. Click Connect YouTube, select the
   correct channel and consent. Click Refresh Active Lives manually.
5. Pick the exact live, Schedule end, choose Morocco date/time, confirm, save.
   End now is irreversible and requires a confirmation.
   For match-final mode, enter league and numeric game ID from the Flagged Out
   broadcast URL (game=...), verify displayed teams and confirm the correct
   association. Delay starts after detection of confirmed final, not estimated
   tipoff. Sports provider can report late or be unavailable; no guess is used.
6. Leave the Python programme running. You can close the browser or disconnect
   Remote Desktop (not log off or shut down). No OBS control is used.
   Only one worker per channel is recommended. Local schedule and token data
   persist across restarts in the setup folder. A late schedule (>15 minutes)
   is blocked for manual review; network errors retry up to five attempts.
7. Start with an UNLISTED test live first. Check channel name, schedule a test
   time, then verify YouTube Studio says completed. No real YouTube test was
   possible during development without your OAuth connection.

Refresh Active Lives is MANUAL. Countdown/status uses local state only.
Automatic YouTube requests occur only for explicitly scheduled End Live
or manual End Now (verify exact live and ownership, then transition complete).
Match-end mode checks SPORTS data every 30 seconds; not YouTube.
The tracker counts local YouTube calls; actual project total may be higher.
Always check Google Cloud quota. Do not share the OAuth JSON or token data.
The local programme listens only on 127.0.0.1:8765; do not expose the port.
Keep the RDP clock synchronized. Google consent may need renewal.
End Live doesn't necessarily stop OBS from sending to the ingestion endpoint.

REMOTE CONNECTION (V3.37) — no browser login on RDP
Use this same version on both computers; Python only, no additional packages.
1. Open manager on the RDP. Under Connect from personal PC, Generate pairing
   code. Copy it to your own PC. Keep the RDP browser tab open until pairing is completed.
2. Open manager on your personal PC. Import Google Desktop OAuth JSON and
   Connect YouTube normally using your trusted Google session. Do not schedule
   any ends on the PC when using it for authorization only.
3. In the PC manager, paste the pairing code in the personal PC section.
   Click Create encrypted response, confirm the channel, then copy the response.
4. Paste response in the RDP manager and click Import connection. Confirm the
   expected channel. The RDP independently refreshes and verifies the channel
   with Google before saving access. Refresh Active Lives manually.
5. Close the PC programme; keep the RDP programme running. Delete clipboard
   contents if desired. Never share pairing or response codes, and only use
   your own trusted RDP. Close the pairing tab after completing the transfer.
The response is encrypted using browser-native RSA-OAEP + AES-256-GCM and
bound to the RDP tab's private key; no internet relay, public port or server.
V3.37 pairing has no clock check or time limit. Cancel, generate a new code,
close/reload the receiving tab or successfully import to invalidate a code.
The Auto End scheduler still requires an accurate RDP clock.
The existing local token storage is reused: RDP administrators can access
the local authorization, so do not use an untrusted RDP. A testing-mode token
can still expire after seven days. To renew, reconnect on the PC and pair again
using the same OAuth client and channel. No automatic YouTube list polling.
Google may request additional security checks; remote pairing is not a
guarantee against account restrictions. Test with an unlisted stream first.

TLS / SSL certificate repair (V3.37)
The manager loads the bundled public Mozilla CA certificates from pip's
vendored certifi bundle in addition to the operating system trust store.
Certificate and hostname checks stay enabled. No pip dependency required.
If SSL still fails, run CHECK_SSL.bat on the affected machine and inspect
the output. This contacts only public endpoints and does not use OAuth tokens.
If the certificate chain remains untrusted, contact the network administrator
about proxy/antivirus inspection or Windows certificate updates. Do not turn
off certificate verification.

AUTO MATCH DETECTION (V3.37)
For Flagged Out generated titles (Away vs Home | NBA/NFL/etc Live Scoreboard),
Schedule End opens in final-result mode by default when the league is recognized.
It checks the sports schedule around the actual YouTube broadcast start, matches
exact normalized team names or abbreviations, and verifies the unique match ID
against its summary. Confirm the displayed teams before saving. When multiple
matches are found, select by date and teams; if no match or missing start time,
use the manual league and match ID fields. No fuzzy guessing or auto-arming.
This lookup uses the sports feed only; it does not add YouTube API quota calls.
Specific-time scheduling and prior safety checks remain unchanged.

V3.37 detection repair: single-day sports schedule requests use the same parameters
as the main Flagged Out dashboard. If any day fails, a candidate must be
explicitly selected; errors are visible in the detection panel. Manual fallback
accepts the entire broadcast URL (extracts league and game ID).
