(function () {
  "use strict";
  try {
    const theme = localStorage.getItem("syz_chat_theme");
    const localPreview =
      ["localhost", "127.0.0.1"].includes(location.hostname) &&
      new URLSearchParams(location.search).get("emperor") === "1";
    if (localPreview) {
      document.documentElement.dataset.theme = "emperor";
    } else if (theme === "dark" || theme === "emperor") {
      document.documentElement.dataset.theme = theme;
    }
  } catch (error) {}
})();
