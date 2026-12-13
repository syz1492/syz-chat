(function () {
  "use strict";

  function restore(stage) {
    if (!stage) return;
    const content = stage.parentElement;
    if (!content) return;
    const head = stage.querySelector(".message-head");
    const body = stage.querySelector(".message-body");
    if (head) content.insertBefore(head, stage);
    if (body) content.insertBefore(body, stage);
    stage.remove();
    const article = content.closest(".message");
    if (article) article.classList.remove("emperor-message");
  }

  function refresh() {
    document.querySelectorAll(".emperor-dragon-stage").forEach(restore);
    document.querySelectorAll(".emperor-dragon-bubble").forEach((bubble) => {
      const body = bubble.querySelector(".message-body");
      if (body) bubble.replaceWith(body);
      else bubble.remove();
    });
    document.querySelectorAll(".emperor-dragon-lane, .emperor-dragon-photo").forEach((node) => node.remove());
  }

  window.EmperorTheme = {
    decorate: function () {},
    remove: function () {},
    refresh,
    isEmperor: function () {
      return document.documentElement.dataset.theme === "emperor";
    },
  };
})();
