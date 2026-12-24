# Flagged Out V2
Independent broadcast studio, rebuilt visual presentation and a separate Site. V18 is not modified.

## OBS
Select NBA, NFL or NCAAF, select a scheduled/live game, choose settings, and copy the dedicated broadcast URL into OBS Browser Source at 1920×1080. Enable music manually if browser autoplay is blocked. The dashboard and output are separate pages. The demo buttons are clearly labeled and do not show live data.

## Scenes and data
Pregame: matchup, data-dependent player leaders, recent results, injury reports, statistics, league/conference standings paginated, other scores and headlines. Live: game field/court illustration, play-by-play, score breakdown, leaders, team comparisons and reported win probability. Halftime and final have dedicated desk scenes. Camera moves on a newly reported play, with no simulated player motion. The band alternates among reported scores, ESPN headlines, and matchup information; never manufactures headlines. Team colors, logo location, panel position and layout vary while the score remains readable.
The ESPN public endpoints may cache, lag, or omit data and can change without notice. Football fast mode checks scoreboard every ~3 seconds during play and summary every ~5 seconds; no claim of zero latency. News/other scores checked separately about every 90 seconds. No actual game footage: football and basketball graphics illustrate reported positions only. Standings, injury and season leaders depend on availability. Venue photographs prioritized only when source identifies a suitable licensed interior photograph; generic illustrated venue is the fallback. Verify use permissions for team marks, data, photographs and music, and include venue attribution in your video description if applicable.
## Deploy to Vercel
Import this folder as a GitHub repository; framework Other, no build or install step, output folder dist. No API credentials in the source. Dashboard: index.html. Broadcast: broadcast.html?league=nfl&game=EVENT_ID&date=YYYY-MM-DD. Sample mode sample=pre or sample=live, not genuine live data.
