/** The site's own solid icons, on a 24 grid. They take the colour of the text. */
const Svg = ({ d, box = "0 0 24 24", evenOdd }: { d: string; box?: string; evenOdd?: boolean }) => (
  <svg viewBox={box} aria-hidden="true">
    <path d={d} fill="currentColor" fillRule={evenOdd ? "evenodd" : undefined} />
  </svg>
);

export const IconPrev = () => <Svg d="M17 2 5 12l12 10z" />;
export const IconNext = () => <Svg d="m7 2 12 10L7 22z" />;
export const IconCommands = () => <Svg d="M9 5h6v5H9zM9 14h6v5H9z" />;
export const IconOut = () => <Svg d="M6 3h15v15h-5V11.6L6.5 21 3 17.5 12.4 8H6z" />;
export const IconClose = () => <Svg d="M5.5 2 12 8.5 18.5 2 22 5.5 15.5 12 22 18.5 18.5 22 12 15.5 5.5 22 2 18.5 8.5 12 2 5.5z" />;
export const IconDay = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="3" />
    <path d="M12 2a10 10 0 0 1 0 20z" fill="currentColor" />
  </svg>
);
export const IconTape = () => (
  <Svg
    box="0 0 46 30"
    evenOdd
    d="M0 0h46v30H0zM5 5v15h36V5zm9 3.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm18 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM20 9h6v7h-6zM12 24h22v3H12z"
  />
);
