// ============================================================================
// nameTag.ts -- A NAME OVER A HEAD: small, and only near (every cast member's, model or stand-in).
//
// Shown from 2.5 to 9 metres from the player's camera, fading at both ends: closer it would fill the view, further it is
// clutter. Away altogether while the story has the picture (`NAMES.shown`): a name does not float in a film.
// ============================================================================
import * as THREE from 'three';

const NEAR = 2.5, FAR = 9;

/** Names shown at all (off during shots). */
export const NAMES = { shown: true };

function namePicture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 48;
  const g = canvas.getContext('2d');
  if (g) {
    g.font = '700 22px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = Math.min(250, g.measureText(text).width + 22);
    g.fillStyle = 'rgba(4, 7, 14, 0.66)';
    g.beginPath();
    g.roundRect(128 - w / 2, 6, w, 36, 10);
    g.fill();
    g.fillStyle = '#ffd77a';
    g.fillText(text, 128, 25);
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

export class NameTag {
  readonly sprite: THREE.Sprite;
  private readonly picture: THREE.CanvasTexture;
  private readonly material: THREE.SpriteMaterial;

  constructor(name: string) {
    this.picture = namePicture(name);
    this.material = new THREE.SpriteMaterial({ map: this.picture, transparent: true, depthWrite: false, opacity: 0 });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.scale.set(0.86, 0.161, 1);
    this.sprite.visible = false;
  }

  /** `away`: how far the player's camera is; `standing`: whether they are where a name helps (not running off). */
  update(away: number, standing: boolean): void {
    const show = standing && NAMES.shown ? Math.max(0, Math.min(1, (FAR - away) / 2, (away - NEAR) / 1.2)) : 0;
    this.material.opacity = show;
    this.sprite.visible = show > 0.01;
  }

  dispose(): void { this.sprite.removeFromParent(); this.picture.dispose(); this.material.dispose(); }
}
