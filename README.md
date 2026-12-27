# Flagged Out V2
Independent broadcast studio, rebuilt visual presentation and a separate Site. V18 is not modified.

## OBS
Select NBA, NFL or NCAAF, select a scheduled/live game, choose settings, and copy the dedicated broadcast URL into OBS Browser Source at 1920×1080. Enable music manually if browser autoplay is blocked. The dashboard and output are separate pages. The demo buttons are clearly labeled and do not show live data.

## Scenes and data
Pregame: matchup, data-dependent player leaders, recent results, injury reports, statistics, league/conference standings paginated, other scores and headlines. Live: game field/court illustration, play-by-play, score breakdown, leaders, team comparisons and reported win probability. Halftime and final have dedicated desk scenes. Camera moves on a newly reported play, with no simulated player motion. The band alternates among reported scores, ESPN headlines, and matchup information; never manufactures headlines. Team colors, logo location, panel position and layout vary while the score remains readable.
The ESPN public endpoints may cache, lag, or omit data and can change without notice. Football fast mode checks scoreboard every ~3 seconds during play and summary every ~5 seconds; no claim of zero latency. News/other scores checked separately about every 90 seconds. No actual game footage: football and basketball graphics illustrate reported positions only. Standings, injury and season leaders depend on availability. Venue photographs prioritized only when source identifies a suitable licensed interior photograph; generic illustrated venue is the fallback. Verify use permissions for team marks, data, photographs and music, and include venue attribution in your video description if applicable.
## Deploy to Vercel
Import this folder as a GitHub repository; framework Other, build command node scripts/unpack-assets.cjs (see browser upload section below), no install step, output folder dist. No API credentials in the source. Dashboard: index.html. Broadcast: broadcast.html?league=nfl&game=EVENT_ID&date=YYYY-MM-DD. Sample mode sample=pre or sample=live, not genuine live data.

## V2.6
- New Flagged Out courtside / stadium broadcast with illustrated interior arena, oversized court or field, large ten-player rail for NBA and reported leader/stat rails for football. Only reported positions and stats are illustrated; the venue backdrop is fictional, not live footage.
- Match-specific pre-game scene selection; no league-wide historical or unrelated player profiles. Scene order depends on match and cycle, and refreshes preserve the current scene. Missing data stays labeled.
- Dashboard uses Africa/Casablanca time by default, with UTC+0 and UTC+1 manual options. Vercel's `api/time.js` supplies an uncached server UTC timestamp, with HTTP date fallback for static hosting. Countdown uses UTC instants, not display offsets.
- OBS/browser source remains full viewport. No change to audio.

The broadcast background uses a slow independent zoom/pan, team-tinted venue photography when available, and generic illustrated venue art as a fallback. Images behind the court use an interior-tagged venue photo when available. The camera, score, and stats are independent layers; the background animation doesn't move the scoreboard. The waiting-start label is fitted inside the clock card.

V2.7: NBA uses a camera-projected court with raised maple floor, upright stanchions, glass backboards, rims and braided nets, an uncluttered recent 24-shot view, and a dedicated event ribbon outside the court. The player rail, play-by-play and quarter scores use larger high-contrast typography. No fabricated player movement is shown.

V2.7.1: the live scene always displays the court/field in all three leagues. Legacy OBS URLs with court=0 no longer suppress the terrain. The obsolete dashboard checkbox has been removed; timeouts, halftime and postgame remain phase-specific.

V2.8: a larger score ticker and high-contrast team logos, score-leader crown (LEADS until FINAL), restrained genuine score-change accents, quick card glints, and short marker-like illustrated shot traces with reported +1/+2/+3 baskets. A missing location suppresses the trace; no player or ball tracking is inferred. The terrain replay buffer remains independent of scoreboard updates.

V2.8 also replaces the cramped desk footer with a compact high-contrast source/venue strip, improves matchup card contrast, and uses match-specific shuffled scene plans for pregame, breaks and optional final recap. The court remains present throughout active play.

