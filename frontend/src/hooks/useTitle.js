import { useEffect } from 'react';
import { BRAND } from '../config/brand';

export default function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${BRAND.name}` : BRAND.name;
  }, [title]);
}
