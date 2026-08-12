import { useEffect, useLayoutEffect } from 'react';

/**
 * useLayoutEffect on the client, useEffect on the server (where the layout variant warns).
 *
 * Anything that mutates the DOM outside React — GSAP's ScrollTrigger `pin` wraps the pinned
 * element in a `.pin-spacer` div — must clean up in the layout phase. `useEffect` cleanup is
 * passive and can run after React has already detached nodes, at which point React removes a
 * child from a parent that no longer owns it:
 *
 *   NotFoundError: Failed to execute 'removeChild' on 'Node'
 *
 * That crashes client-side navigation while a full page load looks fine.
 */
export const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;
