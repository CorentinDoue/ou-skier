import { useLocation } from '@tanstack/react-router';
import { useEffect } from 'react';
import { pageMeta } from './seo';

/** Balise du `<head>`, créée au besoin. */
const head = (tag: string, key: string, value: string): Element => {
  const found = document.head.querySelector(`${tag}[${key}="${value}"]`);
  if (found) return found;
  const element = document.createElement(tag);
  element.setAttribute(key, value);
  return document.head.appendChild(element);
};

/** Titre, description et adresse de référence de la page affichée. */
export const usePageMeta = (): void => {
  const pathname = useLocation({ select: (location) => location.pathname });
  useEffect(() => {
    const { title, description, canonical } = pageMeta(pathname);
    document.title = title;
    head('meta', 'name', 'description').setAttribute('content', description);
    if (canonical === undefined) {
      document.head.querySelector('link[rel="canonical"]')?.remove();
      head('meta', 'name', 'robots').setAttribute('content', 'noindex');
    } else {
      head('link', 'rel', 'canonical').setAttribute('href', canonical);
      document.head.querySelector('meta[name="robots"]')?.remove();
    }
  }, [pathname]);
};
