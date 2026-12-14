import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { IMAGE_MIME_TYPES } from '../../utils/imageUtils';

interface ImageUploaderProps {
  uploading: boolean;
  onUpload: (file: File) => void;
}

export default function ImageUploader({ uploading, onUpload }: ImageUploaderProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={IMAGE_MIME_TYPES.join(',')}
        hidden
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onUpload(file);
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={uploading}
        className="mobile-button touch-target flex items-center justify-center gap-2 px-3 py-2 sm:px-4 sm:py-3 bg-blue-600/80 hover:bg-blue-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-xl text-xs sm:text-sm font-medium transition-colors"
      >
        {uploading ? (
          <span className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
        ) : <span aria-hidden>🖼️</span>}
        <span className="mobile-caption">{t(uploading ? 'home.validating' : 'home.add_image')}</span>
      </button>
    </>
  );
}
