import { EMBEDDED_BINARY, EMBEDDED_SPRITES } from './embedded-assets.generated';

export interface AssetSource {
  read(path: string): Promise<string>;
  readBinary(path: string): Promise<ArrayBuffer>;
}

export const embeddedAssets: AssetSource = {
  async read(path) {
    if (path !== 'animations/sprites.json') {
      throw new Error(`Unknown embedded asset: ${path}`);
    }
    return EMBEDDED_SPRITES;
  },

  async readBinary(path) {
    if (!Object.prototype.hasOwnProperty.call(EMBEDDED_BINARY, path)) {
      throw new Error(`Unknown embedded asset: ${path}`);
    }

    const decoded = atob(EMBEDDED_BINARY[path]);
    const bytes = new Uint8Array(new ArrayBuffer(decoded.length));

    for (let i = 0; i < decoded.length; i++) {
      bytes[i] = decoded.charCodeAt(i);
    }

    return bytes.buffer;
  }
};
