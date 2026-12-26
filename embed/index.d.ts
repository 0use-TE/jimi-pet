export interface JimiOptions {
  /** 显示比例，默认 0.6。 */
  size?: number;
  /** 底部留白，单位为 CSS 像素。 */
  bottom?: number;
  /** 首次出现的横向位置，0 为最左，1 为最右。 */
  position?: number;
  zIndex?: number;
  sound?: boolean;
  storage?: boolean;
  storageKey?: string;
  nonce?: string;
  onHide?: () => void;
  onDestroy?: () => void;
}
export interface JimiPet {
  readonly visible: boolean;
  readonly state: {act: string; x: number; y: number; fish: number; food: boolean; play: boolean} | null;
  openShop(view?: 'food' | 'earn'): void;
  feed(): boolean;
  say(text: string, durationMs?: number): void;
  act(name: 'pat' | 'idle' | 'walk' | 'run' | 'hop' | 'doze' | 'arch' | 'tease' | 'butterfly'): void;
  show(): void;
  hide(): void;
  destroy(): void;
}
export function mount(options?: JimiOptions): JimiPet;
export default mount;
