# Buildora 500 Animation Library

## Files
- `buildora-animations.css`: 500 named CSS animation classes and reusable keyframes.
- `buildora-animations.js`: registry and helper functions.
- `react-example.jsx`: React usage example.

## Quick start
Import the CSS and apply a class:

```jsx
import './buildora-animations.css';

export default function Hero() {
  return <h1 className="bld-hero-text-reveal">Buildora</h1>;
}
```

## JavaScript helper
```js
import { applyAnimation } from './buildora-animations.js';

const stop = applyAnimation(document.querySelector('.my-card'), 'card-hover-lift', {
  duration: 900,
  delay: 100,
  easing: 'cubic-bezier(.2,.8,.2,1)',
  iterations: 1
});
```

## React example
```jsx
import { useRef } from 'react';
import { applyAnimation } from './buildora-animations.js';

export function AnimatedCard() {
  const ref = useRef(null);
  return (
    <button
      ref={ref}
      onClick={() => applyAnimation(ref.current, 'card-bounce', { duration: 800 })}
    >
      Preview animation
    </button>
  );
}
```

## Important implementation note
The package provides 500 distinct named presets mapped to reusable keyframe primitives. Some advanced labels (for example, true 3D camera movement, physics simulation, particle systems, scroll pinning, and text-by-character sequencing) need dedicated GSAP, Three.js, or application-specific implementations. The CSS presets provide a working baseline effect and consistent naming, not a full custom physics/3D engine for every label.

Use `prefers-reduced-motion` support, avoid animating large surfaces continuously, and trigger scroll/interaction effects only when needed.
