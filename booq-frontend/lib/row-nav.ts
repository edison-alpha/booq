import type { MouseEvent } from "react";

const INTERACTIVE =
  "a,button,input,select,textarea,label,[role=checkbox],[role=menuitem],[role=combobox]";

/** Row/card click opens the detail page, but clicks on the controls inside it keep their own behaviour. */
export const openOnClick = (go: () => void) => (e: MouseEvent<HTMLElement>) => {
  if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
  go();
};
