(() => {
  const box = document.querySelector(".chat");
  if (!box) return;
  const transcript = box.querySelector(".transcript");
  const compose = box.querySelector(".compose");
  const field = compose.querySelector("input");
  const preview = box.querySelector(".quote-preview");
  const reset = box.querySelector(".clear-chat");
  const initial = transcript.cloneNode(true);
  const en = document.documentElement.lang === "en";
  const words = en
    ? {
        prefix: "Reply to ",
        reply: "Reply",
        react: "React to message",
        edit: "Edit",
        editing: "Editing: ",
        save: "Save",
      }
    : {
        prefix: "Ответ на: ",
        reply: "Ответить",
        react: "Реакция на сообщение",
        edit: "Изменить",
        editing: "Редактирование: ",
        save: "Сохранить",
      };
  const sendButton = compose.querySelector(".send-message");
  const submitLabel = sendButton.firstChild;
  const send = submitLabel.textContent;
  let replying = "",
    editing = null,
    echoTimeout = 0,
    composing = false;

  function mode(reply = "", entry = null) {
    replying = reply;
    editing = entry;
    preview.hidden = !(reply || entry);
    preview.querySelector("span").textContent = entry
      ? words.editing + entry.querySelector(".statement").textContent
      : reply
        ? words.prefix + reply
        : "";
    submitLabel.textContent = entry ? words.save : send;
  }
  function button(className, text) {
    const target = document.createElement("button");
    target.type = "button";
    target.className = className;
    target.textContent = text;
    return target;
  }
  function addControls(entry) {
    const react = button("heart", "♡");
    react.setAttribute("aria-label", words.react);
    react.setAttribute("aria-pressed", "false");
    entry.append(
      react,
      button("reply", words.reply),
      button("edit", words.edit),
    );
  }
  transcript.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    const entry = target.closest(".b");
    if (!entry) return;
    if (target.classList.contains("heart")) {
      const active = target.getAttribute("aria-pressed") !== "true";
      target.textContent = active ? "♥" : "♡";
      target.setAttribute("aria-pressed", String(active));
    } else if (target.classList.contains("reply")) {
      if (editing) field.value = "";
      mode(entry.querySelector(".statement").textContent);
      field.focus();
    } else if (target.classList.contains("edit")) {
      mode("", entry);
      field.value = entry.querySelector(".statement").textContent;
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
  });
  box.querySelector(".cancel").addEventListener("click", () => {
    if (editing) field.value = "";
    mode();
    field.focus();
  });
  function sendLocalMessage() {
    const text = field.value.trim();
    if (!text) return;
    if (editing) {
      editing.querySelector(".statement").textContent = text;
    } else {
      const entry = document.createElement("div");
      entry.className = "b me new-message";
      entry.dataset.new = "";
      if (replying) {
        const quote = document.createElement("blockquote");
        quote.className = "quote";
        quote.textContent = replying;
        entry.append(quote);
      }
      const body = document.createElement("span");
      body.className = "statement";
      body.textContent = text;
      entry.append(body);
      addControls(entry);
      transcript.append(entry);
      // Cap long demo sessions without changing the three seeded examples.
      const oldest = transcript.querySelectorAll("[data-new]");
      if (oldest.length > 30) oldest[0].remove();
      box.dataset.echo = "";
      clearTimeout(echoTimeout);
      echoTimeout = setTimeout(() => delete box.dataset.echo, 1700);
      document.dispatchEvent(new Event("cipher:pulse"));
    }
    field.value = "";
    mode();
    transcript.scrollTop = transcript.scrollHeight;
    field.focus();
  }

  // This demo is local even in a sandbox that never dispatches form submits.
  // Leave form navigation disabled and handle only deliberate UI actions.
  compose.addEventListener("submit", (event) => event.preventDefault());
  sendButton.type = "button";
  sendButton.addEventListener("click", sendLocalMessage);
  field.addEventListener("compositionstart", () => {
    composing = true;
  });
  field.addEventListener("compositionend", () => {
    composing = false;
  });
  field.addEventListener("keydown", (event) => {
    if (
      event.defaultPrevented ||
      event.key !== "Enter" ||
      composing ||
      event.isComposing ||
      event.keyCode === 229
    )
      return;
    event.preventDefault();
    if (
      !event.repeat &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey
    )
      sendLocalMessage();
  });
  reset.addEventListener("click", () => {
    transcript.replaceChildren(
      ...Array.from(initial.children, (node) => node.cloneNode(true)),
    );
    field.value = "";
    mode();
    transcript.scrollTop = 0;
    field.focus();
    clearTimeout(echoTimeout);
    delete box.dataset.echo;
    document.dispatchEvent(new Event("cipher:reset"));
  });
  box.dataset.ready = "";
  compose.hidden = false;
  reset.hidden = false;
  box.querySelector(".unavailable").hidden = true;
})();
