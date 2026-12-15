# CourtFrame Live Studio — Flagged Out
Version 5 — City Edition + broadcast audio. Standalone static HTML/CSS/JavaScript, prepared for GitHub and Vercel.

## Déploiement Vercel (Darija)
1. Décompresse le fichier ZIP. Crée un repository GitHub (new repository).
2. Upload **le contenu extrait**: le dossier `dist`, `vercel.json`, `README.md` et `.gitignore`. Ne pas uploader le ZIP seul.
3. Dans Vercel, Add New → Project → Import Git Repository. Choisis ton repo.
4. Laisse Root Directory à la racine du repo. Framework Preset: Other. Le fichier `vercel.json` configure le build et install sans commande, et Output Directory: `dist`.
5. Clique Deploy. Ouvre ton URL vercel.app et choisis un match.
6. Clique Open match page ou Copy OBS URL pour capturer la page du match dans OBS. Generate for YouTube ouvre le pack titre, description, tags fixes et thumbnail JPG 1280×720.

Aucune clé API ou fichier .env n'est nécessaire pour ce code. Il consomme directement le flux public ESPN depuis le navigateur. Si ESPN limite, retarde ou interrompt le flux, les données peuvent tarder ou être indisponibles. Les exemples enregistrés ne sont pas un flux en direct.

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

## Structure
- `dist/index.html`: studio de contrôle et génération des métadonnées.
- `dist/match.html`: page match indépendante pour OBS.
- `dist/audio.js`: lecteur audio et notifications liées aux actions récentes.
- `dist/audio/`: piste MP3 fournie et quatre signaux audio originaux.
- `dist/youtube.js`: City Edition, générateur de titre/description/tags et export JPEG.
- `dist/city/`: 30 arrière-plans générés, inspirés des villes NBA (illustrations, pas photographies documentaires).
- `dist/fonts/`: polices et licences Open Font License.
- `dist/samples/`: exemples ESPN enregistrés, indiqués comme tels dans le studio.

Les logos et headshots proviennent d'ESPN et de leurs ayants droit. Vérifie les droits d'utilisation avant diffusion/publication. Application indépendante, sans images vidéo ou audio du match, non affiliée à la NBA.
