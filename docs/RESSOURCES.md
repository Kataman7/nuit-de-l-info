# Ressources à consulter pendant la nuit

Étoiles et dates vérifiées le 3 décembre 2026 avec l'API GitHub. Titres et chaînes des vidéos vérifiés ; les vidéos n'ont pas été regardées.

## Dépôts GitHub

| Dépôt | ★ | Dernier push | Pourquoi |
|---|---|---|---|
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | 120k | 2026-12 | la base ; le dossier `examples/` est un livre de recettes |
| [pmndrs/react-three-fiber](https://github.com/pmndrs/react-three-fiber) | 34k | 2026-10 | rester en v9 stable (v10 en alpha) |
| [pmndrs/drei](https://github.com/pmndrs/drei) | 10k | 2026-11 | les briques toutes prêtes (Environment, ScrollControls, Text, Instances…) ; [doc](https://drei.docs.pmnd.rs) |
| [pmndrs/react-three-rapier](https://github.com/pmndrs/react-three-rapier) | 1,9k | 2026-10 | la physique ; le moteur a déménagé dans [dimforge/rapier](https://github.com/dimforge/rapier) |
| [pmndrs/react-postprocessing](https://github.com/pmndrs/react-postprocessing) | 1,9k | 2026-10 | bloom, grain, aberration… |
| [pmndrs/examples](https://github.com/pmndrs/examples) | 137 | 2026-11 | les démos officielles de R3F, à copier-adapter ([galerie](https://r3f.docs.pmnd.rs/getting-started/examples)) |
| [brunosimon/folio-2025](https://github.com/brunosimon/folio-2025) | 2,1k | 2026-11 | le code complet d'un portfolio primé (three 0.187, Rapier, GSAP, Vite), licence MIT |
| [basementstudio/website-2k25](https://github.com/basementstudio/website-2k25) | 273 | 2026-12 | un site primé **en React Three Fiber**, notre stack ; pas de licence : lire, ne pas copier |
| [greensock/GSAP](https://github.com/greensock/GSAP) | 32k | 2026-11 | tous les plugins gratuits ; [doc](https://gsap.com/docs/v3/) |
| [motiondivision/motion](https://github.com/motiondivision/motion) | 36k | 2026-12 | animations React ; [doc](https://motion.dev) |
| [darkroomengineering/lenis](https://github.com/darkroomengineering/lenis) | 18k | 2026-12 | défilement doux |
| [pmndrs/zustand](https://github.com/pmndrs/zustand) | 59k | 2026-12 | état partagé HTML ↔ 3D |
| [donmccurdy/glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | 2,1k | 2026-11 | compression des modèles |
| [pmndrs/ecctrl](https://github.com/pmndrs/ecctrl) | 824 | actif | contrôleur de personnage tout prêt pour Rapier |
| [terkelg/awesome-creative-coding](https://github.com/terkelg/awesome-creative-coding) | 16k | 2026-07 | la plus grande liste de ressources creative coding |

Peu maintenus, à utiliser en connaissance de cause : Leva (dernier push 2025-11, fonctionne), gltfjsx (2024-11, retiré du projet), theatre.js (2024), ogl (2025-04).

## Vidéos

1. [New portfolio - Devlog 0](https://www.youtube.com/watch?v=n_l2UfrRwwc), Bruno Simon : le début du making-of de son portfolio ([playlist complète](https://www.youtube.com/playlist?list=PL5nApUt6Z8sTZxEsEMd8x89OCKCAAfNL0)).
2. [New Areas - Portfolio - Devlog 11](https://www.youtube.com/watch?v=YtKgrEd7Ec4), Bruno Simon : bowling, circuit, confettis.
3. [Célia Lopez - ThreeJS Conference 2026](https://www.youtube.com/watch?v=6DIfBu19IR8) : conférence à la première Three.js Conf, à Paris.
4. [Three.js: Introduction to WebGPU and TSL](https://www.youtube.com/watch?v=sVz-HV2myjQ), Robot Bobby : écrire des shaders en JavaScript.
5. [Recreating Atmos 3D Website with React Three Fiber](https://www.youtube.com/watch?v=WL5zrKii5qc), Wawa Sensei : refaire un site Awwwards en R3F ([making-of d'Atmos](https://www.awwwards.com/case-study-atmos.html)).
6. [Refraction and glass effects with threejs TSL](https://www.youtube.com/watch?v=Wgz3u-6tg28), Yuri Artiukh : effet verre codé en direct.
7. [Three.js Tutorial on Shaders (beginners)](https://www.youtube.com/watch?v=C8Cuwq1eqDw), SimonDev : les bases des shaders.
8. [Shadertoy for absolute beginners](https://www.youtube.com/watch?v=u5HAYVHsasc), The Art of Code : les shaders à partir de zéro.
9. [Site of the Year's Hover Effects? JavaScript's Got You Covered](https://www.youtube.com/watch?v=QG8x_l3sGSc), Codegrid : refaire un effet primé pas à pas.
10. [GSAP vs Framer Motion for React](https://www.youtube.com/watch?v=_1QAJaC6Xwc), Olivier Larose : quand utiliser lequel.
11. [Incredible scroll-based animations with CSS-only](https://www.youtube.com/watch?v=UmzFk68Bwdk), Kevin Powell : effets de défilement sans JavaScript.

Making-of écrits, souvent plus utiles qu'une vidéo : [Bruno Simon](https://www.awwwards.com/brunos-portfolio-case-study.html), [Igloo Inc](https://www.awwwards.com/igloo-inc-case-study.html), et les articles de [Codrops](https://tympanus.net/codrops/) (voir docs/DESIGN.md).

## Outils de rétro-ingénierie (observer comment un site est fait)

- **Console du navigateur** : taper `__THREE__` donne la version de three.js utilisée par le site.
- **[Three.js DevTools](https://github.com/mrdoob/three.js/tree/dev/devtools)** (extension Chrome officielle) : arbre de la scène, objets, lumières, statistiques du moteur, en WebGL comme en WebGPU. Ne pas installer l'ancienne `three-devtools`, archivée.
- **[Needle Inspector](https://needle.tools/needle-inspector-devtools-for-threejs)** (Chrome) : scène, matériaux, shaders, appels de dessin et FPS de n'importe quel site three.js ou R3F. Consultation gratuite.
- **[Spector.js](https://github.com/BabylonJS/Spector.js)** (Chrome, Firefox) : capture une image complète, chaque appel de dessin, chaque shader, chaque texture (WebGL).
- **Wappalyzer** : détecte les bibliothèques d'un site.

## Utilitaires en ligne

- [JellyKit](https://jellykit.site) : 546 petits outils qui tournent dans le navigateur, sans envoi de fichier : compresser et convertir des images (WebP, AVIF), favicons, planches de sprites, vidéo vers GIF, générateurs CSS (ombres, dégradés). Pratique pour les livrables. Ce n'est pas un kit 3D, et aucune licence n'est affichée pour ce qu'il produit.
- [Poly Haven](https://polyhaven.com) : textures, HDRI et modèles en CC0.
