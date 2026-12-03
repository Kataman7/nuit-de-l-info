# Un dossier par piste

Chaque sous-équipe travaille dans **son** dossier : `src/features/<piste>/`. Exemples une fois le sujet connu :

```
src/features/national/      sujet national
src/features/casse-site/    défi Capgemini
src/features/cameleon/      défi Decathlon
```

Règles :
- Ce qui est partagé (Stage, quality, composants UI) vit dans `src/components/` et `src/lib/` : on prévient le canal avant de le modifier.
- Une scène 3D = un composant chargé en `lazy()`, posé dans `<Stage>`.
- Les modèles et textures vont dans `public/models/` et `public/textures/`, déjà optimisés (docs/ASSETS-3D.md).
