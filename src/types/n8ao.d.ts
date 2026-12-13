declare module "n8ao" {
  import type { Camera, Color, Scene } from "three"
  import { Pass } from "postprocessing"
  export class N8AOPostPass extends Pass {
    constructor(scene: Scene, camera: Camera, width?: number, height?: number)
    configuration: {
      aoRadius: number
      distanceFalloff: number
      intensity: number
      gammaCorrection: boolean
      halfRes: boolean
      aoSamples: number
      denoiseSamples: number
      denoiseRadius: number
      color: Color
      screenSpaceRadius: boolean
    }
    setQualityMode(mode: "Performance" | "Low" | "Medium" | "High" | "Ultra"): void
    setSize(width: number, height: number): void
  }
}
