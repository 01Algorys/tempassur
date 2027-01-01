// Le paquet ringover-sdk est livré sans types : seulement ce que le panneau utilise.
declare module "ringover-sdk" {
  export default class RingoverSDK {
    constructor(options?: {
      type?: "fixed" | "relative" | "absolute"
      size?: "big" | "medium" | "small" | "auto"
      position?: { top?: string; bottom?: string; left?: string; right?: string }
      trayicon?: boolean
    })
    iframeContainer: HTMLElement
    generate(): HTMLIFrameElement | undefined
    destroy(): boolean
    toggle(visible?: boolean): boolean
    isDisplay(): boolean
    dial(numero: string): boolean
    on(evenement: string, action: (e: { data?: Record<string, unknown> }) => void): boolean
    off(): boolean
  }
}
