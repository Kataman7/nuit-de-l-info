# Assets 3D : Blender en ligne de commande, modèles IA, compression

## Quel outil pour quel asset

| Besoin | Outil | Pourquoi |
|---|---|---|
| Objets stylisés, décors, formes géométriques, kits de pièces | **Blender headless** piloté par un script Python écrit par l'IA | précis, léger, reproductible, éclairage cuit |
| **Un** objet réel reconnaissable (un vélo précis, un casque…) | **Modèle IA** à partir d'une photo, puis nettoyage dans Blender headless | Blender sans yeux ne sait pas reproduire un produit précis ; l'IA oui, mais en brut |
| Textures, HDRI, modèles libres | [Poly Haven](https://polyhaven.com) (CC0) | aucune attribution requise |
| Interface 2D animée | CSS, GSAP, Motion | pas besoin de 3D pour tout |

Astuce qui change tout : faire **rendre une image PNG d'aperçu** par Blender, puis demander à l'IA de la regarder avant de continuer. Sans ça, elle place les formes à l'aveugle.

## Blender headless (vérifié le 3 décembre sur Blender 5.2.3 LTS, Windows)

Le script `tools/blender/bake.py` cuit l'éclairage d'une scène dans des textures, remplace les matériaux par un matériau « unlit » (`KHR_materials_unlit`, donc `MeshBasicMaterial` côté three.js) et exporte un GLB.

```bash
# Chemin Windows par défaut ; sur macOS : /Applications/Blender.app/Contents/MacOS/Blender
BLENDER="C:/Program Files/Blender Foundation/Blender 5.2/blender.exe"

# 1. Une scène Blender (ses lumières sont utilisées)
"$BLENDER" -b scene.blend --factory-startup --python-exit-code 1 -P tools/blender/bake.py -- --out public/models/scene.glb --compress meshopt

# 2. Un modèle .glb (par exemple généré par IA). Sans lumière, un soleil et un ciel sont ajoutés.
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/blender/bake.py -- --in modele.glb --out public/models/modele.glb --clean --decimate 0.5 --compress meshopt
```

Options : `--res 1024` (taille des textures cuites), `--samples 64` (16 = granuleux, **128 pour une texture propre**), `--device CPU|ONEAPI|CUDA|OPTIX|HIP` (réglé pour la session seulement), `--compress none|draco|meshopt`, `--clean` (fusionne les sommets en double, supprime les morceaux isolés), `--decimate 0.5` (garde la moitié des polygones).

Testé : scène `.blend` avec sa lumière (0,9 s au total en 256 px) et `.glb` sans lumière avec nettoyage et réduction (1,2 s). La texture cuite contient bien l'ombre portée. Estimation : environ 35 s pour un objet simple en 1024 px et 128 échantillons sur CPU.

Toujours passer `--factory-startup` (les préférences de chacun ne sont pas touchées) et `--python-exit-code 1` (une erreur Python fait échouer la commande au lieu de passer inaperçue).

### Pièges de l'API Blender 5.x (les IA se trompent souvent ici)

Chacun vérifié sur Blender 5.2.3 :

| Ancien appel (échoue) | Appel actuel |
|---|---|
| `render.engine = 'BLENDER_EEVEE_NEXT'` | `'BLENDER_EEVEE'` ou `'CYCLES'` |
| prises du Principled BSDF `Emission`, `Specular`, `Subsurface`, `Transmission`, `Clearcoat`, `Sheen` | `Emission Color`, `Specular IOR Level`, `Subsurface Weight`, `Transmission Weight`, `Coat Weight`, `Sheen Weight` |
| `node_group.inputs.new(...)` | `node_group.interface.new_socket(name=, in_out=, socket_type=)` |
| passer un dictionnaire de contexte à un opérateur | `with bpy.context.temp_override(...):` |
| `mesh.use_auto_smooth` | `bpy.ops.object.shade_smooth_by_angle(angle=...)` |
| `export_scene.obj`, `export_mesh.stl`, Collada | `wm.obj_export`, `wm.stl_export` (Collada a disparu) |
| `scene.node_tree`, `sequence_editor.sequences`, `import bgl`, `scene.eevee.use_ssr` | `scene.compositing_node_group`, `.strips`, supprimés |
| option glTF `export_colors` | `export_vertex_color` ; `export_image_format` vaut `AUTO`, `JPEG`, `WEBP` ou `NONE` |
| `uv.smart_project(angle_limit=66)` | la valeur est en **radians** : `math.radians(66)` (sinon plafonnée sans prévenir) |
| `Material.use_nodes = True` | inutile : un nouveau matériau a déjà son arbre de nœuds (avertissement, suppression prévue en 6.0) |

Après avoir appliqué un modifier « geometry nodes », un emplacement de matériau vide peut apparaître : `bpy.ops.object.material_slot_remove_unused()`. La cuisson exige un nœud Image Texture **actif** dans chaque matériau de l'objet.

### Blender MCP ?

[blender-mcp](https://github.com/ahujasid/blender-mcp) exige Blender ouvert avec l'add-on, dont le serveur exécute du Python sans authentification. Inutile pour du traitement en ligne de commande ; à éviter sur un réseau partagé.

## Modèles générés par IA : attention aux licences (dépôt public)

| Outil | Licence de la sortie (offre gratuite) | Verdict |
|---|---|---|
| [Meshy](https://www.meshy.ai) | CC BY 4.0, usage commercial permis **avec attribution** | OK, créditer « Meshy » dans le README |
| [TRELLIS.2](https://huggingface.co/spaces/microsoft/TRELLIS.2) (Microsoft, via l'espace Hugging Face) | MIT (code et poids) | OK, le plus propre ; ne tourne pas en local sans GPU NVIDIA de 24 Go |
| Hunyuan3D (Tencent) | la licence **exclut l'Union européenne**, le Royaume-Uni et la Corée du Sud | **À éviter** (nous sommes en France) |
| Tripo | pages contradictoires (CC BY 4.0 / « pas d'usage commercial en gratuit ») | non validé |
| Hyper3D Rodin | page de licence incomplète | non validé |

Chaîne hybride :
1. Générer le modèle (Meshy ou TRELLIS.2) à partir d'une photo détourée.
2. `bake.py --in modele.glb --clean --decimate 0.5` (nettoie, réduit, cuit l'éclairage).
3. Si les textures d'origine doivent être conservées plutôt que recuites : `npx gltf-transform optimize`.
4. Dans React Three Fiber : `const { scene } = useGLTF('/models/modele.glb')`.

Pièces fines et ajourées (rayons, chaîne de vélo) : point faible probable de l'IA. Modèle IA pour le cadre et roues procédurales dans Blender peut donner un meilleur résultat (non testé).

## Compression (glTF-Transform, déjà installé)

```bash
# Le réglage par défaut recommandé
npx gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 2048

# Le code cherche des meshes par leur nom (clic, animation) ? Empêcher la fusion :
npx gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --join-named false

# Voir ce que contient un fichier (poids, textures, extensions)
npx gltf-transform inspect out.glb
```

- **Meshopt** se décode bien plus vite que Draco (décodeur de 7,6 Ko contre 75 Ko) ; Draco donne parfois un fichier plus petit.
- **KTX2** (`--texture-compress ktx2`) divise la mémoire GPU par 4, mais exige l'outil `ktx` de KTX-Software (4.4 ou plus) installé à part, et un transcodeur de 260 Ko côté navigateur. Utile seulement si beaucoup de grandes textures ; sinon WebP.
- `useGLTF` charge par défaut le décodeur Draco depuis un CDN Google ; avec Meshopt, rien à télécharger.

## Crédits

Tout asset externe (modèle, texture, son, police) est listé ici avec sa source et sa licence avant la fin de la nuit.

| Asset | Source | Licence |
|---|---|---|
| | | |
