# GreenSkill : démonstration sur des projets open source

3 décembre 2026, Node 26.14, Windows 11, Claude Opus 5.5. Tout est rejouable avec les fichiers de ce dossier.

## En une phrase

Sur **json-server** (licence MIT, un serveur d'API factice très utilisé), GreenSkill a trouvé un parcours O(n × m) exécuté **à chaque requête** `?_embed=`. Après correction, la requête coûte **98 % de temps CPU en moins**, avec un résultat identique. La correction a coûté environ **18 Wh** en tokens (scénario médian) : elle est **remboursée après environ 23 000 requêtes**.

## 1. Repérage sur 8 projets (sans IA, 0 token)

| Projet | Fichiers de prod analysés | Alertes medium/high | Durée |
|---|---|---|---|
| axios | 83 | 9 | 189 ms |
| Chart.js | 98 | 17 | 261 ms |
| date-fns | 1 694 | 43 | 2,2 s |
| express | 7 | 0 | 43 ms |
| fastify | 36 | 3 | 119 ms |
| json-server | 10 | 4 | 41 ms |
| marked | 16 | 7 | 88 ms |
| undici | 120 | 14 | 361 ms |

Le premier passage donnait **plus de 1 000 alertes**. Les tests, les benchmarks et la doc étaient analysés, et quelques règles étaient trop larges : `Buffer.from(…)` pris pour une requête Supabase, `axios.create()` pris pour un appel réseau, `['a', 'b'].includes(x)` ou `str.indexOf('=')` pris pour un O(n²). Les règles ont été resserrées, et chaque faux positif est devenu un cas de test (`tests/fixtures/bad.tsx`). Résultat : **97 alertes** sur le code de production des 8 projets, et le jeu de tests passe toujours (29/29).

## 2. Lecture ciblée par le modèle

Le modèle ne lit que les fenêtres autour des alertes. Sur json-server, 4 alertes :

| Alerte | Décision |
|---|---|
| `service.ts:72` `dependents.includes(key)` | écartée : quelques clés seulement |
| `service.ts:76` `items.filter(…)` | écartée : un seul passage |
| `matches-where.ts` `knownOps.includes('lt')`… | écartée : liste de 10 opérateurs au plus |
| **en lisant la fenêtre de `service.ts`** | **confirmé** : `embed()` fait un `find`/`filter` sur toute la collection liée, et `Service.find` l'appelle pour **chaque** élément |

C'est le partage des rôles voulu : le script désigne la zone chaude, le modèle comprend ce qui se passe d'une fonction à l'autre.

Autres alertes examinées et écartées : axios `seen.indexOf` (chaîne de prototypes de 3 à 5 objets), marked `await` des hooks (séquentiel voulu : chaque hook reçoit le résultat du précédent), undici `deepClone` par JSON (appelé une fois, à la construction d'un pool).

## 3. Correctif (json-server `src/service.ts`)

`GET /posts?_embed=comments` : pour 1 000 posts et 10 000 commentaires, l'ancien code faisait 10 millions de comparaisons par requête. Le correctif indexe la collection liée une fois par requête (`Map`), ce qui passe de O(n × m) à O(n + m). Diff complet : [json-server-embed/service.patch](json-server-embed/service.patch).

Comportement conservé, point par point :
- relation au singulier : **le premier** élément trouvé gagne, comme `Array.prototype.find` ;
- relation au pluriel : même ordre, et **un tableau neuf par élément**, comme `filter` ;
- clé étrangère absente, `null` ou orpheline : même résultat (`undefined` ou `[]`) ;
- collection liée absente : éléments renvoyés inchangés, dans un tableau neuf.

## 4. Mesure avant / après

Requête `GET /posts?_embed=comments&_embed=user`, 1 000 posts, 10 000 commentaires, 100 auteurs, avec des cas limites (doublon d'auteur, commentaires orphelins, clés `null` ou absentes). 30 exécutions dans des processus neufs, après 3 tours de chauffe.

| Mesure | Avant | Après | Gain |
|---|---|---|---|
| Temps CPU moyen par requête | 278 ms | 5,2 ms | **−98 %** |
| Temps réel médian | 226 ms | 1,4 ms | **−99 %** |
| Pic mémoire du processus | 68 Mo | 69 Mo | ≈ 0 |
| Résultat | identique | identique | ✅ |

**Contre-épreuve** : une version volontairement fausse, où le dernier doublon gagne au lieu du premier, est **refusée** par le banc d'essai (empreintes différentes, code de sortie 1).

Rejouer :

```bash
cd .claude/skills/greenskill/demo/json-server-embed
node ../../scripts/bench.mjs avant.mjs apres.mjs --runs 30
```

Limite : la bibliothèque `inflection` est remplacée par une version simplifiée, la même des deux côtés. La vraie est plus lente, et le code d'origine l'appelait pour chaque élément : le gain réel est donc **au moins** celui mesuré.

## 5. Coût en tokens et point d'équilibre

Tokens de la démo, comptés dans le journal de session : 37 000 en entrée, 2,98 millions relus en cache et 19 600 en sortie, sur 14 appels au modèle ([tokens.json](json-server-embed/tokens.json)). Ce total inclut aussi le réglage du détecteur : c'est un **majorant** du coût d'un seul correctif.

| Scénario | Coût des tokens | Gain par requête | Remboursé après |
|---|---|---|---|
| optimiste | 1,8 Wh | 1,52 mWh | **1 169 requêtes** |
| médian | 17,7 Wh | 0,76 mWh | **23 363 requêtes** (≈ 23 jours à 1 000 requêtes par jour) |
| pessimiste | 70,9 Wh | 0,38 mWh | **186 898 requêtes** |

Hypothèses (énergie par token, puissance d'un cœur, PUE) : [../references/mesure.md](../references/mesure.md). En CO₂, l'équilibre arrive 8 fois plus tard : l'électricité des centres de données d'IA (400 gCO₂e/kWh supposés) est plus carbonée que celle d'un serveur en France (50).

## 6. Sur notre propre code (dépôt de l'équipe, `main` du 3 décembre, f235018)

- Repérage : 12 fichiers de production en 40 ms, **0 alerte** (et 0 avec les tests, `--all`).
- Lecture ciblée des seuls fichiers « chauds », ceux qui tournent à chaque image : `Stage.tsx`, `DemoScene.tsx`, `Pebbles.tsx`, `Effects.tsx`. Aucune allocation ni `setState` dans `useFrame`, rendu à la demande en `low` ou en pause et arrêté hors écran, ombre de contact calculée une seule fois hors qualité haute, billes en un seul `InstancedMesh`, physique et effets chargés à part. **Rien à corriger** : le starter applique déjà `docs/PERF.md`.
- Coût de cette vérification : 3 100 tokens de sortie et 8 400 d'entrée, mais **1,3 million de tokens relus en cache**, parce qu'elle a tourné à la fin d'une longue conversation. Soit environ 6 Wh (scénario médian), dont 90 % pour relire le contexte. Dans une session neuve, ce poste disparaît presque.
- Ce qu'on en retient : quand le code est déjà sobre, le skill le dit sans inventer de problème. À relancer avec `/greenskill-analyser --changed` sur le code du sujet national, une fois qu'il sera écrit.

## Ce que la démo montre, et ce qu'elle ne montre pas

- **Le gain grandit avec les données** : O(n × m) contre O(n + m). Avec 10 fois plus de posts et de commentaires, l'ancien code fait 100 fois plus de travail, le nouveau 10 fois plus. Le point d'équilibre arrive alors beaucoup plus tôt.
- **Le coût en tokens vient surtout du contexte relu** : 98 % des tokens sont des lectures de cache d'une longue conversation. Lancer le skill dans une **session neuve**, sur un seul dossier, coûte nettement moins cher. C'est la première piste pour rendre l'outil encore plus sobre.
- **Un correctif ne vaut que s'il tourne souvent.** json-server sert surtout en développement : à 50 requêtes `_embed` par jour, le scénario médian demande plus d'un an. Le skill doit dire « pas rentable » quand c'est le cas : c'est le sens de la colonne « Gravité = impact × fréquence » du rapport.
- Non vérifié : la suite de tests de json-server elle-même (`npm test` demande d'installer ses dépendances, ce qui n'a pas été fait). L'équivalence repose sur le banc d'essai et ses cas limites.
- Le correctif n'a pas été proposé aux mainteneurs de json-server.
