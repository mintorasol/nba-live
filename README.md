# CourtFrame Live Studio — Flagged Out
Version 16 — Vraies photos des stades (Style 2) — Deux styles de miniatures — Export miniature HD / Full HD — Nouveau titre YouTube — Countdown + tri — Heure du Maroc (Casablanca) — NBA, NFL et NCAAF (FBS) — Live + 5 heures automatiques, match priorities + nouveau titre YouTube + City Edition + broadcast audio. Standalone static HTML/CSS/JavaScript, prepared for GitHub and Vercel.

## Déploiement Vercel (Darija)
1. Décompresse le fichier ZIP. Crée un repository GitHub (new repository).
2. Upload **le contenu extrait**: le dossier `dist`, `vercel.json`, `README.md` et `.gitignore`. Ne pas uploader le ZIP seul.
3. Dans Vercel, Add New → Project → Import Git Repository. Choisis ton repo.
4. Laisse Root Directory à la racine du repo. Framework Preset: Other. Le fichier `vercel.json` configure le build et install sans commande, et Output Directory: `dist`.
5. Clique Deploy. Ouvre ton URL vercel.app et choisis un match.
6. Clique Open match page ou Copy OBS URL pour capturer la page du match dans OBS. Generate for YouTube ouvre le pack titre, description, tags fixes et thumbnail JPG 1280×720 ou 1920×1080.

Aucune clé API ou fichier .env n'est nécessaire pour ce code. Il consomme directement le flux public ESPN depuis le navigateur. Si ESPN limite, retarde ou interrompt le flux, les données peuvent tarder ou être indisponibles. Les exemples enregistrés ne sont pas un flux en direct.

## Multi-sports V8
- NBA, NFL et NCAAF (FBS) sont séparés par un sélecteur en haut du tableau de bord.
- Vue par défaut : direct + 5 heures à venir. Autres vues : matchs à venir (7 jours) et résultats (7 jours).
- NFL/NCAAF : scoreboard, quarts, play-by-play, actions de score, statistiques des joueurs (passing/rushing/receiving/défense selon le flux), comparaison et terrain schématique avec position du drive si disponible.
- Musique et notifications légères adaptées aux touchdowns, field goals, changements de période et fin de match; les données et la fréquence dépendent d’ESPN.
- Le générateur crée titre, description, tags et thumbnail City Edition pour la compétition sélectionnée. Logos des deux équipes + logo de compétition au centre. Si une image manque, remplacement par texte/couleurs. Lorsque les villes ne sont pas couvertes, un stade de football illustratif généré est utilisé, non présenté comme le vrai lieu du match.
- Les pourcentages de potentiel sont une estimation éditoriale basée sur les équipes et le contexte, pas sur les audiences YouTube. Les résultats finaux ne sont pas classés comme opportunités live.
- Pour les données ESPN, aucune clé n'est nécessaire. L'API publique non officielle peut changer, être en retard ou indisponible.
- NFL/NCAAF utilisent leur propre page OBS football.html?league=nfl (ou ncaaf) et le match sélectionné. Les anciennes URLs NBA restent compatibles.

## Live + 5 heures (dashboard)
- Le tableau de bord consulte les dates NBA pertinentes automatiquement, y compris autour de minuit aux États-Unis.
- Seuls les matchs en cours et les matchs dont le début prévu tombe dans les cinq prochaines heures sont affichés; les matchs terminés, annulés ou reportés sont retirés.
- Un bref délai de grâce de 30 minutes garde les matchs encore signalés pregame après l’heure prévue, en cas de retard de coup d’envoi.
- La liste et les comptes à rebours sont actualisés toutes les 30 secondes. À la sélection, la page OBS reçoit la bonne date américaine du match.
- Les données restent dépendantes de la disponibilité et de la fraîcheur du flux ESPN.

