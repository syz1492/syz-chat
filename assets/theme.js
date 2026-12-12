(function () {
  "use strict";
  try {
    if (localStorage.getItem("syz_chat_theme") === "dark") {
      document.documentElement.dataset.theme = "dark";
    }
  } catch (error) {}
})();
