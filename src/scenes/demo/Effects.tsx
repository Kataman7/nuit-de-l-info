import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'

// Chunk séparé, chargé seulement en qualité haute. EffectComposer fusionne les effets en une seule passe.
export default function Effects() {
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.9} />
      <Vignette darkness={0.5} offset={0.3} />
    </EffectComposer>
  )
}
