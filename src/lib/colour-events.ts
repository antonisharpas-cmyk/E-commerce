/* The colour picker and the photo gallery sit in different parts of the
   product page, so picking a colour is announced as a browser event and the
   gallery swaps to that colour's photos. */

export const COLOUR_EVENT = 'pdp:colour'

export function announceColour(hex: string | null) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(COLOUR_EVENT, { detail: { hex } }))
}
