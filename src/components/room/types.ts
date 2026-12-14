export type RoomPanelKind = 'about' | 'media' | 'works' | 'thoughts';

export type RoomAction = RoomPanelKind | 'cat' | 'lamp' | 'zoom' | 'lyrics' | 'personalPhoto' | 'catPhoto' | 'radio' | 'nextTrack' | 'blur' | 'space' | 'letter';

export type RoomActionOrigin = {
  x: number;
  y: number;
};

export type RoomChannel = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type RoomQuote = {
  type: 'movie' | 'book';
  index: number;
};

export type RoomFocusTarget = 'crt' | 'cassette' | null;

export type RoomChairPosition = {
  x: number;
  z: number;
};
