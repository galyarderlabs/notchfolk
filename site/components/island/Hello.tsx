'use client';

// The greeting (hello.js): Apple's "hello" on first load, the word drawn as paths, one
// file per letter, each letter appearing after the one before as if written by hand.
// The drawing is 1732x824, squashed to 0.72 of its proportion so it sits wide, with
// 16px of room round it: 352x142 in all, as in the product.

import {asset} from '@/lib/asset';

const WORD_WIDTH = 320;
const VIEW_WIDTH = 1732;
const VIEW_HEIGHT = 824;
const SQUASH = 0.72;
const PADDING = 16;
/** Where each letter's ink sits in the drawing, [x, y, width, height] in its own units. */
const LETTERS: {name: string; ink: [number, number, number, number]}[] = [
  {name: 'h', ink: [26, 32, 510, 760]},
  {name: 'e', ink: [482, 386, 387, 412]},
  {name: 'll', ink: [832, 26, 564, 758]},
  {name: 'o', ink: [1292, 394, 414, 392]},
];

export function Hello() {
  const across = WORD_WIDTH / VIEW_WIDTH;
  const wordHeight = Math.round(WORD_WIDTH * VIEW_HEIGHT / VIEW_WIDTH * SQUASH);
  return (
    <div role="img" aria-label="hello" style={{width: WORD_WIDTH + 2 * PADDING, height: wordHeight + 2 * PADDING, position: 'relative'}}>
      <div style={{position: 'absolute', left: PADDING, top: PADDING, width: WORD_WIDTH,
        height: WORD_WIDTH * VIEW_HEIGHT / VIEW_WIDTH, transform: `scaleY(${SQUASH})`, transformOrigin: '0 0'}}>
        {LETTERS.map((letter, i) => {
          const [x, y, w, h] = letter.ink;
          const url = `url(${asset(`/icons/notchfolk-hello-${letter.name}.svg`)})`;
          return (
            <span key={letter.name} aria-hidden className="notchfolk-hello-letter" style={{
              position: 'absolute', left: x * across, top: y * across, width: w * across, height: h * across,
              backgroundColor: '#fff', WebkitMaskImage: url, maskImage: url,
              WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center',
              animationDelay: `${i * 200}ms`,
            }} />
          );
        })}
      </div>
    </div>
  );
}
