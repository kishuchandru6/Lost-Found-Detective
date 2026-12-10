import React from 'react';

/**
 * Full-screen dark matte charcoal (#111111) background with three heavily blurred,
 * organically animated ambient color orbs anchored along the bottom edge.
 * Top ~65% remains pure #111111 for maximum foreground text legibility.
 */
export function AnimatedMeshBackground() {
  return (
    <div className="mesh-bg-root" aria-hidden="true">
      <div className="mesh-orb mesh-orb-cyan" />
      <div className="mesh-orb mesh-orb-amber" />
      <div className="mesh-orb mesh-orb-magenta" />
      <div className="mesh-top-guard" />
    </div>
  );
}
