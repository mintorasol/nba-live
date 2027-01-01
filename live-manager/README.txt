FLAGGED OUT V3.31 - YOUTUBE LIVE MANAGER (RDP)
=============================================
Requires Python 3.9+ on Windows. No pip packages, no extra server required.
1. Extract ALL files to one folder on one trusted RDP.
2. Google Cloud Console: create/select your project, enable YouTube Data API v3.
   Configure OAuth consent for your own account, then create OAuth client type
   Desktop app. Download the client JSON. If consent app is in Testing,
   Google can expire refresh tokens after 7 days; reconnect as necessary.
3. Double-click OPEN_SETUP_FOLDER.bat. Copy downloaded JSON into that folder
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
