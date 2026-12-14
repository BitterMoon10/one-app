export const ROOM_HANDWRITING_FONT = 'Ma Shan Zheng';

const FONT_SAMPLE = '歌词手记 那是一个炎热的夏天 河水在城中缓缓流过 行人在桥下往来穿梭';
let fontRequest: Promise<void> | null = null;

/** Resolve only after the real handwriting face is available to DOM and Canvas. */
export function ensureRoomHandwritingFont() {
  if (!fontRequest) {
    fontRequest = (async () => {
      await document.fonts.load('400 42px "Ma Shan Zheng"', FONT_SAMPLE);
      await document.fonts.ready;
      if (!document.fonts.check('400 42px "Ma Shan Zheng"', FONT_SAMPLE)) {
        throw new Error('Ma Shan Zheng handwriting font failed to load');
      }
    })().catch((error) => {
      fontRequest = null;
      throw error;
    });
  }
  return fontRequest;
}
