import { useEffect, useRef, useState } from 'react';

/**
 * Annonce un texte aux lecteurs d'écran quand il change, pas à l'arrivée sur
 * la page : le contenu visible vient alors d'être lu.
 */
export const Announcer = ({ text }: { text: string }) => {
  const previous = useRef(text);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (previous.current === text) return;
    previous.current = text;
    setMessage(text);
  }, [text]);
  return (
    <p role="status" className="sr-only">
      {message}
    </p>
  );
};
