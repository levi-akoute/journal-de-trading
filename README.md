# Journal de trading

Un journal pour noter tes trades et **comprendre pourquoi tu gagnes ou tu perds** : forex, indices, métaux, crypto et les 99 indices synthétiques et dérivés Deriv.

Le site fonctionne sans serveur et sans inscription : il suffit de l'ouvrir dans un navigateur, sur ordinateur ou sur téléphone.

## Ce que fait l'application

- **Tableau de bord** : résultat moyen par trade, taux de réussite comparé au seuil d'équilibre, gain moyen contre perte moyenne, résultat cumulé, calendrier des gains et pertes, drawdown, frais payés.
- **Mes trades** : liste filtrable, détail de chaque trade (avec un schéma entrée / stop / objectif / sortie), modification et suppression.
- **Nouveau trade** : calcul automatique du risque, du R, du ratio et de la taille de lot pour ne risquer que 1 %, avec des alertes (lot minimum trop risqué, stop du mauvais côté, émotion qui t'a déjà coûté cher…). Capture d'écran possible (glisser-déposer ou Ctrl+V).
- **Analyse** : ce que te coûtent tes erreurs, « et si tu avais suivi ton plan ? », résultats par stratégie, émotion, marché, session, jour et actif.
- **Import** : rapport d'historique **MT5 (HTML)** et fichiers **CSV** (TradingView ou autre plateforme). Les doublons sont ignorés et chaque trade importé peut être complété en quelques secondes (stratégie, émotion, erreurs).
- **Mon compte** : capital de départ, dépôts et retraits, liste de stratégies, sauvegarde et restauration.
- **Exemple** : un journal fictif pour découvrir l'application sans rien saisir.
- **Téléphone** : barre d'onglets en bas de l'écran, trades présentés en cartes.

## Où sont les données ?

**Dans le navigateur de chaque personne**, sur son appareil (stockage IndexedDB). Rien n'est envoyé sur internet.

- Chaque ami qui ouvre le site a son propre journal ; personne ne voit les données des autres.
- Le téléphone et l'ordinateur ne sont **pas** synchronisés : ce sont deux journaux séparés.
- Si on vide les données du navigateur, le journal est effacé. Pense donc à faire **Mon compte → Télécharger une sauvegarde** de temps en temps (le même fichier permet de passer sur un autre appareil avec « Restaurer »).

## L'essayer sur ton ordinateur

Dans PowerShell, place-toi dans le dossier du projet puis lance un petit serveur web local :

```powershell
cd "C:\Users\DELL\Downloads\Nouveau dossier\journal-trading"
python -m http.server 8000
```

- `cd` : se déplacer dans le dossier du projet.
- `python -m http.server 8000` : sert les fichiers du dossier sur le port 8000.

Ouvre ensuite <http://localhost:8000> dans ton navigateur. Pour arrêter le serveur : `Ctrl+C` dans PowerShell.

(Un double-clic sur `index.html` peut aussi marcher, mais selon le navigateur la sauvegarde des données peut y être bloquée : le serveur local est plus fiable.)

## Le mettre en ligne avec GitHub Pages

1. Crée un compte sur <https://github.com>, puis un nouveau dépôt (par exemple `journal-trading`), **sans** README.
   - Dépôt **public** : GitHub Pages est gratuit, mais tout le monde peut lire et copier le code.
   - Dépôt **privé** : il faut GitHub Pro pour Pages (normalement inclus gratuitement dans le *GitHub Student Developer Pack*), ou un hébergeur comme Netlify, Vercel ou Cloudflare Pages.
2. Envoie le projet depuis PowerShell, dans le dossier `journal-trading` :

```powershell
git init
git add .
git commit -m "Première version du journal de trading"
git branch -M main
git remote add origin https://github.com/TON-PSEUDO/journal-trading.git
git push -u origin main
```

- `git init` : transforme le dossier en dépôt Git.
- `git add .` puis `git commit` : enregistre une première version de tous les fichiers.
- `git branch -M main` : nomme la branche principale `main`.
- `git remote add origin …` : relie le dossier à ton dépôt GitHub (remplace `TON-PSEUDO`).
- `git push -u origin main` : envoie les fichiers sur GitHub (la première fois, une fenêtre te demande de te connecter à GitHub).

Si Git répond « Please tell me who you are », indique ton nom et ton e-mail une fois pour toutes, puis relance `git commit` :

```powershell
git config --global user.name "Ton nom"
git config --global user.email "ton-email@exemple.com"
```

3. Sur GitHub : **Settings → Pages → Source : Deploy from a branch → main / (root) → Save**.
   Après une à deux minutes, le site est en ligne à l'adresse `https://TON-PSEUDO.github.io/journal-trading/`. C'est ce lien que tu envoies à tes amis.

## Importer un historique

- **MT5** : onglet *Historique* de la boîte à outils (Ctrl+T) → clic droit → *Rapport* → *HTML*, puis dépose le fichier dans **Importer**. Positions fermées, stops, objectifs, commissions, swaps, dépôts et retraits sont repris.
- **CSV** : le journal devine quelle colonne correspond à quoi ; tu peux corriger avant d'importer.
- Des fichiers d'exemple fictifs sont dans `exemples/` pour essayer l'import.

## Organisation des fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | La page de l'application |
| `css/style.css` | L'apparence (thème sombre et clair, version téléphone) |
| `js/catalogue.js` | Les actifs (forex, indices, métaux, crypto, 99 indices Deriv) et leurs tailles de contrat |
| `js/calculs.js` | Les calculs : résultat, risque, R, statistiques, analyse des erreurs |
| `js/stockage.js` | La sauvegarde des données (le seul fichier à changer pour passer à une base en ligne) |
| `js/import.js` | La lecture des rapports MT5 et des CSV |
| `js/exemple.js` | Le journal d'exemple |
| `js/app.js` | L'affichage et les interactions |
| `tests/tests.js` | Les tests : `node tests/tests.js` |
| `docs/maquette.html` | La maquette d'origine (pour mémoire, peut être supprimée) |

## Pour la suite

- **Vendre l'application** : ajouter des comptes utilisateurs et une base de données en ligne (par exemple Supabase), puis un paiement. Seul `js/stockage.js` est à réécrire pour la base en ligne.
- **Application installable** sur le téléphone (PWA) et fonctionnement hors connexion.
- Taille de contrat réglable pour les indices et les cryptos, qui varie selon le courtier.

## Limites connues

- Le résultat calculé des paires croisées (ex. EURGBP) et des indices hors dollar est approximatif : pour le chiffre exact, recopie le profit affiché par MT5 dans « Résultat réel » (l'import MT5 le fait automatiquement).
- Le rapport MT5 au format Excel (.xlsx) n'est pas encore lu : choisis le format HTML.
- Les sessions (Asie, Londres, New York) sont déduites de l'heure du trade et restent approximatives.

## Licence

Tous droits réservés. Le code n'est pas libre de réutilisation.
