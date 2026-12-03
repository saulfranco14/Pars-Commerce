const TONES = ["#ffffff", "#e8a33d", "rgb(255 255 255 / 0.55)", "#ffd89a"];

// Evenly scattered without ever repeating a line (R2 low-discrepancy sequence).
const spread = (index: number, step: number) => (0.5 + index * step) % 1;

// Falls over the top and the sides, never over the words or the shop.
const PIECES = Array.from({ length: 52 }, (_, index) => {
  const onTop = index % 5 < 3;
  const round = index % 7 === 0;
  const size = 7 + (index % 4) * 3;
  const x = spread(index, 0.7548777);
  const y = spread(index, 0.5698403);
  return {
    id: index,
    top: onTop ? y * 10 : 10 + y * 52,
    left: onTop ? x * 97 : x < 0.5 ? x * 12 : 91 + (x - 0.5) * 14,
    width: size,
    height: round ? size : Math.round(size * 0.5),
    round,
    tone: TONES[(index * 3) % TONES.length],
    turn: (index * 47) % 360,
    duration: 0.7 + (index % 6) * 0.12,
    delay: (index % 9) * 0.05,
  };
});

/** One burst that lands and stays as decoration. */
export function OpeningConfetti() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {PIECES.map((piece) => (
        <span
          key={piece.id}
          className="animate-confetti-land absolute"
          style={{
            top: `${piece.top}%`,
            left: `${piece.left}%`,
            width: piece.width,
            height: piece.height,
            borderRadius: piece.round ? "50%" : 2,
            backgroundColor: piece.tone,
            rotate: `${piece.turn}deg`,
            animationDuration: `${piece.duration}s`,
            animationDelay: `${piece.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
