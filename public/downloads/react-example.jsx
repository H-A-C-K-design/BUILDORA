import { useRef } from 'react';
import { applyAnimation } from './buildora-animations.js';

export default function AnimationDemo() {
  const card = useRef(null);
  const play = () => applyAnimation(card.current, 'card-bounce', {
    duration: 850, delay: 0, iterations: 1
  });

  return (
    <main style={{ padding: 32 }}>
      <div ref={card} className="demo-card">
        <h2>Buildora Animation Preview</h2>
        <p>Press the button to replay the selected animation.</p>
      </div>
      <button onClick={play}>Play card bounce</button>
    </main>
  );
}
