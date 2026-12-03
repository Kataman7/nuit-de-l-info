# Design : ce que font les sites primés, et comment le refaire en une nuit

Décortiqué le 3 décembre 2026 à partir des making-of des auteurs et du code public de leurs sites (observation uniquement, rien n'est copié). Sources en bas de page.

## Les 3 principes qui reviennent partout

1. **Une seule idée forte, la métaphore d'interaction.** Messenger est une petite planète qu'on parcourt à pied, le portfolio de Bruno Simon une île qu'on explore en voiture, Shader.se une caméra qui plonge dans un écran. L'idée se raconte en une phrase.
2. **Une direction artistique stricte.** Lusion (Oryzo) : une seule police pour 99 % du texte et quatre couleurs. Lando Norris : deux couleurs. La retenue rend l'unique moment spectaculaire inoubliable.
3. **Chaque action a une réponse** : un son, un mouvement, une lumière. C'est ce qui rend une interface satisfaisante, comme dans un jeu.

## 8 sites décortiqués

| Site | Prix | Ce qui le rend inoubliable | Stack observée |
|---|---|---|---|
| [Igloo Inc](https://www.igloo.inc) (Abeto) | Site of the Year 2024 | blocs de glace générés, transitions par aberration chromatique et givre, particules qui changent de couleur avec la vitesse, son lié aux particules, toute l'UI en WebGL | three.js, three-mesh-bvh, Svelte, GSAP, postprocessing |
| [Lando Norris](https://landonorris.com) (OFF+BRAND) | Site of the Year 2025 | le curseur traîne une tache liquide qui révèle un second calque (casque 3D), deux couleurs : néon #D2FF00 sur #111112 | three.js, GSAP + ScrollTrigger + SplitText, Lenis, Rive |
| [Messenger](https://messenger.abeto.co) (Abeto) | Developer Site of the Year 2025 | une planète minuscule : en marchant tout droit on en fait le tour, donc pas de murs invisibles ; contours dessinés, palette fixe ; multijoueur calme (10 joueurs, émojis) | three.js, Svelte, KTX2 + Draco, WebSocket |
| [Bruno Simon](https://bruno-simon.com) | Site of the Day + Developer Award 2026 | le portfolio est une île à parcourir en voiture, même l'UI est en 3D ; classements, succès qui débloquent des skins ; herbe en un triangle par brin, son spatial | three 0.187, Rapier, GSAP 3.15, howler, Vite, WebGPU (TSL) + repli WebGL |
| [basement.studio](https://basement.studio) | Site of the Day + Developer Award 2025 | leur vrai bureau recréé en 3D style PS2, navigation pointer-cliquer, une salle d'arcade MS-DOS d'expériences | **React Three Fiber 9, Drei 10, Rapier, uikit, Motion**, lumière cuite, KTX |
| [Oryzo](https://oryzo.ai) (Lusion) | Site of the Day + Developer Award 2026 | satire : un sous-verre en liège lancé comme un produit d'IA ; produit au centre, transitions continues, humour, un easter egg (secouer le microscope fait apparaître un tardigrade) | three.js modifié, Gaussian splats pour les accessoires seulement, GSAP + SplitText, Astro |
| [Aether 1](https://aether1.ai) (OFF+BRAND) | Site of the Day + Developer Award 2025 | défilement en boucle avec 7 points d'arrêt ; animation caméra/produit cuite dans le GLB et pilotée par le scroll ; simulation de fluide sous le curseur en masque « rayon X » ; le son pilote les particules | three.js, GSAP, Lenis ; 60 i/s sur iPhone SE (flou de profondeur simulé, bloom en texture, verre en matcap) |
| [Shader.se](https://shader.se) | Site of the Day + Developer Award 2026 | satire tech années 80 : la caméra plonge dans un écran qui affiche la scène suivante | **Next.js, React Three Fiber**, TSL/WebGPU, uikit dans la toile pour que le grain s'applique aussi à l'UI |

## Les 10 techniques à plus fort impact pour une nuit

| # | Technique | Vu chez | Avec notre stack |
|---|---|---|---|
| 1 | **Étalonnage en post-traitement** : grain + aberration chromatique + bloom, avec une bouffée d'aberration pendant les transitions | Igloo, Shader.se | `<EffectComposer multisampling={0}>` + `Noise`, `ChromaticAberration`, `Bloom mipmapBlur` (qualité haute) |
| 2 | **Produit piloté par le défilement** : mouvement de caméra et du produit cuits dans Blender | Aether 1, Oryzo | Drei `ScrollControls` + `useScroll`, `useAnimations` avec `action.time = offset * duration`, ou GSAP `ScrollTrigger` en `scrub` |
| 3 | **Masque révélé au curseur** | Lando Norris, Aether 1 | Drei `useTrailTexture` comme masque, échantillonné en coordonnées écran, basse résolution |
| 4 | **La physique comme jouet** | Bruno Simon, basement | Rapier : raquette `kinematicPosition` (`setNextKinematicTranslation`), balle `restitution={1}` + `ccd`, briques supprimées dans `onCollisionEnter`, `InstancedRigidBodies` pour en avoir beaucoup |
| 5 | **Du son sur chaque action** | Igloo, Aether 1, Bruno Simon | Web Audio ; filtre passe-bas (`BiquadFilterNode`) quand quelque chose a le focus |
| 6 | **Direction artistique stricte** | Oryzo, Lando Norris | une police, 2 à 4 couleurs, le produit au centre ; GSAP `SplitText` pour les titres, Drei `<Text>` pour le texte en 3D |
| 7 | **Matières haut de gamme pas chères** | Aether 1, basement | matcap + Fresnel, Drei `Environment` avec `Lightformer` (aucune image HDR), `ContactShadows frames={1}`, `BakeShadows` |
| 8 | **Transition d'un état à l'autre par un portail** | Shader.se | Drei `MeshPortalMaterial` (animer `blend`) ou `useFBO` ; côté HTML, Motion `layoutId` ou GSAP `Flip` |
| 9 | **Easter eggs et progression** | Oryzo, Bruno Simon | compter les impacts dans `onCollisionEnter`, débloquer un skin, l'annoncer avec un toast Motion |
| 10 | **Niveaux de qualité** | Bruno Simon, Oryzo | déjà en place : `src/lib/quality.ts` + `<Stage>` |

## Pistes pour nos deux défis

- **Casse-site** : les vrais éléments de la page deviennent les briques (position mesurée avec `getBoundingClientRect`, déplacement en `transform`, physique Rapier 2D). GSAP `Flip` remet chaque élément à sa place : le site se reconstruit. Le « fun » se joue sur les sensations : petite pause à l'impact (hit-stop), tremblement d'écran, écrasement, son, combos.
- **Caméléon** : un composant, un « profil de mise en scène » par produit (ton, palette, typo, interactions, 2D ou 3D). Le moment fort de la démo : on change de produit et la page se transforme sous les yeux (Motion `layoutId`, GSAP `Flip`, View Transitions de React 19.3).

## Diriger une IA vers un résultat qui a du caractère

- **Décrire un comportement, pas un style.** Pas « rends-le moderne », mais « la carte réagit comme un objet qu'on lance : elle garde son élan et rebondit sur le bord ».
- **Donner une référence précise de ce fichier** (« le masque au curseur de Lando Norris ») plutôt qu'un adjectif.
- **Interdire les réflexes génériques** : pas de grille bento, pas de dégradé violet, pas de cartes en verre dépoli, sauf si c'est voulu.
- **Faire exposer les valeurs dans Leva** (`?debug`), puis régler soi-même à l'œil. Le regard reste humain.
- **Exiger une vérification à l'écran** (capture ordi + mobile) avant d'accepter le résultat.

## Sources

[Igloo Inc, making-of](https://www.awwwards.com/igloo-inc-case-study.html) · [Prix Awwwards](https://www.awwwards.com/annual-awards/winners) · [OFF+BRAND sur Codrops](https://tympanus.net/codrops/2026/08/17/creativity-at-enterprise-scale-without-compromise-the-offbrand-story/) · [Messenger](https://www.commarts.com/webpicks/messenger) · [Bruno Simon, making-of](https://www.awwwards.com/brunos-portfolio-case-study.html) et [code](https://github.com/brunosimon/folio-2025) · [basement, making-of](https://basement.studio/post/new-digital-hq-pt-1) et [code](https://github.com/basementstudio/website-2k25) · [Oryzo, making-of 2](https://blog.lusion.co/oryzo-bts-part-2-7-3d-design-and-motion-graphics) et [3](https://blog.lusion.co/oryzo-bts-part-3-7-website-ux-ui-and-illustrations) · [Aether 1 sur Codrops](https://tympanus.net/codrops/2025/08/06/building-aether-1-sound-without-boundaries/) · [Shader.se sur Codrops](https://tympanus.net/codrops/2026/05/19/80s-business-tech-seamless-scene-transitions-inside-shader-ses-scroll-driven-webgpu-pipeline/) · [Ridgeline sur Codrops](https://tympanus.net/codrops/2026/07/22/building-ridgeline-engineering-a-real-time-3d-experience-in-webflow/)

Non vérifié : le fonctionnement exact du héros de Lando Norris (déduit des noms dans son code, aucun making-of ne le confirme).