V2.9: NBA-only Shot trajectory trail checkbox (enabled by default; persisted in studio, included in OBS URLs). Animated illustrated flight over the projected court; last valid shot trail stays visible until another located shot replaces it. Non-shot plays do not remove that trail. Confirmed scoring badges remain independent and transient. Actual ball movement and pass trajectories are not supplied by the data feed.

V3.0: NBA trail now uses the reporting team color, lasts at most 3 seconds, and replaces its predecessor with a new selected location. Studio choices: made only (default), all located shots, or all reported play locations (non-shot coordinates are schematic markers, not ball paths); independent On/Off switch. Technical replay buffer counters removed from match view; settings remain separate from public coverage.

Trail glow pulses gently three times within the 3-second lifetime; reduced-motion mode uses steady color.

V3.1: per-league terrain replay delay accepts a manual integer from 0 to 600 seconds, with quick presets including 30 and 60 seconds. It delays newly received field/court events (not the main score, other statistics, or live feed itself); initial historical state seeds the picture and a stalled provider may still leave no newly reported event. NBA shot camera zoom is independently switchable, enabled by default, and frames the reported shot origin and illustrated basket for both made and missed attempts. The camera animates for three seconds and returns to the full court; no coordinates, no shot zoom. Reduced-motion preference suppresses zoom. Update existing OBS source URLs using Copy OBS URL.

V3.2: the match replay queue releases each reported play with its cumulative official score, period, clock, and visible play history. Match statistics use the most recent official snapshot that is not ahead of the released play; an unavailable intermediate box score is not fabricated. Board-only score advances wait for play data; final confirmed results can reconcile. The initial load seeds match state, other match tickers remain current, and even zero delay preserves order when several events arrive in one batch. The scoring team receives a temporary points badge; NBA camera zoom is made shots only. No provider latency guarantee.

V3.3: Pregame league and conference standings, provider-reported category leaders, NFL playoffs when seeds are present, recent form, home/road splits, and season-stat comparisons. New pregame data is added without interrupting the currently displayed scene. Motion lighting uses six styles; the field alternates three camera angles between events. Demo: broadcast.html?league=nba&sample=shot&preview=1&shotZoom=1&shotTrace=1&fieldDelay=0. All actual rankings and statistics remain feed-dependent.

## V3.4 — Pregame presentation
The default Auto Random mode uses 120 distinct combinations of six clock positions, five clock treatments and four graphic frames (ticker placement fixed at the bottom since V3.6). The sequence is match-specific, goes through every combination without repeats before cycling, and stays stable during ordinary feed updates. A dedicated central countdown scene is included in Auto. The control room offers all 120 numbered styles individually; a manual selection keeps its timer/graphic arrangement across pregame scenes. The choice is saved locally and passed through `preStyle=auto` or `preStyle=0..119` in each OBS URL. Legacy URLs default to Auto. The countdown is always based on the scheduled start; these layouts do not alter live game rendering, data, or replay synchronization.

### V3.5 – Timeout show
- Original sport-specific timeout graphics with rotating current-game leader, both teams’ game leaders, match stats and context when available. Featured player panel cycles left/center/right by match and break rotation. Returns to field when reported play resumes, using the selected feed buffer.
- NBA play-by-play cards fit long descriptions in two lines. Football sample names are explicitly illustrative; real games use reported athletes and available portraits.
- Run regression tests with `for f in tests/*.mjs; do node "$f"; done`.

### V3.6 – Fixed-position ticker
Scores and headlines stay at the bottom across all 120 presentation presets for NBA, NFL and NCAAF. Only dedicated full-screen scenes or the explicit ticker-off setting suppress it. Clock and graphic layouts retain their existing variety.

