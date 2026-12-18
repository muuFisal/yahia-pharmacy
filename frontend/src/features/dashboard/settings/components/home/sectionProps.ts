import type { LocaleInfo } from '@/hooks/useActiveLocales';
import type { ImageState } from '../../api/settings.types';
import type { SectionValues } from '../../api/home.schema';

export interface HomeSectionProps {
  value: SectionValues;
  onChange: (value: SectionValues) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  disabled: boolean;
  defaultOpen: boolean;
  hasError: boolean;
}

export interface HomeImageSectionProps extends HomeSectionProps {
  image: ImageState;
  onImageChange: (image: ImageState) => void;
}

export const HOME_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
