const PATHS = {
  back: 'M14.5 5.5 8 12l6.5 6.5', next: 'm9 5 7 7-7 7',
  undo: 'M8.5 5 4.5 9l4 4M5 9h9a5 5 0 0 1 0 10h-3', redo: 'm15.5 5 4 4-4 4M19 9h-9a5 5 0 0 0 0 10h3',
  compare: 'M12 4v16M9.5 6.5H6A1.5 1.5 0 0 0 4.5 8v8A1.5 1.5 0 0 0 6 17.5h3.5M14.5 6.5H18A1.5 1.5 0 0 1 19.5 8v8a1.5 1.5 0 0 1-1.5 1.5h-3.5',
  play: 'M8 5.5v13l11-6.5z',
  rotate: 'M4 9V4M4 9h5M5 9a8 8 0 1 1-.6 5', flip: 'M12 4v16M9 7 3 18h6zM15 7l6 11h-6z', reset: 'M6 6l12 12M18 6 6 18',
};
export const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>;
export const Dots = () => <svg viewBox="0 0 24 24" className="dots" aria-hidden="true"><circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" /></svg>;
