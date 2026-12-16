const reaction = document.querySelector(".love");
reaction.addEventListener("click", () => {
  const liked = reaction.getAttribute("aria-pressed") !== "true";
  reaction.setAttribute("aria-pressed", String(liked));
  reaction.textContent = liked ? "♥" : "♡";
  if (liked && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    reaction.animate(
      [
        { transform: "scale(.9)" },
        { transform: "scale(1.25)" },
        { transform: "scale(1)" },
      ],
      { duration: 280 },
    );
  }
});
