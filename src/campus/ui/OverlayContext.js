import { createContext, useContext } from 'react';

// { open(name, props), close(), toast(text, { top, brief }) }
export const OverlayContext = createContext(null);
export const useOverlay = () => useContext(OverlayContext);
