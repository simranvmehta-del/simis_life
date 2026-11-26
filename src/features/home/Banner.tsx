import { patchSettings, useSettings } from '../../lib/hooks';
import { BlobImg } from '../../components/BlobImg';
import { EditableText } from '../../components/EditableText';
import { ImagePicker } from '../../components/Pickers';

/** Home banner (~260px, object-fit: cover) with the pixel-font caption. */
export function Banner() {
  const s = useSettings();
  return (
    <div className="banner">
      <BlobImg blob={s?.bannerImage} fallback="/covers/banner.svg" alt="Cherry blossom grove reflected in water" />
      <div className="banner-caption">
        <EditableText value={s?.bannerCaption ?? ''} ariaLabel="Banner caption" placeholder="Add a caption…" onCommit={(bannerCaption) => patchSettings({ bannerCaption })} />
      </div>
      <div className="cover-actions">
        <ImagePicker onPick={(b) => patchSettings({ bannerImage: b })} onReset={() => patchSettings({ bannerImage: undefined })} />
      </div>
    </div>
  );
}
