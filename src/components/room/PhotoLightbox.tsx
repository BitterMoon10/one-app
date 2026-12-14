import { useEffect, useRef } from 'react';
import { useDialogFocusTrap } from './useDialogFocusTrap';
import type { RoomAction } from './types';

type PhotoLightboxProps = {
  photo: Extract<RoomAction, 'personalPhoto' | 'catPhoto'> | null;
  onClose: () => void;
};

const PHOTO_SOURCES = {
  personalPhoto: '/images/personal-photo-1600.jpg',
  catPhoto: '/images/cat-photo-1600.jpg',
} as const;

const PhotoLightbox = ({ photo, onClose }: PhotoLightboxProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const dialogRef = useDialogFocusTrap(photo !== null, onClose);
  useEffect(() => {
    if (photo) rootRef.current?.focus({ preventScroll: true });
  }, [photo]);
  if (!photo) return null;

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        dialogRef.current = node;
      }}
      className="photo-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="照片"
      data-photo-viewer={photo}
      tabIndex={0}
      onClick={onClose}
    >
      <figure className="photo-lightbox-figure">
        <img src={PHOTO_SOURCES[photo]} alt="" />
      </figure>
    </div>
  );
};

export default PhotoLightbox;
