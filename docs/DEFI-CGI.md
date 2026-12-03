# Défi CGI : « All in sur l'expérience utilisateur »

## La Maison s'adapte toujours

Notre musée des réussites de l'Humanité doit être, comme le demande le sujet, « ouvert à toutes et tous, accessible au plus grand nombre ». Mais il n'existe pas de visiteur type : quelqu'un lit lentement, quelqu'un d'autre navigue au clavier ou rate les petits boutons.

Au casino, il y a un dicton : *la Maison gagne toujours*. Chez nous, **la Maison s'adapte toujours**. Obscura, l'IA qui projette le visiteur en 2046 dès l'entrée du musée, devient ici croupière. Elle observe *comment* vous visitez, vous distribue une main de **cartes d'accessibilité**, et vous décidez lesquelles garder. Chaque carte gardée transforme immédiatement tout le musée.

## Où la trouver et comment l'utiliser

1. Ouvrir le site : https://nuit-de-l-info-tau.vercel.app (ou en local, voir plus bas).
2. Cliquer sur le jeton **« La Maison s'adapte »**, en bas à gauche pendant toute la visite (sur téléphone : le jeton orange sur le bord droit, à hauteur de la sculpture). Il est aussi accessible au clavier avec Tab.
3. Obscura distribue 3 cartes face cachée, présentées comme des fiches d'inventaire du musée. **Retourner** une carte pour la découvrir, puis :
   - **Garder** : l'adaptation s'applique tout de suite à tout le musée ;
   - **Se coucher** : la carte est écartée, et Obscura apprend qu'elle ne vous sert pas.
4. **Nouvelle donne** : une nouvelle main, recalculée à partir de votre comportement depuis la dernière donne.
5. **Roulette de l'empathie** : la roue vous fait visiter le musée pendant 20 secondes avec une déficience visuelle simulée (vision floue, achromatopsie, vision tunnel ou cataracte). Obscura vous demande ensuite quelle carte aurait aidé ce visiteur.
6. Obscura peut aussi **venir vers vous** : quand elle détecte une gêne (par exemple plusieurs clics à côté d'un bouton), le jeton se met à pulser et une bulle propose « une carte pour vous ».

Les cartes gardées sont mémorisées dans le navigateur et réappliquées à la visite suivante. **Échap** ferme la table.

### Les 10 cartes (5 familles)

| Famille | Carte | Effet réel sur le musée |
|---|---|---|
| ♠ Lecture | 🔎 Cartel géant | textes agrandis de 25 % |
| ♠ Lecture | 📖 Lecture facile | police lisible, espacement des lettres, des mots et des lignes (dyslexie) |
| ♦ Vue | 👑 Contraste royal | contraste renforcé |
| ♦ Vue | ☀️ Pleine lumière | fond clair (les images gardent leurs couleurs) |
| ♣ Mouvement | 🐢 Visite lente | met en pause toutes les animations (branché sur la pause du site) |
| ♣ Mouvement | 🕯️ Salle calme | mode sobre : 3D en qualité basse et décor atténué (branché sur la qualité adaptative du site) |
| ♣ Mouvement | ⏳ Temps suspendu | fige le sablier du musée : les souvenirs du futur ne s'effacent plus (branché sur l'option « sans chrono » du musée) |
| ♥ Navigation | 🚪 Grandes portes | cibles cliquables d'au moins 48 px et grand curseur |
| ♥ Navigation | 🧵 Fil d'Ariane | focus clavier très visible, liens soulignés |
| ★ Écoute | 🎧 Audioguide | lecture à voix haute du texte sélectionné ou de l'élément qui a le focus |

## Les mécaniques casino retenues et ce qu'elles apportent

