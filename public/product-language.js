for (const link of document.querySelectorAll("a[hreflang][lang]")) {
  link.addEventListener("click", () => {
    const language = link.hreflang;
    if (language !== "ru" && language !== "en") return;
    if (link.origin !== location.origin) return;
    try {
      localStorage.setItem("takt-language", language);
    } catch {
      // The explicit link still works without storage, with no automatic redirect.
    }
  });
}
