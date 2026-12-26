import type { CSSProperties } from "react";

const COLORS = ["#ffb938", "#ff9db8", "#4322cf", "#b9a5ff", "#86c8ff"];
const HEIGHTS = [1, 0.84, 0.94, 0.76, 0.9, 0.8, 0.97];

/** One spine for every book in the goal. Finished books are filled in. */
export function BookSpines({ done, goal }: { done: number; goal: number }) {
  return (
    <div className="spines" aria-hidden="true">
      {Array.from({ length: Math.max(goal, done) }, (_, i) => (
        <i key={i} className={i < done ? "is-done" : ""} style={{ "--own": COLORS[i % COLORS.length], "--h": HEIGHTS[i % HEIGHTS.length] } as CSSProperties} />
      ))}
    </div>
  );
}