### V3.7 – Clean broadcast
Removed the full-width coverage strip and reclaimed its height for the main scene in every league and match phase. Data and venue attribution stay in the scene header; feed errors and demo labeling remain visible. Scores and news remain fixed to the bottom.

### V3.8 – Sequential NBA shot trail
Three directional team-color sweeps across a 3.5-second total animation window; the ball and scoring badge represent only one reported shot. Ordered NBA replay gives located shots enough time for the sequence, and reduced-motion users retain a static trail.

### V3.9 – Full motion broadcast / OBS
The broadcast URL defaults to full motion even when an embedded browser requests reduced motion. CSS and JavaScript share the same explicit mode; generated OBS URLs use motion=full and v=39. Optionally use motion=reduce for a static presentation or motion=auto to honor the system setting.

V3.10: live event notifications on NBA, NFL and NCAAF. Cards consume the synchronized released play and official player stats, use team colors and available portraits, display for 3.9 seconds, and never replace the field. NBA: scoring, assists, defensive plays, fouls, confirmed double-/triple-double crossings and scoring runs; football: touchdowns, field goals, safeties, interceptions, fumble recoveries, sacks, and reported gains of 20+ yards. Initial historical data seeds the trackers without replaying old alerts. Missing intermediate statistics are not invented.

V3.11: NFL/NCAAF-only major-play broadcast features. Confirmed touchdown plays with known/derivable longitudinal endpoints receive a 2.1-second enlarged illustrated field replay followed by a 3.5-second scorer spotlight; missing locations skip the replay. Field goals, safeties, interceptions and fumble recoveries receive a compact-duration full-stage feature (no guessed turnover portrait). Quarter-boundary team-logo transitions occur on reported Q1/Q3 endings and Q2/Q3/Q4 clock resets. Scoreboard and bottom ticker remain in place. Any new released play/phase dismisses the feature immediately; no artificial delay added. NBA unchanged from V3.10. Test demo: broadcast.html?league=nfl&sample=feature or league=ncaaf; clearly marked simulated, not live.

V3.12: NBA live court uses two grid rows, removes the former Courtside/win-probability header and compacts the latest-event ribbon from 3.05 to 2.35 layout units, keeping player portrait, event text and player stats. The illustrated-court/non-tracking disclaimer remains on the court instead of consuming a separate strip. All leagues use presentation-only shortened domain labels (e.g. Crypto.com Arena → Crypto Arena), with neutral sports-data wording in the broadcast, ticker, and control room. The data source remains ESPN; underlying API/asset URLs, venue lookups and required photo attribution are unchanged. NFL/NCAAF field layouts are unchanged.

V3.13: YouTube metadata uses matchup-specific natural descriptions, league/team hashtags and editable, deduplicated keywords automatically selected within a conservative 500-character YouTube Tags budget (including separators and implicit quotes). Ordinary tags remain in the separate Tags field; not appended to the description. NBA/NFL/NCAAF and final-game metadata supported. Broadcast rendering unchanged.

V3.14: optional Style 4 · Arena Glow (NBA, NFL, NCAAF). Original large official team logos, team-colour contour lighting, glowing arena backdrop, compact LIVE or FINAL badge and metallic VS only; no standalone team names. 720p and 1080p JPEG export. Reusable real venue photos with credit where available; illustrative neutral exterior fallback otherwise. Styles 1–3, metadata and live broadcast remain unchanged.

V3.14 metadata: exactly three league-specific hashtags (fixed within each league) and a short editable match-keyword line in the description by user request, alongside the full separate Studio Tags field. YouTube guidance discourages ordinary tags in descriptions; the UI reminds users they can remove the line before publishing.

V3.15: stronger Arena Glow match-colour photographic grading across building, sky and ground, vivid logo halos, larger metallic VS with lightning, and expanded relevant description tags (up to 16, separate from Studio tag field). Other templates unchanged.

V3.16: contour-following dual-layer neon crest lighting, contrast and saturation refinement, matchup-aware secondary team lighting, and Flagged Out original tapered team-colour edge rails in Style 4. Other thumbnail layouts unchanged.

