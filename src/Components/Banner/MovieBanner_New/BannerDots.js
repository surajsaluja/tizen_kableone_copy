import React from "react";
import { AUTO_PLAY_MS } from "./BannerContainer";

const MAX_VISIBLE = 5;

function getVisibleRange(index, total) {
  if (total <= MAX_VISIBLE) {
    return { start: 0, end: total };
  }

  const half = Math.floor(MAX_VISIBLE / 2);

  let start = index - half;
  let end = index + half + 1;

  // shift right if left overflow
  if (start < 0) {
    start = 0;
    end = MAX_VISIBLE;
  }

  // shift left if right overflow
  if (end > total) {
    end = total;
    start = total - MAX_VISIBLE;
  }

  return { start, end };
}


export default function BannerDots({ index, total, paused }) {
  if (total <= 1) return null;

  const { start, end } = getVisibleRange(index, total);
  const duration = AUTO_PLAY_MS;
  const visibleDots = Array.from({ length: end - start }, (_, i) => i + start);

  return (
    <div className="banner-dots">
      {visibleDots.map(i => (
        <div key={i} className={`dot ${i === index ? "active" : "not-active"}`}>
          {i === index && (
            <div
              key={index}
              className="dot-progress"
              style={{
                animationDuration: `${duration}ms`,
                // animationPlayState: paused ? "paused" : "running"
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}
