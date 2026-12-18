import React from 'react';

interface SectionImageProps {
  /** Image URL from the settings; null/undefined renders the neutral placeholder. */
  src?: string | null;
  alt: string;
  className: string;
  loading?: 'lazy' | 'eager';
  /** Material Symbols name shown on the placeholder. */
  icon?: string;
}

/** Settings-driven section image with a token-styled placeholder when no image is configured. */
export const SectionImage: React.FC<SectionImageProps> = ({
  src,
  alt,
  className,
  loading,
  icon = 'local_pharmacy',
}) => {
  if (src) {
    return <img src={src} alt={alt} className={className} loading={loading} />;
  }
  return (
    <div
      data-testid="section-image-placeholder"
      aria-hidden="true"
      className={`${className} flex items-center justify-center bg-gradient-to-br from-surface-container-low via-primary/5 to-surface-container-low text-primary`}
    >
      <span className="material-symbols-outlined text-7xl opacity-40">{icon}</span>
    </div>
  );
};

export default SectionImage;
