import { Leva } from 'leva'
import Stage from '../components/Stage'
import { debug } from '../lib/quality'
import DemoScene from './DemoScene'

export default function Hero3D() {
  return (
    <>
      <Leva hidden={!debug} collapsed />
      <Stage>
        <DemoScene />
      </Stage>
    </>
  )
}