V3.17: Arena Glow crest sizes and positions adapt to visible logo bounds, VS fits the free space and varies vertically; new layout button reshuffles the composition and team-colour twilight grading, with one recipe preserved on resolution/venue updates. Solid corner rails replaced with individual feathered team-colour speed streaks.

V3.18: both Arena Glow crests share one exact horizontal centreline (upper, middle or lower), independent of their adaptive size. VS independently chooses one of five vertical positions; existing lighting, sky and typography are retained.

V3.19: Style 4 VS always stays at x=640 (canvas centre), with independent vertical position and safe adaptive width; crest size changes only +/- 3% from its normal fit, with fixed symmetric horizontal anchors and the shared vertical row retained.

V3.20: Arena Glow cinematic thumbnails use lower aligned adaptive crests, varied VS, original perimeter lighting and wide illustrated backgrounds. Three exact-match venue illustrations (Target Center, SoFi Stadium, Chase Center) include embedded signage and archival source credits; all other venues retain available photo or generic fallback, with no artificial venue-name overlay. Illustrations are not documentary photographs.

V3.21 — Arena Glow first expansion: four additional venue-specific AI architectural illustrations (United Center, Madison Square Garden, Lambeau Field, Michigan Stadium). Seven prepared venues total; not full league coverage. The reported match venue is matched exactly, including neutral-site games; unknown venues show an explicitly identified generic illustration by default, not raw photographs. Actual credited photos remain manually selectable. AI artworks are illustrative, not verified documentary photography. Other thumbnail styles and broadcast pages are unchanged.

V3.22 — Full home-venue Arena Glow catalog. 193 distinct architectural illustrations cover the 198 venue entries for NBA, NFL and NCAA FBS (shared stadiums are deduplicated). Assets are WebP; venue selection matches the actual reported match location with exact normalized names and known legacy aliases. City distinguishes the two same-named Memorial Stadiums. Unknown or neutral venues outside the catalog use the existing generic illustrated fallback rather than misrepresent another venue. All new illustrations are generated architectural artwork, not documentary photos; signage and architecture can differ from real venues. Original archival source credits remain where applicable. No changes to live broadcast, timing, audio, statistics or other thumbnail styles.

V3.23 — Arena Glow venue resolution fix. Recognizes venue names qualified with their known city/state (e.g. Toyota Center (Houston)), checks both summary venue and summary header, and uses the designated home team's catalogued venue when the feed explicitly confirms a non-neutral fixture but supplies no venue. An explicitly reported alternate venue takes precedence; unknown or neutral venues are never silently replaced by a home stadium. A known artwork load/render failure blocks automatic export until retry or an explicit generic-background selection. Home-venue data covers all 200 catalogued teams; artwork remains illustrative. Dashboard version label and module cache tokens updated.

V3.24 — Pregame countdown synchronization: the dashboard and same-origin broadcast preview share the verified UTC clock; standalone broadcast/OBS uses the same server-time endpoint or fresh HTTP Date fallback, with periodic resynchronization. Countdown display waits for initial clock verification attempt; if the network provides no clock, device time is the fallback. Timezone preferences affect labels only. Live game clock, replay buffer, score synchronization and thumbnails are unchanged.

## V3.24 — GitHub browser upload package
This is the same application with stadium and city image assets stored losslessly in archive parts. Upload the contents of this extracted folder to the repository root in one batch (not the ZIP itself). Preserve directory paths. On Vercel the included vercel.json runs node scripts/unpack-assets.cjs before deployment and retains dist as the output directory; no package installation is needed. The build verifies every archive and restored asset with SHA-256. For local use, execute the same Node command once before opening or testing the site. No feature, original asset bytes, or live-data behavior was changed. Existing GitHub repositories can retain old unpacked assets; the build restores/overwrites the original paths.
