import { TABLES } from "./game.js";
import { medalArt, medalFor } from "./medals.js";

export const hasAllMedals = profile => TABLES.every(table => profile?.medals?.includes(table));
const escape = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
let activeCelebration;

// Reuse the game's artwork and fonts; celebrations need no database writes.
export function celebrateMastery(profile) {
  if (!hasAllMedals(profile)) return;
  activeCelebration?.close();
  const dialog = document.createElement("dialog");
  dialog.className = "mastery-celebration";
  dialog.setAttribute("aria-labelledby", "mastery-title");
  dialog.setAttribute("aria-describedby", "mastery-description");
  dialog.innerHTML = `<div class="mastery-content">
    <button class="mastery-close" type="button" aria-label="Close celebration"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
    <p class="mastery-badge">ALL 12 MEDALS EARNED</p>
    <div class="mastery-trophy" aria-hidden="true">
      <svg viewBox="0 0 260 220" focusable="false"><g stroke="#30234d" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
        <path d="m36 29 5 12 13 5-13 5-5 13-5-13-13-5 13-5Z" fill="#bba2ff" stroke="none"/>
        <path d="m225 66 5 12 13 5-13 5-5 13-5-13-13-5 13-5Z" fill="#ff8cb9" stroke="none"/>
        <path d="M85 99H55v16q0 32 42 33m78-49h30v16q0 32-42 33" fill="#ffcf58"/>
        <path d="m117 149 3 35h20l3-35" fill="#efa83a"/>
        <path d="M102 181h56v18h-56Zm-11 18h78v12H91Z" fill="#7950cf"/>
        <path d="M83 87h94v34q0 44-47 44t-47-44Z" fill="#ffdb6e"/>
        <path d="M94 88Q61 68 84 49q-5-30 24-26 22-30 42-4 34-8 35 23 29 20 0 47Z" fill="#88d989"/>
        <path d="M104 89Q75 65 103 55q-3-26 21-19 22-20 35 3 23 1 14 23 22 17-8 28" fill="#bcf29e"/>
        <path d="m114 51 6 15m34-17-10 17" fill="none" stroke="#4a9f65" stroke-width="3"/>
        <ellipse cx="113" cy="80" rx="4" ry="6" fill="#30234d" stroke="none"/><ellipse cx="147" cy="80" rx="4" ry="6" fill="#30234d" stroke="none"/>
        <path d="M121 89q9 12 18 0" fill="none" stroke-width="4"/>
        <ellipse cx="101" cy="90" rx="7" ry="4" fill="#ff9faf" stroke="none"/><ellipse cx="159" cy="90" rx="7" ry="4" fill="#ff9faf" stroke="none"/>
        <path d="m130 115 6 12 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2Z" fill="#fff9df" stroke-width="3"/>
      </g></svg>
    </div>
    <h2 id="mastery-title">Lettuce celebrate!</h2>
    <p class="mastery-name">${escape(profile.nickname || "Champion")}, you're a Multiplication Master!</p>
    <p id="mastery-description">Every table mastered. Every medal yours.</p>
    <div class="mastery-medals" role="img" aria-label="All 12 times table medals earned">${TABLES.map(table => `<span title="${table} times table: ${escape(medalFor(table).name)}">${medalArt(table)}</span>`).join("")}</div>
    <div class="mastery-actions"><button class="button" type="button" data-more-confetti>More confetti!</button><button class="button secondary" type="button" data-finish-celebrating autofocus>Keep playing</button></div>
    <p class="mastery-replay-note">Your trophy is yours to celebrate again, anytime.</p>
  </div>`;
  let cleanup;
  function confetti() {
    clearTimeout(cleanup);
    dialog.querySelector(".mastery-confetti")?.remove();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pieces = document.createElement("div");
    pieces.className = "mastery-confetti";
    pieces.setAttribute("aria-hidden", "true");
    pieces.innerHTML = Array.from({ length: 80 }, (_, index) => `<i style="--x:${Math.random() * 100}%;--drift:${(Math.random() - .5) * 240}px;--delay:${Math.random() * .9}s;--fall:${2.4 + Math.random() * 1.2}s;--colour:${["#7950cf", "#ffcc47", "#55c9a1", "#ff78a8", "#59b8ef"][index % 5]}"></i>`).join("");
    dialog.append(pieces);
    cleanup = setTimeout(() => pieces.remove(), 5000);
  }
  dialog.querySelector("[data-more-confetti]").addEventListener("click", confetti);
  dialog.querySelector("[data-finish-celebrating]").addEventListener("click", () => dialog.close());
  dialog.querySelector(".mastery-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    clearTimeout(cleanup);
    dialog.remove();
    if (activeCelebration === dialog) activeCelebration = null;
  }, { once: true });
  document.body.append(dialog);
  activeCelebration = dialog;
  dialog.showModal();
  confetti();
}