## Match priorities (dashboard)
- Compte à rebours actualisé chaque seconde à côté de l’heure prévue. À zéro, le tableau attend la confirmation du flux ESPN. Tri par défaut : matchs live, puis prochains départs; à heure identique, le meilleur score passe en premier. Option alternative : score le plus élevé. Le tri est sauvegardé localement.
- Toutes les dates/heures de début et la dernière actualisation sont affichées en heure de Casablanca (Africa/Casablanca, format 24 heures) pour les trois ligues. La règle des cinq heures, les scores de priorité, les requêtes ESPN et les pages OBS restent inchangés.
- Les matchs en cours et à venir sont classés selon un score estimatif (20–98 %), rafraîchi toutes les 30 secondes. Les rencontres terminées ne sont pas prioritaires.
- Ce score est une heuristique : attrait éditorial estimé des équipes (58 %), niveau d’après le bilan (16 %), équilibre du match (18 %) et heure ET (8 %), avec quelques bonus contextuels. Ce n’est ni une mesure de popularité réelle ni une prévision de vues YouTube.
- Cliquer sur une rencontre sélectionne le match et met à jour la prévisualisation. Le titre YouTube suit le format : Washington Wizards vs Boston Celtics | NBA Live Scoreboard & Play-by-Play.

## Audio du live (Settings → Broadcast audio)
- Musique fournie : **Yo Picasso — Verified Picasso**, en boucle, volume par défaut 15 %.
- Notifications originales, douces et courtes : panier 2/3 points, changement/fin de quart-temps et fin de match. Volume par défaut 14 %. Pas de notification à chaque faute, rebond ou lancers francs.
- Limitation anti-répétition lors des actualisations et des retours de connexion. Test effect et Preview music permettent d'écouter avant de lancer le live.
- La prévisualisation du studio est silencieuse pour éviter la duplication. Les réglages sont inclus dans Copy OBS URL. Après modification du volume ou des cases, recopie l'URL dans ta source OBS.
- Si le navigateur bloque la lecture automatique, clique une fois sur Enable match audio dans la page du match (ou dans l'interaction de la source navigateur OBS).
- Le MP3 fourni est inclus comme bande-son du live; respecte sa licence YouTube Audio Library, notamment les conditions de publication et d'attribution. Le site n'offre aucun téléchargement séparé du titre.

## Test local
Python 3 (depuis la racine du projet):
```bash
python -m http.server 8000 --directory dist
```
Ouvre http://localhost:8000. Ne pas ouvrir index.html via file://, car les modules JS et les requêtes web requièrent HTTP.

## Assets football
- `dist/stadium/football.jpg` : illustration photographique générée, stade américain générique au coucher du soleil, sans logo ni texte.
- Les logos de compétition et d’équipe sont obtenus via ESPN CDN lorsque disponibles. Vérifier les droits avant publication.

## Structure
- `dist/index.html`: studio de contrôle et génération des métadonnées.
- `dist/match.html`: page match indépendante pour OBS.
- `dist/audio.js`: lecteur audio et notifications liées aux actions récentes.
- `dist/audio/`: piste MP3 fournie et quatre signaux audio originaux.
- `dist/leagues.js`: routage ESPN, sélection de compétition et classement.
- `dist/football.html`, `dist/football.js`, `dist/football-data.js`, `dist/football.css`: affichage football.
- `dist/window.js`: fenêtre glissante de cinq heures et calendrier NBA autour de minuit.
- `dist/template.js`: sélection stable des layouts de diffusion et historique des dix derniers lives.
- `dist/countdown.js`: compte à rebours du coup d'envoi pour les pages de match.
- `dist/potential.js`: score estimatif et classement des rencontres.
- `dist/youtube.js`: City Edition, générateur de titre/description/tags et export JPEG.
- `dist/city/`: 30 arrière-plans générés, inspirés des villes NBA (illustrations, pas photographies documentaires).
- `dist/fonts/`: polices et licences Open Font License.
- `dist/samples/`: exemples ESPN enregistrés, indiqués comme tels dans le studio.

Les logos et headshots proviennent d'ESPN et de leurs ayants droit. Vérifie les droits d'utilisation avant diffusion/publication. Application indépendante, sans images vidéo ou audio du match, non affiliée à la NBA.

## YouTube live titles V11
- NBA : Golden State Warriors vs Memphis Grizzlies | NBA Live Scoreboard & Play-by-Play.
- NFL : Jacksonville Jaguars vs Pittsburgh Steelers | NFL Week 14 Live Scoreboard & Play-by-Play (semaine réelle selon le match ; si inconnue, pas de numéro inventé). Preseason et Playoffs adaptés.
- NCAAF : Alabama Crimson Tide vs Georgia Bulldogs | NCAAF Live Scoreboard & Play-by-Play.
- Les titres des matchs terminés gardent le format recap. Les titres de direct sont limités à 100 caractères. Aucun changement aux pages OBS, miniatures, musique ou statistiques.

## Thumbnail export V12
- Dans YouTube Generator, sélectionnez Thumbnail quality : HD 720p (1280×720) ou Full HD 1080p (1920×1080), puis Download thumbnail.
- La miniature est rendue directement dans la résolution choisie. Le design, les titres, les descriptions, les tags et les pages OBS sont inchangés.
- Le format JPG est optimisé automatiquement si le fichier est trop volumineux. La résolution n’est pas modifiée par cette optimisation. Le nom du fichier indique 720p ou 1080p.

## Styles miniature V13
- Style 1 (Classic) : la miniature d’origine est conservée.
- Style 2 (City Clash) : logos surdimensionnés, composition originale avec fond d’arène/cité et couleurs d’équipe, logo de compétition au centre, texte réduit.
- Sélectionnez Thumbnail style avant Generate for YouTube ou changez de style directement dans le pack généré, sans régénérer les métadonnées. Les deux styles sont disponibles en 720p et 1080p.
- Le nouveau fond NBA est une image originale générée d’une arène fictive au crépuscule, sans enseigne ni logo (`dist/stadium/basketball-clash.jpg`). Ce n’est pas la photographie du vrai lieu de la rencontre.

## Actual match venues — Style 2 (V14)
Style 2 detects the venue from the selected event/summary provided by ESPN, including neutral venues. It starts with a 27-photo, 22-venue curated Wikimedia Commons catalogue and adds eligible images from the exact venue's Wikipedia article via the Wikimedia APIs. Catalogue records contain remote image URLs and reviewed creator/license information, not bundled image binaries. The selection is stable per game and varies when multiple eligible photos are available. Use the Venue background selector to choose another photo or an illustration. The actual venue name appears on the thumbnail only when a real photo was successfully loaded. Photographs may be archival and show an earlier sponsor name or configuration. If no image is available or exportable, the original illustrative arena is used, clearly identified in the studio. The background is more visible in the real-photo layout.
CC BY, CC0 and public-domain images are preferred; CC BY-SA is opt-in by manual selection or the share-alike switch because publishing an adapted work requires compliance with that license. The generator appends the source, creator, license, and modification notice to the YouTube description. Keep these credits and verify all photo/team mark rights before publishing. Style 1, live match pages, titles, tags and the HD/Full HD JPEG option are unchanged.

## V15
Both thumbnail styles show only the league and LIVE for live events; YouTube titles, descriptions, tags and live pages remain unchanged.

## V16
Removed visible Flagged Out branding from both thumbnail styles only. All other settings and metadata are unchanged.

## V17 — Broadcast template rotation
- NBA, NFL and NCAAF match pages use 12 broadcast layouts with different panel orders and column proportions, while retaining team-based colors and all existing live data.
- A new broadcast avoids the templates used in the previous 10 broadcasts. Its layout stays the same through pregame and live play, and page reloads for the same match keep its layout.
- Studio previews do not advance the saved template history. Recent broadcasts are recorded in the browser's local storage.

## V18 — Pregame motion graphics
- Before tip-off/kickoff, the match page keeps a live countdown and ticker visible while animated, full-screen segments rotate through standings, recent results, player comparisons, team statistical edges, and availability.
- Segment order is selected per broadcast, transitions use slide/fade effects, and the same segment sequence stays stable for that game. The live scoreboard takes over when play starts; the information show can return for halftime.
- Headlines are not fabricated; this build uses the schedule and matchup data already supplied by ESPN.

## V19 — Pregame scene sizing and player matchups
- Pregame scenes use the available screen height more effectively, with larger standings, recent results, statistical comparisons, and responsive schedule items.
- NBA includes separate side-by-side season-leader matchups for points, rebounds, and assists, with player headshots and stats. NFL/NCAAF pair available player leaders by category.
- The rotation includes more distinct stat and matchup scenes while preserving the countdown, ticker, team colors, and automatic transition to live coverage.

## V20 — Recent NBA results and tomorrow's schedule
- NBA pregame also shows completed league games from the three days before the selected matchup, with both teams, final scores, and the winner's margin, in six-game scenes.
- Tomorrow's scheduled NBA matchups appear in separate scenes. Matchup-specific scenes remain the larger share of the rotation.
- The schedule is fetched one day at a time; partial feed failures are shown and retried.

## V21 — Halftime information show
- During halftime, NBA, NFL, and NCAAF keep the live scoreboard and ticker while rotating the same matchup and league-information scenes used before the game.
- Live play panels return automatically when the provider reports that the second half has resumed.

## V22 — NBA-wide standings and season leaders
- NBA pregames add Eastern and Western Conference standings, with the top teams ranked and grouped separately.
- NBA season leader scenes show the top five players for points, rebounds, and assists when ESPN's league-leader feed is available.
- “Five notable finals” uses the three-day completed-game results and ranks the five largest wins without inventing headlines or moments.
- Scene decks remain random per broadcast but never repeat a scene until the complete deck has played.

## V23 — NFL and NCAAF parity
- NFL/NCAAF pregames use adaptive player matchups, shuffled no-repeat scene decks, halftime scenes, and independent polling intervals.
- Live football layouts retain the field graphic, latest plays, player box scores, scoring summary, and team totals.
- Field-position markers use possession and yards-to-end-zone data when available, with a clear fallback when the provider has no position.
- Pregame football scenes add recent completed games and tomorrow's schedule in large, responsive cards.

## V24 — Larger live football field
- NFL/NCAAF live layouts give the field and latest plays more horizontal space.
- The field graphic, yard markers, and drive labels are larger on desktop, with a responsive height on mobile.
- `dist/football-demo.html` shows an illustrative field position and drive sequence; its data is clearly marked as demo-only.

## V25 — Combined match-priority sorting
- NBA, NFL, and NCAAF priorities default to highest score first, with the nearest scheduled start breaking ties.
- The standalone nearest-start order remains available in the sort menu.

## V26 — 24-hour upcoming schedule
- Match availability now includes a rolling next-24-hours filter for NBA, NFL, and NCAAF, alongside the existing next-7-days view.
- The 24-hour list includes games starting from now through the next 24 hours, including games across the local calendar-day boundary.
- Dashboard module URLs are versioned so browsers do not keep an older schedule filter in cache.

## V27 — Morocco local time labels
- Match start times and dashboard update timestamps use Morocco time with AM/PM labels.
- A fallback corrects browsers that apply outdated UTC+0 rules for Casablanca outside Ramadan.

## V28 — Randomized pregame and halftime designs
- NBA, NFL, and NCAAF pregame and halftime scenes cycle through distinct layouts while keeping each scene's information intact.
- Comparable team-leader cards are regrouped per broadcast: together, in pairs, or separately when data is available.
- Layout and grouping remain stable during data refreshes and change with the broadcast template or scene cycle.

## V29 — Match start-time correction
- Upcoming matchup labels and countdowns apply a one-hour earlier adjustment after the ESPN schedule was observed to be one hour later than actual tip-off.
- The correction is consistent across the dashboard, NBA match page, and NFL/NCAAF match pages. Live game status and timestamps are not adjusted.