| Mécanique | Ce qu'elle apporte à l'utilisateur |
|---|---|
| **Main de cartes**, garder ou se coucher | Découvrir les réglages d'accessibilité un par un, au lieu d'un menu de 20 options qu'on n'ouvre jamais. Chaque choix entraîne l'IA. |
| **Cartes face cachée** | Une petite surprise qui donne envie d'essayer une adaptation qu'on n'aurait pas cherchée. |
| **Probabilités** affichées (« la Maison ne triche pas ») | L'IA est transparente : on voit pourquoi une carte est proposée et avec quelle probabilité. |
| **Combinaisons de poker** (Paire, Double paire, Quinte royale d'accessibilité = une carte de chaque famille) | Valorise l'exploration de toutes les familles d'accessibilité. |
| **Roulette** de l'empathie | Rend concrète l'expérience d'autres visiteurs, puis transforme la prise de conscience en quiz. |
| **Jetons** | Récompensent la découverte : première carte gardée +5, combinaisons +10/+25/+100, bonne réponse à la roulette +15. |

**Principe éthique :** les jetons ne débloquent jamais rien. Toutes les adaptations sont gratuites et immédiates, quel que soit le solde. Aucun argent réel, aucune mise perdue.

## Comment l'IA intervient

Obscura, la croupière, est un **bandit contextuel** qui apprend en ligne, écrit en TypeScript dans `src/features/cgi/croupier.ts`. Elle tourne entièrement dans le navigateur, sans API externe ni envoi de données.

1. **Contexte**, dans `signals.ts` : des capteurs comptent des signaux de comportement, jamais le contenu :
   - clics manqués (à moins de 24 px d'un élément cliquable) ;
   - clics de frustration (3 clics au même endroit en moins de 0,8 s) ;
   - zoom ;
   - navigation à la touche Tab ;
   - lecture attentive (page immobile pendant 10 s) ;
   - défilement très rapide ;
   - sélection de texte ;
   - réglages de l'appareil (`prefers-reduced-motion`, `prefers-contrast`).
2. **Score** : chaque carte a des affinités pondérées avec ces signaux. Les signaux sont saturés (x / (x + k)), donc un signal ne compte plus au-delà d'un certain nombre d'événements. Le score ajoute ensuite un biais de préférence appris.
3. **Décision** : les scores passent par un softmax (température 0,45) pour donner des probabilités. La main est tirée **sans remise**, ce qui garde un peu d'exploration.
4. **Apprentissage** : garder une carte augmente son biais de +0,6, se coucher le diminue de −0,6, retirer une carte en jeu le diminue de −0,3. Le biais est borné entre −2,5 et +2,5. Obscura ne propose plus spontanément une carte refusée plusieurs fois.
5. **Explication** : Obscura dit *pourquoi* elle propose une carte (« J'ai remarqué que vous avez frôlé 4 boutons sans les atteindre… »).
6. **Suggestion proactive** : quand une carte qui n'est pas en jeu dépasse un seuil de pertinence, Obscura vient la proposer.

Les tests unitaires sont dans `src/features/cgi/croupier.test.ts` (`npm test`).

## Références casino supplémentaires (bonus)

1. Page 404 sur le thème : « Rien ne va plus ! Cette salle du musée a été misée… et perdue au poker » (`public/404.html`, visible sur n'importe quelle adresse inconnue).
2. Easter egg : le **code Konami** (↑ ↑ ↓ ↓ ← → ← → B A) déclenche le « JACKPOT 2046 » (+77 jetons).
3. Bruitages de casino synthétisés en Web Audio : carte retournée, jeton, roulette, fanfare de combinaison. On peut les couper avec la case « Bruitages ».
4. Obscura en croupière (même invite « obscura › » qu'à l'entrée du musée) et son vocabulaire : « Faites vos jeux », « Les jeux sont faits, rien ne va plus ».
5. Tapis de jeu vert, dos de cartes rayés, jeton avec bord en pointillés, symboles de famille (♠ ♦ ♣ ♥ ★).
6. Les combinaisons de poker s'affichent comme un tampon d'inventaire, le même que pour un souvenir ancré. Le jeton est une vraie plaque de casino, qui tourne au survol.
7. Combinaisons de poker nommées, dont la « Quinte royale d'accessibilité ».
8. Mode aléatoire : la roulette de l'empathie tire un visiteur au hasard.

## Lancer le projet

- **En ligne :** https://nuit-de-l-info-tau.vercel.app
- **En local** (Node 22 ou plus) :

```bash
git clone https://github.com/amazing-source/nuit-de-l-info.git
cd nuit-de-l-info
npm ci
npm run dev     # http://localhost:5173
npm test        # tests d'Obscura
```

## Fichiers

```
src/features/cgi/
  cards.ts          les 10 cartes, leurs familles et leurs affinités
  croupier.ts       le moteur IA (score, softmax, tirage, apprentissage, combinaisons, explications)
  croupier.test.ts  tests unitaires du moteur
  signals.ts        capteurs de comportement (locaux, anonymes)
  effects.ts        application réelle des cartes au musée + audioguide
  store.ts          état du jeu (Zustand), mémorisé dans le navigateur
  empathie.ts       les contraintes de la roulette de l'empathie
  sound.ts          bruitages Web Audio
  MaisonCasino.tsx  l'interface (portail React, animations Motion)
  cgi.css           styles de la table et des adaptations
public/404.html     la page 404 sur le thème
```
