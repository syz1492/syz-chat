(function () {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const cfg = window.CHAT_CONFIG || {};
  const configured =
    typeof cfg.supabaseUrl === "string" &&
    cfg.supabaseUrl.startsWith("https://") &&
    !cfg.supabaseUrl.includes("YOUR_PROJECT") &&
    typeof cfg.supabaseKey === "string" &&
    cfg.supabaseKey.length > 20 &&
    !cfg.supabaseKey.includes("YOUR_");

  const configScreen = $("#config-screen");
  const authScreen = $("#auth-screen");
  const passwordScreen = $("#password-screen");
  const authError = $("#auth-error");
  const loginMessage = $("#login-message");
  const registerError = $("#register-error");
  const registerMessage = $("#register-message");
  const passwordError = $("#password-error");
  const passwordKicker = $("#password-kicker");
  const passwordTitle = $("#password-title");
  const passwordCopy = $("#password-copy");
  const loginForm = $("#login-form");
  const registerForm = $("#register-form");
  const passwordForm = $("#password-form");
  const authTabs = $("#auth-tabs");
  const tabLogin = $("#tab-login");
  const tabRegister = $("#tab-register");
  const authCopy = $("#auth-copy");
  const authFootnote = $("#auth-footnote");
  const captchaCanvas = $("#captcha-canvas");
  const captchaInput = $("#captcha-input");
  const captchaRefresh = $("#captcha-refresh");
  const allowSignup = cfg.allowSignup === true;
  const userArea = $("#chat-user");
  const userName = $("#chat-user-name");
  const adminLink = $("#chat-admin-link");
  const logoutButton = $("#chat-logout");
  const messageList = $("#message-list");
  const composer = $("#composer");
  const input = $("#message-input");
  const sendButton = $("#send-button");
  const charCount = $("#char-count");
  const imageButton = $("#image-button");
  const imageInput = $("#image-input");
  const imagePreview = $("#image-preview");
  const imagePreviewImg = $("#image-preview-img");
  const imagePreviewRemove = $("#image-preview-remove");
  const frozenBanner = $("#frozen-banner");
  const memberCount = $("#member-count");
  const onlineCount = $("#online-count");
  const onlineList = $("#online-list");
  const connectionStatus = $("#connection-status");
  const loadOlderButton = $("#load-older");
  const jumpLatestButton = $("#jump-latest");
  const settingsButton = $("#chat-settings");
  const settingsScreen = $("#settings-screen");
  const settingsClose = $("#settings-close");
  const changePasswordForm = $("#change-password-form");
  const changePasswordOld = $("#change-password-old");
  const changePasswordError = $("#change-password-error");
  const changePasswordMessage = $("#change-password-message");
  const loginForgot = $("#login-forgot");
  const settingsForgot = $("#settings-forgot");
  const themeSelect = $("#setting-theme");
  const emperorOption = $("#theme-emperor-option");
  const soundToggle = $("#setting-sound");
  const notifyToggle = $("#setting-notify");
  const adminPresenceRow = $("#admin-presence-row");
  const adminVisibleToggle = $("#setting-admin-visible");
  const adminPresence = $("#admin-presence");
  const vipViewerStatus = $("#vip-viewer-status");
  const signoutAllButton = $("#signout-all");
  const gamesButton = $("#open-games");
  const commandsButton = $("#open-commands");
  const commandsModal = $("#commands-modal");
  const commandsClose = $("#commands-close");
  const redeemButton = $("#open-redeem");
  const redeemModal = $("#redeem-modal");
  const redeemClose = $("#redeem-close");
  const redeemList = $("#redeem-list");
  const redeemSummary = $("#redeem-summary");
  const redeemNote = $("#redeem-note");
  const announcementButton = $("#open-announcement");
  const announcementModal = $("#announcement-modal");
  const announcementClose = $("#announcement-close");
  const announcementTitle = $("#announcement-title");
  const announcementMeta = $("#announcement-meta");
  const announcementView = $("#announcement-view");
  const announcementContent = $("#announcement-content");
  const announcementEditButton = $("#announcement-edit-button");
  const announcementForm = $("#announcement-form");
  const announcementTitleInput = $("#announcement-title-input");
  const announcementContentInput = $("#announcement-content-input");
  const announcementError = $("#announcement-error");
  const announcementCancel = $("#announcement-cancel");
  const vipViewerModal = $("#vip-viewer-modal");
  const vipViewerClose = $("#vip-viewer-close");
  const vipViewerRedeem = $("#vip-viewer-redeem");
  const roomTitle = $("#room-title");
  const roomSelect = $("#room-select");
  const roomList = $("#room-list");
  const roomMeta = $("#room-meta");
  const chatSearch = $("#chat-search");
  const createRoomButton = $("#open-create-room");
  const roomSettingsButton = $("#open-room-settings");
  const createRoomModal = $("#create-room-modal");
  const createRoomClose = $("#create-room-close");
  const createRoomForm = $("#create-room-form");
  const createRoomError = $("#create-room-error");
  const roomTypeOptions = $("#room-type-options");
  const adminRoomNote = $("#admin-room-note");
  const paidCodeWrap = $("#paid-code-wrap");
  const roomSettingsModal = $("#room-settings-modal");
  const roomSettingsClose = $("#room-settings-close");
  const roomSettingsMeta = $("#room-settings-meta");
  const roomMembersList = $("#room-members-list");
  const inviteForm = $("#invite-form");
  const inviteUsername = $("#invite-username");
  const inviteHint = $("#invite-hint");
  const inviteLinkBox = $("#invite-link-box");
  const inviteLink = $("#invite-link");
  const createInviteLink = $("#create-invite-link");
  const pendingWrap = $("#pending-wrap");
  const pendingList = $("#pending-list");
  const roomCodeBox = $("#room-code-box");
  const capacityBox = $("#capacity-box");
  const capacityForm = $("#capacity-form");
  const capacityCode = $("#capacity-code");
  const renewBox = $("#renew-box");
  const renewForm = $("#renew-form");
  const renewCode = $("#renew-code");
  const leaveRoomButton = $("#leave-room");
  const dissolveRoomButton = $("#dissolve-room");
  const toast = $("#chat-toast");

  let client = null;
  let currentUser = null;
  let currentProfile = null;
  let profiles = new Map();
  let messageIds = new Set();
  let channel = null;
  let lastSentAt = 0;
  let toastTimer = 0;
  let entering = false;
  let oldestCreatedAt = null;
  let loadingOlder = false;
  let unreadCount = 0;
  let audioContext = null;
  let presenceUsers = [];
  let lastCommandAt = 0;
  let rooms = [];
  let currentRoom = null;
  let roomExpiryTimer = 0;
  let roomPollTimer = 0;
  let roomSwitching = false;
  let unreadRooms = new Set();
  let pendingRooms = new Set();
  let myCodes = [];
  let announcement = null;
  let announcementLoadError = "";
  let announcementEditing = false;
  let pendingImage = null;
  let imagePreviewUrl = "";
  let imageUploading = false;
  let lastCleanupAt = 0;
  const lastReadWrite = new Map();
  let expiryWarnedRoom = "";
  let captchaCode = "";
  let adminVisible = storageGet("syz_chat_admin_visible") !== "0";
  let freezeTimer = 0;
  const pageTitle = document.title || "SYZ Chat";

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (error) { return null; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (error) {}
  }

  let soundEnabled = storageGet("syz_chat_sound") === "1";
  let notifyEnabled = storageGet("syz_chat_notify") === "1";
  const localEmperorPreview =
    ["localhost", "127.0.0.1"].includes(location.hostname) &&
    (new URLSearchParams(location.search).get("emperor") === "1" ||
      storageGet("syz_chat_theme") === "emperor");
  let themePreference = storageGet("syz_chat_theme") || (localEmperorPreview ? "emperor" : "light");
  if (!["light", "dark", "emperor"].includes(themePreference)) themePreference = "light";

  function emperorUnlocked() {
    return localEmperorPreview || Boolean(currentProfile && currentProfile.emperor_theme);
  }

  function activeTheme() {
    if (themePreference === "emperor" && !emperorUnlocked()) return "dark";
    return themePreference;
  }

  function syncEmperorMessages() {
    document.querySelectorAll(".message[data-id]").forEach((article) => {
      const profile = profiles.get(article.dataset.userId);
      const vip = Boolean(profile && profile.emperor_theme);
      const previewMine = localEmperorPreview && article.classList.contains("mine");
      article.dataset.emperorMessage = (vip || previewMine) ? "1" : "0";
    });
  }

  function applyTheme() {
    const theme = activeTheme();
    document.documentElement.dataset.theme = theme === "light" ? "" : theme;
    if (themeSelect) {
      if (emperorOption) {
        emperorOption.disabled = !emperorUnlocked();
        emperorOption.textContent = emperorUnlocked()
          ? "VIP - Dragon"
          : "VIP - Dragon（兑换码解锁）";
      }
      themeSelect.value = theme;
    }
    syncEmperorMessages();
    if (window.EmperorTheme) window.EmperorTheme.refresh();
  }

  const initialHash = window.location.hash.slice(1);
  const initialQuery = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(initialHash);
  let inviteFlow = ["invite", "recovery"].includes(
    hashParams.get("type") || initialQuery.get("type")
  );
  const linkError = hashParams.get("error_description") || initialQuery.get("error_description");
  const inviteToken = initialQuery.get("invite");
  let inviteRedeemed = false;

  function showOnly(element) {
    [configScreen, authScreen, passwordScreen, settingsScreen].forEach((screen) => {
      if (screen) screen.hidden = screen !== element;
    });
  }

  function showConfig() {
    showOnly(configScreen);
  }

  function showAuth(message) {
    showOnly(authScreen);
    switchAuthTab("login");
    if (authError) authError.textContent = message || "";
    if (loginMessage) loginMessage.textContent = "";
    if (registerError) registerError.textContent = "";
    if (registerMessage) registerMessage.textContent = "";
    if (userArea) userArea.hidden = true;
    if (commandsModal) commandsModal.hidden = true;
    if (createRoomModal) createRoomModal.hidden = true;
    if (roomSettingsModal) roomSettingsModal.hidden = true;
    unreadCount = 0;
    updateTitle();
  }

  function switchAuthTab(tab) {
    if (!allowSignup) tab = "login";
    const registering = tab === "register";
    if (loginForm) loginForm.hidden = registering;
    if (registerForm) registerForm.hidden = !registering;
    if (tabLogin) {
      tabLogin.classList.toggle("active", !registering);
      tabLogin.setAttribute("aria-selected", String(!registering));
    }
    if (tabRegister) {
      tabRegister.classList.toggle("active", registering);
      tabRegister.setAttribute("aria-selected", String(registering));
    }
    if (authError) authError.textContent = "";
    if (loginMessage) loginMessage.textContent = "";
    if (registerError) registerError.textContent = "";
    if (registerMessage) registerMessage.textContent = "";
  }

  function drawCaptcha() {
    if (!captchaCanvas) return;
    const ctx = captchaCanvas.getContext("2d");
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    captchaCode = "";
    for (let i = 0; i < 4; i += 1) {
      captchaCode += chars[Math.floor(Math.random() * chars.length)];
    }
    ctx.clearRect(0, 0, captchaCanvas.width, captchaCanvas.height);
    ctx.fillStyle = "#f2eddf";
    ctx.fillRect(0, 0, captchaCanvas.width, captchaCanvas.height);
    for (let i = 0; i < 8; i += 1) {
      ctx.strokeStyle = "rgba(80, 75, 60, .18)";
      ctx.beginPath();
      ctx.moveTo(Math.random() * 132, Math.random() * 46);
      ctx.lineTo(Math.random() * 132, Math.random() * 46);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.translate(18 + i * 28, 30);
      ctx.rotate((Math.random() - 0.5) * 0.35);
      ctx.font = "bold " + (24 + Math.floor(Math.random() * 6)) + "px Georgia";
      ctx.fillStyle = i % 2 ? "#2f4a7a" : "#6f5520";
      ctx.fillText(captchaCode[i], -8, 0);
      ctx.restore();
    }
    if (captchaInput) captchaInput.value = "";
  }

  function configureAuthUI() {
    if (allowSignup) {
      if (authTabs) authTabs.hidden = false;
      if (authCopy) authCopy.textContent = "有邮箱的用邮箱登录；没有邮箱的用管理员给的用户名。也可以直接注册。";
      if (authFootnote) authFootnote.textContent = "开放注册 · 注册后即可进入";
    } else {
      if (authTabs) authTabs.hidden = true;
      if (authCopy) authCopy.textContent = "用管理员邀请时填写的邮箱登录。没有账号就找管理员要邀请。";
      if (authFootnote) authFootnote.textContent = "邀请制 · 不开放注册";
    }
    switchAuthTab("login");
  }

  function showPassword() {
    const recovery = (hashParams.get("type") || initialQuery.get("type")) === "recovery";
    if (passwordKicker) passwordKicker.textContent = recovery ? "RESET PASSWORD" : "邀请已接受";
    if (passwordTitle) passwordTitle.textContent = recovery ? "重置你的密码" : "设置你的密码";
    if (passwordCopy) {
      passwordCopy.textContent = recovery
        ? "输入两次新密码。保存后就可以用新密码登录。"
        : "设置之后，可以直接用邮箱和密码登录。";
    }
    showOnly(passwordScreen);
    if (passwordError) passwordError.textContent = "";
  }

  function hideOverlays() {
    [configScreen, authScreen, passwordScreen, settingsScreen].forEach((screen) => {
      if (screen) screen.hidden = true;
    });
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
  }

  function failAuth(message) {
    if (authError) authError.textContent = message;
  }

  function translateAuthError(message) {
    const text = String(message || "");
    if (/invalid login credentials/i.test(text)) return "邮箱或密码错误。";
    if (/email not confirmed/i.test(text)) return "邮箱还没有验证，先点邮件里的确认链接。";
    if (/user not found/i.test(text)) return "这个邮箱没有账号。";
    if (/already registered/i.test(text)) return "这个邮箱已经注册过了，直接登录。";
    if (/signups not allowed|signup is disabled/i.test(text)) return "当前没有开放注册，请联系管理员。";
    if (/password should be at least/i.test(text)) return "密码至少 8 位。";
    if (/rate limit/i.test(text)) return "操作太频繁，稍后再试。";
    return text || "操作失败，请稍后再试。";
  }

  function translateMessageError(message) {
    const text = String(message || "");
    if (text.includes("rate_limit_minute")) return "发得太快了，每分钟最多 10 条。";
    if (text.includes("rate_limit_day")) return "最近 3 小时已经到 200 条上限了。";
    if (text.includes("account_frozen")) return "账号已被冻结，不能再发消息。";
    if (text.includes("invalid_image_path")) return "图片路径不合法。";
    if (text.includes("room_not_public")) return "这个房间当前不能发言。";
    if (/row-level security/i.test(text)) return "没有发言权限，账号可能被冻结了。";
    return "发送失败：" + (text || "未知错误");
  }

  async function loadProfile(id) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const { data, error } = await client
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (data) return data;
      if (error && !/no rows/i.test(error.message)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
    return null;
  }

  function profileFrozen(profile) {
    if (!profile || profile.status !== "frozen") return false;
    if (profile.frozen_until && Date.parse(profile.frozen_until) <= Date.now()) return false;
    return true;
  }

  function scheduleFreezeRefresh(profile) {
    clearTimeout(freezeTimer);
    if (!profile || profile.status !== "frozen" || !profile.frozen_until) return;
    const wait = Date.parse(profile.frozen_until) - Date.now();
    if (!Number.isFinite(wait)) return;
    freezeTimer = window.setTimeout(async () => {
      if (!currentUser) return;
      try {
        await client.rpc("cleanup_expired_freezes");
        const refreshed = await loadProfile(currentUser.id);
        if (refreshed) {
          currentProfile = refreshed;
          setFrozen(refreshed);
        }
      } catch (error) {
        setFrozen(currentProfile);
      }
    }, Math.max(80, wait + 100));
  }

  function setFrozen(value) {
    const profile = value && typeof value === "object" ? value : currentProfile;
    const isFrozen = typeof value === "boolean" ? value : profileFrozen(profile);
    if (frozenBanner) {
      frozenBanner.hidden = !isFrozen;
      if (isFrozen) {
        frozenBanner.textContent = profile && profile.frozen_until
          ? "账号已被冻结至 " + formatTime(profile.frozen_until) + "，只能查看消息。"
          : "账号已被冻结，只能查看消息。";
      }
    }
    if (input) {
      input.disabled = isFrozen;
      input.placeholder = isFrozen ? "账号已冻结，无法发言。" : "说点什么…";
    }
    scheduleFreezeRefresh(profile);
    updateComposerState();
  }

  function updateComposerState() {
    if (!sendButton) return;
    const isFrozen = !currentProfile || profileFrozen(currentProfile);
    sendButton.disabled = isFrozen || imageUploading || (!input.value.trim() && !pendingImage);
    if (imageButton) imageButton.disabled = isFrozen || imageUploading;
    if (imageInput) imageInput.disabled = isFrozen || imageUploading;
  }

  function clearPendingImage() {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      imagePreviewUrl = "";
    }
    pendingImage = null;
    if (imagePreviewImg) imagePreviewImg.removeAttribute("src");
    if (imagePreview) imagePreview.hidden = true;
    if (imageInput) imageInput.value = "";
    updateComposerState();
  }

  function selectImage(file) {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowed.includes(file.type)) {
      showToast("只支持 JPG、PNG、GIF、WebP 图片。");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast("图片不能超过 2 MB。");
      return;
    }
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    pendingImage = file;
    imagePreviewUrl = URL.createObjectURL(file);
    if (imagePreviewImg) imagePreviewImg.src = imagePreviewUrl;
    if (imagePreview) imagePreview.hidden = false;
    updateComposerState();
  }

  function resizeComposer() {
    if (!input) return;
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 160) + "px";
  }

  function updateTitle() {
    document.title = unreadCount > 0 ? "(" + unreadCount + ") " + pageTitle : pageTitle;
  }

  function markRead() {
    if (currentRoom) markRoomRead(currentRoom.id);
    if (unreadCount === 0) return;
    unreadCount = 0;
    updateTitle();
    if (jumpLatestButton) jumpLatestButton.hidden = true;
  }

  function playBeep() {
    if (!soundEnabled) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 720;
      gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.04, audioContext.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.12);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.13);
    } catch (error) {}
  }

  function showBrowserNotification(message) {
    if (!notifyEnabled || !document.hidden) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const profile = profileFor(message.user_id);
    try {
      new Notification("SYZ Chat · " + (profile.username || "成员"), {
        body: String(message.body || "").slice(0, 120),
        tag: "syz-chat",
      });
    } catch (error) {}
  }

  function setConnection(status) {
    if (!connectionStatus) return;
    connectionStatus.classList.remove("ok", "warn");
    if (status === "SUBSCRIBED") {
      connectionStatus.textContent = "已连接";
      connectionStatus.classList.add("ok");
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
      connectionStatus.textContent = "重连中…";
      connectionStatus.classList.add("warn");
    } else {
      connectionStatus.textContent = "连接中";
    }
  }

  function updatePresence() {
    if (!channel) {
      if (adminPresence) adminPresence.hidden = true;
      if (onlineCount) onlineCount.textContent = "—";
      if (onlineList) onlineList.innerHTML = "";
      return;
    }
    const state = channel.presenceState ? channel.presenceState() : {};
    const seen = new Set();
    const users = [];
    const adminNames = new Set();
    Object.values(state).forEach((entries) => {
      (entries || []).forEach((entry) => {
        const id = entry.user_id;
        if (!id || seen.has(id)) return;
        seen.add(id);
        const profile = profiles.get(id);
        const isAdmin = entry.role === "admin" && (!profile || profile.role === "admin");
        if (isAdmin) {
          if (entry.show_admin !== false) {
            adminNames.add(entry.username || "管理员");
          }
          return;
        }
        users.push(entry.username || "成员");
      });
    });
    presenceUsers = users;
    if (onlineCount) onlineCount.textContent = String(users.length);
    if (onlineList) {
      onlineList.innerHTML = "";
      users.slice(0, 12).forEach((name) => {
        const item = document.createElement("li");
        item.textContent = name;
        onlineList.appendChild(item);
      });
    }
    if (adminPresence) {
      const show = Boolean(currentRoom && currentRoom.kind === "public" && adminNames.size);
      adminPresence.hidden = !show;
      if (show) {
        adminPresence.textContent = adminNames.size === 1
          ? "管理员 " + Array.from(adminNames)[0] + " 在线"
          : "管理员在线";
      }
    }
  }

  function openSettings() {
    if (!settingsScreen) return;
    settingsScreen.hidden = false;
    if (changePasswordError) changePasswordError.textContent = "";
    if (changePasswordMessage) changePasswordMessage.textContent = "";
    applyTheme();
    if (themeSelect) themeSelect.value = activeTheme();
    if (soundToggle) soundToggle.checked = soundEnabled;
    if (notifyToggle) {
      notifyToggle.checked = notifyEnabled && "Notification" in window && Notification.permission === "granted";
    }
    if (adminPresenceRow) {
      adminPresenceRow.hidden = !(currentProfile && currentProfile.role === "admin");
    }
    if (adminVisibleToggle) adminVisibleToggle.checked = adminVisible;
  }

  function closeSettings() {
    if (settingsScreen) settingsScreen.hidden = true;
  }

  function roomId() {
    return (currentRoom && currentRoom.id) || cfg.publicRoomId;
  }

  function roomReadKey(id) {
    return "syz_read_" + (currentUser ? currentUser.id : "anon") + "_" + id;
  }

  function markRoomRead(id, force) {
    if (!id) return;
    const now = Date.now();
    const previous = lastReadWrite.get(id) || 0;
    if (force || now - previous > 5000) {
      lastReadWrite.set(id, now);
      storageSet(roomReadKey(id), new Date(now).toISOString());
    }
    if (unreadRooms.delete(id)) renderRooms();
  }

  async function refreshUnreadDots() {
    if (!currentUser || !rooms.length) return;
    const candidates = rooms.filter((room) => !currentRoom || room.id !== currentRoom.id);
    if (!candidates.length) {
      unreadRooms = new Set();
      renderRooms();
      return;
    }

    const { data, error } = await client
      .from("messages")
      .select("room_id, created_at")
      .in("room_id", candidates.map((room) => room.id))
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) return;
    const latest = new Map();
    (data || []).forEach((message) => {
      if (!latest.has(message.room_id)) latest.set(message.room_id, message.created_at);
    });

    const result = new Set();
    candidates.forEach((room) => {
      const last = latest.get(room.id);
      if (!last) return;
      const read = storageGet(roomReadKey(room.id)) || room.created_at;
      if (Date.parse(last) > Date.parse(read)) result.add(room.id);
    });
    unreadRooms = result;
    renderRooms();
  }

  async function refreshPendingBadges() {
    if (!currentUser) return;
    const { data, error } = await client
      .from("room_join_requests")
      .select("room_id")
      .eq("status", "pending");
    if (error) return;
    pendingRooms = new Set((data || []).map((item) => item.room_id));
    renderRooms();
    if (roomSettingsButton) {
      roomSettingsButton.classList.toggle(
        "has-pending",
        Boolean(currentRoom && pendingRooms.has(currentRoom.id))
      );
    }
  }

  function roomIcon(room) {
    if (!room) return "#";
    if (room.kind === "public") return "#";
    if (room.kind === "temporary") return "⏳";
    if (room.kind === "permanent") return "📌";
    return "🔒";
  }

  function roomTypeLabel(room) {
    if (!room) return "";
    if (room.kind === "public") return "公共";
    if (room.kind === "temporary") return "2小时";
    if (room.kind === "permanent") return "永久";
    return "30天";
  }

  function remainingText(expiresAt) {
    if (!expiresAt) return "永久";
    const ms = Date.parse(expiresAt) - Date.now();
    if (ms <= 0) return "已过期";
    const total = Math.floor(ms / 1000);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    if (days > 0) return days + "天 " + hours + "小时";
    if (hours > 0) return hours + "小时 " + minutes + "分";
    return minutes + "分 " + String(seconds).padStart(2, "0") + "秒";
  }

  function memberLimitText(room) {
    if (!room) return "";
    if (room.kind === "public") return "所有人";
    if (Number(room.max_members) >= 1000000) return "人数不限";
    return room.max_members + " 人上限";
  }

  function updateRoomHeader() {
    if (!currentRoom) return;
    if (roomTitle) {
      roomTitle.textContent = (currentRoom.kind === "public" ? "# " : roomIcon(currentRoom) + " ") + currentRoom.name;
    }
    if (roomMeta) {
      if (currentRoom.kind === "public") {
        roomMeta.textContent = "公共大厅。所有人都能看见。";
      } else {
        const expiry = currentRoom.expires_at ? "剩余 " + remainingText(currentRoom.expires_at) : "永久";
        roomMeta.textContent = roomTypeLabel(currentRoom) + " · " + expiry +
          " · " + memberLimitText(currentRoom);
      }
    }
    const hideSettings = currentRoom.kind === "public" && currentProfile?.role !== "admin";
    if (roomSettingsButton) roomSettingsButton.hidden = hideSettings;
    const mobileSettings = $("#open-room-settings-mobile");
    if (mobileSettings) mobileSettings.hidden = hideSettings;
    if (roomSelect) roomSelect.value = currentRoom.id;
    updatePresence();
  }

  function renderRooms() {
    if (!roomList) return;
    roomList.innerHTML = "";
    rooms.forEach((room) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "room-item" +
        (currentRoom && currentRoom.id === room.id ? " active" : "") +
        (unreadRooms.has(room.id) ? " unread" : "") +
        (pendingRooms.has(room.id) ? " pending" : "");
      button.dataset.roomId = room.id;
      const icon = document.createElement("span");
      icon.className = "room-icon";
      icon.textContent = roomIcon(room);
      const name = document.createElement("span");
      name.className = "room-name";
      name.textContent = room.name;
      const kind = document.createElement("span");
      kind.className = "room-kind";
      kind.textContent = roomTypeLabel(room);
      button.append(icon, name, kind);
      button.addEventListener("click", () => switchRoom(room.id));
      roomList.appendChild(button);
    });

    if (roomSelect) {
      roomSelect.innerHTML = "";
      rooms.forEach((room) => {
        const option = document.createElement("option");
        option.value = room.id;
        option.textContent = roomIcon(room) + " " + room.name + " · " + roomTypeLabel(room);
        roomSelect.appendChild(option);
      });
    }
    updateRoomHeader();
  }

  async function cleanupOldHistory() {
    try {
      await client.rpc("cleanup_old_messages");
    } catch (error) {}
    try {
      const { data, error } = await client.rpc("get_pending_cleanup_images");
      if (error) return;
      const paths = (data || [])
        .map((row) => row && row.image_path)
        .filter(Boolean);
      for (let i = 0; i < paths.length; i += 100) {
        const chunk = paths.slice(i, i + 100);
        const { error: removeError } = await client.storage
          .from("chat-images")
          .remove(chunk);
        if (removeError) continue;
        await client.rpc("ack_cleanup_images", { p_paths: chunk });
      }
    } catch (error) {}
  }

  async function loadRooms() {
    if (Date.now() - lastCleanupAt > 60000) {
      lastCleanupAt = Date.now();
      try {
        await client.rpc("cleanup_expired_rooms");
      } catch (error) {}
      await cleanupOldHistory();
    }

    const { data, error } = await client
      .from("rooms")
      .select("id, name, kind, is_public, owner_id, expires_at, max_members, created_at")
      .order("created_at", { ascending: true });

    if (error) throw error;
    rooms = data || [];

    const previousId = currentRoom && currentRoom.id;
    const wanted = new URLSearchParams(window.location.search).get("room");
    const existing = currentRoom && rooms.find((room) => room.id === currentRoom.id);
    currentRoom = existing ||
      rooms.find((room) => room.id === wanted) ||
      rooms.find((room) => room.id === cfg.publicRoomId) ||
      rooms[0] || null;

    renderRooms();
    startExpiryTimer();
    if (previousId && currentRoom && currentRoom.id !== previousId && channel) {
      switchRoom(currentRoom.id, false);
    }
    refreshUnreadDots().catch(() => {});
    refreshPendingBadges().catch(() => {});
    return rooms;
  }

  function startExpiryTimer() {
    clearInterval(roomExpiryTimer);
    updateRoomHeader();
    roomExpiryTimer = window.setInterval(() => {
      if (!currentRoom) return;
      updateRoomHeader();
      if (currentRoom.kind !== "public" && currentRoom.expires_at) {
        const left = Date.parse(currentRoom.expires_at) - Date.now();
        if (left > 0 && left <= 5 * 60 * 1000 && expiryWarnedRoom !== currentRoom.id) {
          expiryWarnedRoom = currentRoom.id;
          showToast("这个房间还有不到 5 分钟到期。");
        }
      }
      if (currentRoom.kind !== "public" && currentRoom.expires_at &&
          Date.parse(currentRoom.expires_at) <= Date.now()) {
        clearInterval(roomExpiryTimer);
        showToast("这个房间已到期，已回到公共大厅。");
        switchRoom(cfg.publicRoomId, true);
        loadRooms().catch(() => {});
      }
    }, 1000);
  }

  async function switchRoom(id, pushHistory) {
    const room = rooms.find((item) => item.id === id);
    if (!room || roomSwitching) return;
    if (currentRoom && currentRoom.id === room.id && channel) {
      closeRoomSettings();
      return;
    }

    roomSwitching = true;
    closeRoomSettings();
    closeCreateRoom();
    clearPendingImage();
    if (channel) {
      client.removeChannel(channel);
      channel = null;
    }

    currentRoom = room;
    expiryWarnedRoom = "";
    if (chatSearch) chatSearch.value = "";
    markRoomRead(room.id);
    if (roomSettingsButton) {
      roomSettingsButton.classList.toggle("has-pending", pendingRooms.has(room.id));
    }
    messageIds = new Set();
    oldestCreatedAt = null;
    unreadCount = 0;
    updateTitle();
    if (loadOlderButton) loadOlderButton.hidden = true;
    if (messageList) {
      messageList.innerHTML = '<div class="chat-empty">正在连接……</div>';
    }
    renderRooms();
    updateRoomHeader();
    startExpiryTimer();
    if (pushHistory) {
      const url = new URL(window.location.href);
      url.searchParams.set("room", room.id);
      history.replaceState(null, "", url.pathname + url.search);
    }

    try {
      await loadChatData();
      subscribe();
      const draft = storageGet("syz_chat_draft_" + currentUser.id + "_" + room.id);
      if (draft && input) {
        input.value = draft;
        resizeComposer();
      } else if (input) {
        input.value = "";
        resizeComposer();
      }
      updateComposerState();
    } catch (error) {
      showToast("加载房间失败：" + error.message);
    } finally {
      roomSwitching = false;
    }
  }

  function openCreateRoom() {
    if (!createRoomModal) return;
    createRoomModal.hidden = false;
    if (createRoomError) createRoomError.textContent = "";
    createRoomForm.reset();
    const isAdmin = Boolean(currentProfile && currentProfile.role === "admin");
    if (roomTypeOptions) roomTypeOptions.hidden = isAdmin;
    if (adminRoomNote) adminRoomNote.hidden = !isAdmin;
    paidCodeWrap.hidden = true;
    const paidCode = $("#paid-code");
    if (paidCode) {
      paidCode.required = false;
      paidCode.value = "";
    }
  }

  function closeCreateRoom() {
    if (createRoomModal) createRoomModal.hidden = true;
  }

  function openRoomSettings() {
    if (!currentRoom || !roomSettingsModal) return;
    roomSettingsModal.hidden = false;
    loadRoomSettings().catch((error) => {
      if (roomSettingsMeta) roomSettingsMeta.textContent = "加载失败：" + error.message;
    });
  }

  function closeRoomSettings() {
    if (roomSettingsModal) roomSettingsModal.hidden = true;
  }

  async function withButton(button, busyText, fn) {
    if (!button) return fn();
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = busyText;
    try {
      return await fn();
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  }

  function roomErrorMessage(message) {
    const text = String(message || "");
    if (text.includes("room_daily_limit")) return "今天已经建过 2 个临时群了。";
    if (text.includes("room_full")) return "房间人数已满。";
    if (text.includes("already_member")) return "这个人已经在房间里。";
    if (text.includes("user_not_found")) return "找不到这个用户名。";
    if (text.includes("code_not_found")) return "兑换码不存在。";
    if (text.includes("code_used")) return "这个兑换码已经用过了。";
    if (text.includes("code_expired")) return "这个兑换码已经过期。";
    if (text.includes("code_not_yours")) return "这个兑换码不是给你的。";
    if (text.includes("wrong_code_type")) return "兑换码类型不对。";
    if (text.includes("code_rate_limit")) return "兑换码试得太频繁，等一分钟再试。";
    if (text.includes("invite_not_found")) return "邀请链接不存在。";
    if (text.includes("invite_expired")) return "邀请链接已经过期。";
    if (text.includes("invite_used_up")) return "邀请链接已经用过了。";
    if (text.includes("invite_revoked")) return "邀请链接已失效。";
    if (text.includes("room_expired")) return "房间已经到期。";
    if (text.includes("not_room_owner")) return "只有群主能操作。";
    if (text.includes("not_room_member")) return "你不在这个房间里。";
    if (text.includes("cannot_remove_admin")) return "群主不能移除管理员。";
    if (text.includes("already_owner")) return "这个人已经是群主。";
    if (text.includes("target_not_member")) return "只能转让给房间里的成员。";
    if (text.includes("owner_cannot_leave")) return "群主不能直接退出，只能解散房间。";
    if (text.includes("capacity_max")) return "这个房间已经是 10 人上限。";
    if (text.includes("not_renewable")) return "这个房间不能续期。";
    if (text.includes("public_room")) return "公共大厅不能这样操作。";
    if (text.includes("invalid_room_name")) return "群名需要 1～30 个字。";
    if (text.includes("does not exist")) return "数据库还没升级，先跑 upgrade_v2.sql 和 update_2026-12.sql。";
    if (text.includes("permission denied") || text.includes("JWT")) return "没有权限，重新登录一次。";
    return text || "操作失败。";
  }

  async function loadRoomSettings() {
    if (!currentRoom || !roomSettingsModal) return;
    const room = currentRoom;
    const isAdmin = currentProfile && currentProfile.role === "admin";
    const isOwner = room.owner_id === currentUser.id;
    const canManage = isOwner || isAdmin;
    const active = room.kind === "public" || !room.expires_at || Date.parse(room.expires_at) > Date.now();

    const [memberResult, requestResult] = await Promise.all([
      client.from("room_members")
        .select("user_id, role, joined_at")
        .eq("room_id", room.id)
        .order("joined_at", { ascending: true }),
      canManage
        ? client.from("room_join_requests")
            .select("id, target_user_id, requested_by, created_at")
            .eq("room_id", room.id)
            .eq("status", "pending")
            .order("created_at", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (memberResult.error) throw memberResult.error;
    if (requestResult.error) throw requestResult.error;

    const members = memberResult.data || [];
    if (roomSettingsMeta) {
      const expiry = room.expires_at ? "剩余 " + remainingText(room.expires_at) : "永久";
      if (room.kind === "public") {
        roomSettingsMeta.textContent = "公共大厅 · 所有人都能加入，不限人数。";
      } else {
        const limit = Number(room.max_members) >= 1000000
          ? "人数不限"
          : members.length + " / " + room.max_members + " 人";
        roomSettingsMeta.textContent =
          roomTypeLabel(room) + " · " + expiry + " · " + limit +
          (isAdmin && !isOwner ? " · 管理员旁听，不占人数" : "");
      }
    }

    if (roomMembersList) {
      roomMembersList.innerHTML = "";
      if (!members.length) {
        roomMembersList.textContent = "公共大厅没有成员列表。";
      } else {
        members.forEach((member) => {
          const profile = profileFor(member.user_id);
          const row = document.createElement("div");
          row.className = "room-member";
          const name = document.createElement("span");
          name.textContent = profile.username || "成员";
          const role = document.createElement("span");
          role.className = "member-role";
          role.textContent = member.role === "owner" ? "群主" : "成员";
          row.append(name, role);
          if (profile.role === "admin") {
            const badge = document.createElement("span");
            badge.className = "admin-badge";
            badge.textContent = "管理员";
            row.appendChild(badge);
          }
          if (canManage && member.role !== "owner" && member.user_id !== currentUser.id) {
            const transfer = document.createElement("button");
            transfer.type = "button";
            transfer.className = "room-member-remove";
            transfer.textContent = "转让";
            transfer.addEventListener("click", () => transferRoomOwner(profile.username));
            row.appendChild(transfer);
            if (!(profile.role === "admin" && !isAdmin)) {
              const remove = document.createElement("button");
              remove.type = "button";
              remove.className = "room-member-remove";
              remove.textContent = "移除";
              remove.addEventListener("click", () => removeRoomMember(member.user_id, profile.username, remove));
              row.appendChild(remove);
            }
          }
          roomMembersList.appendChild(row);
        });
      }
    }

    if (inviteForm) {
      inviteForm.hidden = room.kind === "public" || !active;
    }
    if (inviteLinkBox) {
      inviteLinkBox.hidden = !canManage || room.kind === "public" || !active;
    }
    if (inviteHint) {
      inviteHint.textContent = canManage
        ? "群主/管理员可以直接把人加进来。"
        : "提交后需要群主同意，群主现在会看到申请。";
    }

    if (pendingList) {
      pendingList.innerHTML = "";
      (requestResult.data || []).forEach((request) => {
        const row = document.createElement("div");
        row.className = "pending-item";
        const text = document.createElement("span");
        text.textContent = (profileFor(request.target_user_id).username || "成员") + " 想加入";
        const approve = document.createElement("button");
        approve.type = "button";
        approve.textContent = "同意";
        approve.addEventListener("click", () => decideJoinRequest(request.id, true, approve));
        const reject = document.createElement("button");
        reject.type = "button";
        reject.textContent = "拒绝";
        reject.addEventListener("click", () => decideJoinRequest(request.id, false, reject));
        row.append(text, approve, reject);
        pendingList.appendChild(row);
      });
    }
    if (pendingWrap) pendingWrap.hidden = !canManage || !(requestResult.data || []).length;

    const canCapacity = canManage && room.kind !== "public" && active && room.max_members < 10;
    const canRenew = canManage && (room.kind === "paid" || room.kind === "temporary") && active;
    if (capacityBox) capacityBox.hidden = !canCapacity;
    if (capacityForm) capacityForm.hidden = !canCapacity;
    if (renewBox) renewBox.hidden = !canRenew;
    if (renewForm) renewForm.hidden = !canRenew;
    if (roomCodeBox) roomCodeBox.hidden = !canCapacity && !canRenew;
    if (leaveRoomButton) {
      leaveRoomButton.hidden = !members.some((member) => member.user_id === currentUser.id) || isOwner;
    }
    if (dissolveRoomButton) {
      dissolveRoomButton.hidden = !canManage || room.kind === "public";
    }
    refreshPendingBadges();
  }

  async function createRoom(event) {
    event.preventDefault();
    if (createRoomError) createRoomError.textContent = "";
    const name = $("#create-room-name").value.trim();
    const isAdmin = Boolean(currentProfile && currentProfile.role === "admin");
    const type = isAdmin
      ? "temporary"
      : createRoomForm.querySelector('input[name="room-type"]:checked').value;
    const code = isAdmin ? "" : $("#paid-code").value.trim();

    if (!name) {
      createRoomError.textContent = "请填写群名。";
      return;
    }

    const button = createRoomForm.querySelector("button[type=submit]");
    button.disabled = true;
    button.textContent = "创建中…";
    try {
      const rpc = type === "temporary" ? "create_temporary_room" : "create_paid_room";
      const args = type === "temporary" ? { p_name: name } : { p_name: name, p_code: code };
      const { data, error } = await client.rpc(rpc, args);
      if (error) {
        createRoomError.textContent = roomErrorMessage(error.message);
        return;
      }
      closeCreateRoom();
      await loadRooms();
      await switchRoom(data, true);
      showToast(isAdmin ? "永久群已创建，人数不限。" : "房间已创建。");
    } finally {
      button.disabled = false;
      button.textContent = "创建";
    }
  }

  async function inviteMember(event) {
    event.preventDefault();
    if (!currentRoom) return;
    const username = inviteUsername.value.trim();
    if (!username) return;
    const isAdmin = currentProfile.role === "admin";
    const isOwner = currentRoom.owner_id === currentUser.id;
    const rpc = isOwner || isAdmin ? "add_room_member" : "request_join";
    const button = inviteForm.querySelector("button[type=submit]");
    await withButton(button, "处理中…", async () => {
      const { error } = await client.rpc(rpc, {
        p_room_id: currentRoom.id,
        p_username: username,
      });
      if (error) {
        showToast(roomErrorMessage(error.message));
        return;
      }
      inviteUsername.value = "";
      showToast(isOwner || isAdmin ? "已加入房间。" : "申请已提交，等群主同意。");
      await loadRooms();
      await loadRoomSettings();
      if (isOwner || isAdmin) await loadChatData();
    });
  }

  async function generateInviteLink() {
    if (!currentRoom || !createInviteLink) return;
    await withButton(createInviteLink, "生成中…", async () => {
      const { data, error } = await client.rpc("create_room_invite", {
        p_room_id: currentRoom.id,
        p_hours: 24,
        p_max_uses: 1,
      });
      if (error) {
        showToast(roomErrorMessage(error.message));
        return;
      }
      const url = new URL(window.location.href);
      url.search = "";
      url.searchParams.set("invite", data);
      url.hash = "";
      inviteLink.value = url.toString();
      try {
        await navigator.clipboard.writeText(inviteLink.value);
        showToast("邀请链接已复制。");
      } catch (error) {
        inviteLink.select();
      }
    });
  }

  async function redeemInviteIfAny() {
    if (!inviteToken || inviteRedeemed || !currentUser) return null;
    inviteRedeemed = true;
    const { data, error } = await client.rpc("redeem_room_invite", {
      p_token: inviteToken,
    });
    if (error) {
      showToast("邀请链接无效：" + roomErrorMessage(error.message));
      return null;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("invite");
    history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
    showToast("已通过邀请链接加入房间。");
    return data;
  }

  async function decideJoinRequest(id, approve, button) {
    await withButton(button, "处理中…", async () => {
      const { error } = await client.rpc("approve_join_request", {
        p_request_id: id,
        p_approve: approve,
      });
      if (error) {
        showToast(roomErrorMessage(error.message));
        return;
      }
      await loadRoomSettings();
      await loadChatData();
    });
  }

  async function removeRoomMember(userId, username, button) {
    if (!window.confirm("确定移除 " + (username || "这个成员") + " 吗？")) return;
    await withButton(button, "移除中…", async () => {
      const { error } = await client.rpc("remove_room_member", {
        p_room_id: currentRoom.id,
        p_user_id: userId,
      });
      if (error) {
        showToast(roomErrorMessage(error.message));
        return;
      }
      await loadRoomSettings();
      await loadChatData();
    });
  }

  async function transferRoomOwner(username) {
    if (!window.confirm("确定把群主转让给 " + (username || "这个成员") + " 吗？转让后你不能撤回。")) return;
    const { error } = await client.rpc("transfer_room_owner", {
      p_room_id: currentRoom.id,
      p_username: username,
    });
    if (error) {
      showToast(roomErrorMessage(error.message));
      return;
    }
    showToast("群主已转让。");
    await loadRooms();
    await loadRoomSettings();
    await loadChatData();
  }

  async function redeemCapacity(event) {
    event.preventDefault();
    const button = capacityForm.querySelector("button[type=submit]");
    await withButton(button, "扩容中…", async () => {
      const { error } = await client.rpc("upgrade_room_capacity", {
        p_room_id: currentRoom.id,
        p_code: capacityCode.value.trim(),
      });
      if (error) {
        showToast(roomErrorMessage(error.message));
        return;
      }
      capacityCode.value = "";
      showToast("人数上限已扩到 10 人。");
      await loadRooms();
      await loadRoomSettings();
    });
  }

  async function renewCurrentRoom(event) {
    event.preventDefault();
    const button = renewForm.querySelector("button[type=submit]");
    await withButton(button, "续期中…", async () => {
      const { data, error } = await client.rpc("renew_room", {
        p_room_id: currentRoom.id,
        p_code: renewCode.value.trim(),
      });
      if (error) {
        showToast(roomErrorMessage(error.message));
        return;
      }
      renewCode.value = "";
      expiryWarnedRoom = "";
      const wasTemporary = currentRoom && currentRoom.kind === "temporary";
      if (currentRoom) {
        currentRoom.expires_at = data;
        currentRoom.kind = "paid";
      }
      showToast(wasTemporary ? "临时群已升级为 30 天群。" : "已续期 30 天。");
      await loadRooms();
      await loadRoomSettings();
      startExpiryTimer();
    });
  }

  async function leaveCurrentRoom() {
    if (!window.confirm("确定退出这个房间吗？")) return;
    const { error } = await client.rpc("leave_room", { p_room_id: currentRoom.id });
    if (error) {
      showToast(roomErrorMessage(error.message));
      return;
    }
    closeRoomSettings();
    await loadRooms();
    await switchRoom(cfg.publicRoomId, true);
  }

  async function dissolveCurrentRoom() {
    if (!window.confirm("确定解散这个房间吗？消息会一起删除。")) return;
    const { error } = await client.rpc("dissolve_room", { p_room_id: currentRoom.id });
    if (error) {
      showToast(roomErrorMessage(error.message));
      return;
    }
    closeRoomSettings();
    await loadRooms();
    await switchRoom(cfg.publicRoomId, true);
  }

  function openGames() {
    if (window.SyzGames && typeof window.SyzGames.open === "function") {
      window.SyzGames.open("minesweeper");
    } else {
      showToast("游戏模块没有加载。");
    }
  }

  function openCommands() {
    if (commandsModal) commandsModal.hidden = false;
  }

  function closeCommands() {
    if (commandsModal) commandsModal.hidden = true;
  }

  function isAdminUser() {
    return Boolean(currentProfile && currentProfile.role === "admin");
  }

  function viewerHasFullHistory() {
    if (isAdminUser()) return true;
    if (!currentProfile || !currentProfile.vip_viewer_until) return false;
    return Date.parse(currentProfile.vip_viewer_until) > Date.now();
  }

  function updateVipViewerStatus() {
    if (!vipViewerStatus) return;
    const until = currentProfile && currentProfile.vip_viewer_until;
    const active = Boolean(until && Date.parse(until) > Date.now());
    vipViewerStatus.hidden = !active;
    if (active) vipViewerStatus.textContent = "VIP - Viewer 至 " + formatTime(until);
  }

  function openVipViewerModal() {
    if (vipViewerModal) vipViewerModal.hidden = false;
  }

  function closeVipViewerModal() {
    if (vipViewerModal) vipViewerModal.hidden = true;
  }

  function announcementErrorMessage(message) {
    const text = String(message || "");
    if (text.includes("does not exist") || (text.includes("relation") && text.includes("announcements"))) {
      return "公告系统还没初始化，请先在 Supabase 运行 announcements.sql。";
    }
    if (/row-level security|permission denied|JWT/i.test(text)) {
      return "只有管理员可以修改公告。";
    }
    return text || "操作失败，请稍后再试。";
  }

  function setAnnouncementContent(text, isEmpty) {
    if (!announcementContent) return;
    announcementContent.textContent = "";
    if (!text) {
      announcementContent.textContent = "暂时没有公告。";
      announcementContent.classList.add("empty");
      return;
    }
    announcementContent.classList.toggle("empty", Boolean(isEmpty));
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    lines.forEach((line, index) => {
      if (index > 0) announcementContent.appendChild(document.createElement("br"));
      announcementContent.appendChild(document.createTextNode(line));
    });
  }

  function renderAnnouncement() {
    if (!announcementModal) return;
    const admin = isAdminUser();
    const content = announcement && typeof announcement.content === "string" ? announcement.content : "";
    if (announcementView) announcementView.hidden = false;
    if (announcementForm) announcementForm.hidden = true;

    if (announcementLoadError) {
      if (announcementTitle) announcementTitle.textContent = "公告";
      if (announcementMeta) announcementMeta.textContent = "";
      setAnnouncementContent(admin ? announcementLoadError : "暂时没有公告。", true);
      if (announcementEditButton) announcementEditButton.hidden = true;
      return;
    }

    if (announcementTitle) {
      announcementTitle.textContent = (announcement && announcement.title) || "公告";
    }
    if (announcementMeta) {
      announcementMeta.textContent = announcement && announcement.updated_at
        ? "最后更新：" + formatTime(announcement.updated_at)
        : "";
    }
    setAnnouncementContent(content, !content);
    if (announcementEditButton) {
      announcementEditButton.hidden = !admin;
      announcementEditButton.textContent = content ? "编辑公告" : "写公告";
    }
  }

  async function loadAnnouncement() {
    if (!client) return;
    const { data, error } = await client
      .from("announcements")
      .select("id, title, content, updated_at, updated_by")
      .eq("id", 1)
      .maybeSingle();
    if (error) {
      announcement = null;
      announcementLoadError = announcementErrorMessage(error.message);
    } else {
      announcement = data || { id: 1, title: "公告", content: "", updated_at: null };
      announcementLoadError = "";
    }
    announcementEditing = false;
    renderAnnouncement();
  }

  function openAnnouncement() {
    if (!announcementModal) return;
    announcementModal.hidden = false;
    announcementEditing = false;
    if (announcementError) announcementError.textContent = "";
    if (announcementView) announcementView.hidden = false;
    if (announcementForm) announcementForm.hidden = true;
    if (announcementContent) announcementContent.textContent = "正在加载…";
    if (announcementEditButton) announcementEditButton.hidden = true;
    loadAnnouncement();
  }

  function closeAnnouncement() {
    if (announcementModal) announcementModal.hidden = true;
    announcementEditing = false;
  }

  function editAnnouncement() {
    if (!isAdminUser() || announcementLoadError) return;
    announcementEditing = true;
    if (announcementError) announcementError.textContent = "";
    if (announcementTitleInput) announcementTitleInput.value = (announcement && announcement.title) || "公告";
    if (announcementContentInput) announcementContentInput.value = (announcement && announcement.content) || "";
    if (announcementView) announcementView.hidden = true;
    if (announcementForm) announcementForm.hidden = false;
    if (announcementTitleInput) announcementTitleInput.focus();
  }

  function cancelAnnouncementEdit() {
    announcementEditing = false;
    if (announcementError) announcementError.textContent = "";
    renderAnnouncement();
  }

  async function saveAnnouncement(event) {
    event.preventDefault();
    if (!isAdminUser() || !currentUser) {
      if (announcementError) announcementError.textContent = "只有管理员可以修改公告。";
      return;
    }
    if (announcementError) announcementError.textContent = "";
    const title = ((announcementTitleInput && announcementTitleInput.value) || "").trim() || "公告";
    const content = ((announcementContentInput && announcementContentInput.value) || "").replace(/\r\n?/g, "\n");
    if (title.length > 80) {
      if (announcementError) announcementError.textContent = "公告标题最多 80 个字。";
      return;
    }
    if (content.length > 5000) {
      if (announcementError) announcementError.textContent = "公告内容最多 5000 个字。";
      return;
    }

    const submit = announcementForm ? announcementForm.querySelector("button[type=submit]") : null;
    if (submit) submit.disabled = true;
    try {
      const { data, error } = await client
        .from("announcements")
        .upsert({
          id: 1,
          title,
          content,
          updated_at: new Date().toISOString(),
          updated_by: currentUser.id,
        }, { onConflict: "id" })
        .select("id, title, content, updated_at, updated_by")
        .single();
      if (error) {
        if (announcementError) announcementError.textContent = announcementErrorMessage(error.message);
        return;
      }
      announcement = data;
      announcementLoadError = "";
      announcementEditing = false;
      renderAnnouncement();
      showToast("公告已保存。");
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  function codeKindLabel(kind) {
    if (kind === "duration_30d") return "30 天群";
    if (kind === "capacity_10") return "扩容到 10 人";
    if (kind === "theme_emperor") return "VIP - Dragon";
    if (kind === "vip_viewer_30d") return "VIP - Viewer（30 天）";
    return "兑换码";
  }

  function canManageCurrentRoom() {
    return Boolean(
      currentRoom &&
      currentUser &&
      (currentRoom.owner_id === currentUser.id || (currentProfile && currentProfile.role === "admin"))
    );
  }

  function canUseCapacityCode() {
    if (!canManageCurrentRoom() || currentRoom.kind === "public") return false;
    if (Number(currentRoom.max_members) >= 10) return false;
    if (!currentRoom.expires_at) return true;
    return Date.parse(currentRoom.expires_at) > Date.now();
  }

  function renderRedeem(errorText) {
    if (!redeemList) return;
    redeemList.innerHTML = "";
    if (redeemSummary) {
      redeemSummary.textContent = myCodes.length
        ? "可用兑换码 " + myCodes.length + " 个"
        : "当前没有可用兑换码，需要兑换码。";
    }
    if (errorText) {
      const note = document.createElement("p");
      note.className = "redeem-empty";
      note.textContent = errorText;
      redeemList.appendChild(note);
      return;
    }
    if (!myCodes.length) {
      const note = document.createElement("p");
      note.className = "redeem-empty";
      note.textContent = "需要兑换码，请联系管理员购买。";
      redeemList.appendChild(note);
      return;
    }

    myCodes.forEach((item) => {
      const row = document.createElement("div");
      row.className = "redeem-item";

      const head = document.createElement("div");
      head.className = "redeem-item-head";
      const kind = document.createElement("span");
      kind.className = "redeem-kind";
      kind.textContent = codeKindLabel(item.kind);
      const code = document.createElement("code");
      code.className = "redeem-code";
      code.textContent = item.code;
      head.append(kind, code);

      const expiry = document.createElement("small");
      expiry.className = "redeem-expiry";
      expiry.textContent = "有效期至 " + formatTime(item.expires_at);

      const actions = document.createElement("div");
      actions.className = "redeem-actions";
      if (item.kind === "duration_30d") {
        const create = document.createElement("button");
        create.type = "button";
        create.className = "redeem-action";
        create.textContent = "新建 30 天群";
        create.addEventListener("click", () => useRedeemCode(item, "create", create));
        actions.appendChild(create);
        if (canManageCurrentRoom() && (currentRoom.kind === "temporary" || currentRoom.kind === "paid")) {
          const renew = document.createElement("button");
          renew.type = "button";
          renew.className = "redeem-action";
          renew.textContent = "续期当前房间";
          renew.addEventListener("click", () => useRedeemCode(item, "renew", renew));
          actions.appendChild(renew);
        }
      } else if (item.kind === "capacity_10") {
        const capacity = document.createElement("button");
        capacity.type = "button";
        capacity.className = "redeem-action";
        capacity.textContent = "扩容当前房间";
        capacity.disabled = !canUseCapacityCode();
        capacity.addEventListener("click", () => useRedeemCode(item, "capacity", capacity));
        actions.appendChild(capacity);
        if (capacity.disabled) {
          const hint = document.createElement("small");
          hint.className = "redeem-hint";
          hint.textContent = currentRoom && Number(currentRoom.max_members) >= 10
            ? "当前房间已是 10 人上限"
            : "先进入自己的群聊";
          actions.appendChild(hint);
        }
      } else if (item.kind === "theme_emperor") {
        const theme = document.createElement("button");
        theme.type = "button";
        theme.className = "redeem-action";
        theme.textContent = "解锁 VIP - Dragon";
        theme.addEventListener("click", () => useRedeemCode(item, "theme", theme));
        actions.appendChild(theme);
      } else if (item.kind === "vip_viewer_30d") {
        const viewer = document.createElement("button");
        viewer.type = "button";
        viewer.className = "redeem-action";
        viewer.textContent = "激活 VIP - Viewer";
        viewer.addEventListener("click", () => useRedeemCode(item, "vip_viewer", viewer));
        actions.appendChild(viewer);
      }

      row.append(head, expiry, actions);
      redeemList.appendChild(row);
    });
  }

  async function loadMyCodes() {
    if (!currentUser) return;
    try {
      const { data, error } = await client.rpc("my_room_codes");
      if (error) throw error;
      myCodes = data || [];
      renderRedeem();
    } catch (error) {
      myCodes = [];
      renderRedeem("兑换码功能还没启用，请先执行 update_2026-12.sql。");
    }
  }

  function openRedeem() {
    if (!redeemModal) return;
    redeemModal.hidden = false;
    if (redeemSummary) redeemSummary.textContent = "正在加载…";
    loadMyCodes();
  }

  function closeRedeem() {
    if (redeemModal) redeemModal.hidden = true;
  }

  async function useRedeemCode(item, action, button) {
    if (!item || !item.code) return;
    if (!window.confirm("将消耗兑换码 " + item.code + "，是否继续？")) return;
    await withButton(button, "兑换中…", async () => {
      if (action === "create") {
        const name = window.prompt("新群名称（1～30 个字）");
        if (!name || !name.trim()) return;
        if (name.trim().length > 30) {
          showToast("群名不能超过 30 个字。");
          return;
        }
        const { data, error } = await client.rpc("create_paid_room", {
          p_name: name.trim(),
          p_code: item.code,
        });
        if (error) {
          showToast(roomErrorMessage(error.message));
          return;
        }
        closeRedeem();
        await loadRooms();
        await switchRoom(data, true);
        showToast("30 天群已创建。");
      } else if (action === "renew") {
        if (!currentRoom) return;
        const { error } = await client.rpc("renew_room", {
          p_room_id: currentRoom.id,
          p_code: item.code,
        });
        if (error) {
          showToast(roomErrorMessage(error.message));
          return;
        }
        closeRedeem();
        await loadRooms();
        await loadRoomSettings();
        showToast("房间已续期 30 天。");
      } else if (action === "capacity") {
        if (!currentRoom) return;
        const { error } = await client.rpc("upgrade_room_capacity", {
          p_room_id: currentRoom.id,
          p_code: item.code,
        });
        if (error) {
          showToast(roomErrorMessage(error.message));
          return;
        }
        closeRedeem();
        await loadRooms();
        await loadRoomSettings();
        showToast("房间人数上限已扩到 10 人。");
      } else if (action === "theme") {
        const { error } = await client.rpc("redeem_emperor_theme", {
          p_code: item.code,
        });
        if (error) {
          showToast(roomErrorMessage(error.message));
          return;
        }
        if (currentProfile) currentProfile.emperor_theme = true;
        themePreference = "emperor";
        storageSet("syz_chat_theme", "emperor");
        applyTheme();
        closeRedeem();
        showToast("VIP - Dragon 已解锁。");
      } else if (action === "vip_viewer") {
        const { data, error } = await client.rpc("redeem_vip_viewer", {
          p_code: item.code,
        });
        if (error) {
          showToast(roomErrorMessage(error.message));
          return;
        }
        if (currentProfile) currentProfile.vip_viewer_until = data;
        updateVipViewerStatus();
        closeRedeem();
        showToast("VIP - Viewer 已激活，有效期至 " + formatTime(data) + "。");
        if (loadOlderButton && !loadOlderButton.hidden) {
          setTimeout(() => { loadOlderMessages().catch(() => {}); }, 150);
        }
      }
      await loadMyCodes();
    });
  }

  const COMMAND_ALIASES = {
    dice: "dice", "骰子": "dice", "掷骰子": "dice",
    coin: "coin", "硬币": "coin", "抛硬币": "coin",
    rps: "rps", "猜拳": "rps",
    happy: "happy", "开心": "happy", "高兴": "happy",
    sad: "sad", "伤心": "sad", "难过": "sad",
    angry: "angry", "生气": "angry",
    satisfied: "satisfied", "满足": "satisfied",
    "8ball": "8ball", eightball: "8ball", "八号球": "8ball",
    help: "help", "指令": "help",
  };

  const EMOTIONS = {
    happy: { icon: "😄", label: "开心" },
    sad: { icon: "😢", label: "伤心" },
    angry: { icon: "😠", label: "生气" },
    satisfied: { icon: "😌", label: "满足" },
  };

  const EIGHT_BALL = [
    "会的。", "不会。", "再等等。", "很有可能。", "别想了。",
    "去试试看。", "答案在风里。", "今天不适合做决定。",
    "当然。", "最好不要。", "你可以相信它。", "换个问题吧。",
  ];

  async function executeCommand(raw) {
    const match = String(raw || "").trim().match(/^\/(\S+)(?:\s+([\s\S]*))?$/);
    if (!match) {
      showToast("指令格式不对，点“指令”看说明。");
      return;
    }

    const name = COMMAND_ALIASES[match[1].toLowerCase()] || COMMAND_ALIASES[match[1]] || match[1].toLowerCase();
    const arg = (match[2] || "").trim();

    if (name === "help") {
      openCommands();
      if (input) {
        input.value = "";
        if (currentUser) storageSet("syz_chat_draft_" + currentUser.id + "_" + roomId(), "");
        charCount.textContent = "0 / 2000";
        resizeComposer();
        updateComposerState();
      }
      return;
    }
    if (!["dice", "coin", "rps", "8ball", ...Object.keys(EMOTIONS)].includes(name)) {
      showToast("未知指令，点“指令”看说明。");
      return;
    }

    const now = Date.now();
    if (now - lastCommandAt < 700) {
      showToast("指令慢一点。");
      return;
    }
    lastCommandAt = now;

    let body = "";
    if (name === "dice") {
      body = "🎲 掷出了 " + (1 + Math.floor(Math.random() * 6)) + " 点";
    } else if (name === "coin") {
      body = "🪙 抛出了" + (Math.random() < 0.5 ? "正面" : "反面");
    } else if (name === "rps") {
      const options = ["rock", "scissors", "paper"];
      const labels = { rock: "石头", scissors: "剪刀", paper: "布" };
      const icons = { rock: "✊", scissors: "✌️", paper: "✋" };
      const hand = options[Math.floor(Math.random() * options.length)];
      body = icons[hand] + " 随机手势：" + labels[hand];
    } else if (EMOTIONS[name]) {
      body = EMOTIONS[name].icon + " " + EMOTIONS[name].label;
    } else if (name === "8ball") {
      const question = (arg || "我该做什么？").slice(0, 1800);
      const answer = EIGHT_BALL[Math.floor(Math.random() * EIGHT_BALL.length)];
      body = "🎱 问题：" + question + "  答案：" + answer;
    }

    const { data, error } = await client
      .from("messages")
      .insert({
        room_id: roomId(),
        user_id: currentUser.id,
        body,
      })
      .select("*")
      .single();

    if (error) {
      showToast(translateMessageError(error.message));
      return;
    }

    addMessage(data);
    if (input) {
      input.value = "";
      storageSet("syz_chat_draft_" + currentUser.id + "_" + roomId(), "");
      charCount.textContent = "0 / 2000";
      resizeComposer();
      updateComposerState();
      input.focus();
    }
  }

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    const time = date.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    if (sameDay) return time;
    return date.toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }) + " " + time;
  }

  function profileFor(id) {
    if (currentProfile && currentUser && id === currentUser.id) return currentProfile;
    return profiles.get(id) || { username: "成员", role: "member", status: "active" };
  }

  function isMine(message) {
    return currentUser && message.user_id === currentUser.id;
  }

  const CHAT_DIE_PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  function buildRpsCard(match, animate) {
    const icons = ["✊", "✌️", "✋"];
    const card = document.createElement("div");
    card.className = "rps-card";
    card.setAttribute("aria-label", match[0]);

    const gesture = document.createElement("span");
    gesture.className = "rps-hand";
    gesture.textContent = match[1];

    const label = document.createElement("p");
    label.className = "rps-single-label";
    label.textContent = match[2];

    card.appendChild(gesture);

    if (animate) {
      let frame = 0;
      const timer = window.setInterval(() => {
        frame += 1;
        gesture.textContent = icons[frame % icons.length];
        if (frame >= 9) {
          window.clearInterval(timer);
          gesture.textContent = match[1];
          gesture.classList.add("animate");
        }
      }, 80);
    }

    const wrap = document.createElement("div");
    wrap.className = "rps-wrap";
    wrap.append(card, label);
    return wrap;
  }

  function buildEmojiCard(icon, label, animate) {
    const face = document.createElement("span");
    face.className = "emoji-face" + (animate ? " animate" : "");
    face.textContent = icon;
    face.title = label;
    face.setAttribute("aria-label", label);
    return face;
  }

  function buildCoinCard(result, animate) {
    const stage = document.createElement("div");
    stage.className = "coin-stage";

    const coin = document.createElement("div");
    coin.className = "coin-chat" + (result === "反面" ? " tails" : "") + (animate ? " animate" : "");
    coin.style.setProperty("--coin-end", result === "反面" ? "1620deg" : "1440deg");
    coin.setAttribute("aria-label", "硬币 " + result);

    const front = document.createElement("div");
    front.className = "coin-face coin-front";
    front.textContent = "正";

    const back = document.createElement("div");
    back.className = "coin-face coin-back";
    back.textContent = "反";

    coin.append(front, back);
    stage.appendChild(coin);

    const label = document.createElement("p");
    label.className = "message-body";
    label.textContent = "🪙 抛出了" + result;

    const wrap = document.createElement("div");
    wrap.className = "coin-wrap";
    wrap.append(stage, label);
    return wrap;
  }

  function buildChatDie(face, animate) {
    const die = document.createElement("div");
    die.className = "chat-die" + (animate ? " animate" : "");
    const pips = CHAT_DIE_PIPS[face] || [];
    for (let i = 0; i < 9; i += 1) {
      const cell = document.createElement("span");
      cell.className = "die-cell" + (pips.includes(i) ? " pip" : "");
      die.appendChild(cell);
    }
    return die;
  }

  function buildDeletedNotice() {
    const line = document.createElement("div");
    line.className = "message-deleted";
    line.textContent = "该消息已被删除";
    return line;
  }

  function buildMessage(message, animate) {
    const playAnimation = Boolean(animate);
    const article = document.createElement("article");
    article.className = "message" + (isMine(message) ? " mine" : "");
    article.dataset.id = String(message.id);
    article.dataset.userId = String(message.user_id);

    if (message.deleted_at) {
      article.className = "message message-deleted";
      article.appendChild(buildDeletedNotice());
      return article;
    }

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    const profile = profileFor(message.user_id);
    article.dataset.emperorMessage =
      (profile.emperor_theme || (localEmperorPreview && isMine(message))) ? "1" : "0";
    avatar.textContent = (profile.username || "?").slice(0, 1);

    const content = document.createElement("div");
    content.className = "message-content";

    const head = document.createElement("div");
    head.className = "message-head";

    const name = document.createElement("span");
    name.className = "message-name";
    name.textContent = profile.username || "成员";

    const time = document.createElement("span");
    time.className = "message-time";
    time.textContent = formatTime(message.created_at);

    head.appendChild(name);
    if (profile.role === "admin") {
      const badge = document.createElement("span");
      badge.className = "admin-badge";
      badge.textContent = "管理员";
      head.appendChild(badge);
    }
    head.appendChild(time);

    const text = String(message.body || "");
    const rpsMatch = /^(✊|✌️|✋) 随机手势：(石头|剪刀|布)$/.exec(text);
    const emojiMatch = /^(😄|😢|😠|😌) (开心|伤心|生气|满足)$/.exec(text);
    const coinMatch = /^🪙 抛出了(正面|反面)$/.exec(text);
    const diceMatch = /^🎲 掷出了 ([1-6]) 点$/.exec(text);
    if (message.image_path) {
      article.classList.add("message-image");
      const image = document.createElement("img");
      image.className = "message-image-file";
      image.alt = "图片";
      image.loading = "lazy";
      if (message.image_url) {
        image.src = message.image_url;
        const link = document.createElement("a");
        link.className = "message-image-link";
        link.href = message.image_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.appendChild(image);
        content.append(head, link);
      } else {
        image.alt = "图片加载失败";
        content.append(head, image);
      }
      if (text && text !== "[图片]") {
        const caption = document.createElement("p");
        caption.className = "message-body";
        caption.textContent = text;
        content.appendChild(caption);
      }
    } else if (emojiMatch) {
      const emotion = { "开心": "happy", "伤心": "sad", "生气": "angry", "满足": "satisfied" }[emojiMatch[2]];
      article.classList.add("message-emoji", "emotion-" + emotion);
      content.append(head, buildEmojiCard(emojiMatch[1], emojiMatch[2], playAnimation));
    } else if (rpsMatch) {
      article.classList.add("message-rps");
      content.append(head, buildRpsCard(rpsMatch, playAnimation));
    } else if (coinMatch) {
      article.classList.add("message-coin");
      content.append(head, buildCoinCard(coinMatch[1], playAnimation));
    } else if (diceMatch) {
      article.classList.add("message-dice");
      const label = document.createElement("p");
      label.className = "message-body";
      label.textContent = message.body;
      content.append(head, buildChatDie(Number(diceMatch[1]), playAnimation), label);
    } else {
      const body = document.createElement("p");
      body.className = "message-body";
      body.textContent = message.body;
      content.append(head, body);
    }

    article.append(avatar, content);
    return article;
  }

  function isNearBottom() {
    if (!messageList) return true;
    return messageList.scrollHeight - messageList.scrollTop - messageList.clientHeight < 140;
  }

  function scrollToBottom(force) {
    if (!messageList) return;
    if (force || isNearBottom()) {
      messageList.scrollTop = messageList.scrollHeight;
      if (document.visibilityState === "visible") markRead();
    }
  }

  function applyMessageSearch() {
    if (!chatSearch) return;
    const query = chatSearch.value.trim().toLowerCase();
    messageList.querySelectorAll(".message").forEach((article) => {
      article.hidden = Boolean(query) && !article.textContent.toLowerCase().includes(query);
    });
  }

  async function attachSignedUrls(messages) {
    const withImages = (messages || []).filter(
      (message) => message && message.image_path && !message.image_url
    );
    if (!withImages.length) return;
    const paths = Array.from(new Set(withImages.map((message) => message.image_path)));
    try {
      const { data, error } = await client.storage
        .from("chat-images")
        .createSignedUrls(paths, 3600);
      if (error) return;
      const signed = new Map((data || []).map((item) => [item.path, item.signedUrl]));
      withImages.forEach((message) => {
        const url = signed.get(message.image_path);
        if (url) message.image_url = url;
      });
    } catch (error) {}
  }

  function addMessage(message, silent, animate) {
    if (!message || messageIds.has(message.id)) return;
    messageIds.add(message.id);
    const stick = isMine(message) || isNearBottom();
    const article = buildMessage(message, animate !== false);
    const placeholder = messageList.querySelector(".chat-empty");
    if (placeholder) placeholder.remove();
    messageList.appendChild(article);
    if (window.EmperorTheme) window.EmperorTheme.decorate(article, animate !== false);
    applyMessageSearch();

    if (!silent && !isMine(message)) {
      playBeep();
      showBrowserNotification(message);
      if (!stick || document.hidden) {
        unreadCount += 1;
        updateTitle();
        if (jumpLatestButton) jumpLatestButton.hidden = false;
      }
    }

    if (stick || isMine(message)) scrollToBottom(true);
  }

  function updateMessage(message) {
    if (!message) return;
    const article = messageList.querySelector('[data-id="' + message.id + '"]');
    if (!article) return;
    if (message.deleted_at) {
      article.className = "message message-deleted";
      article.innerHTML = "";
      article.appendChild(buildDeletedNotice());
      applyMessageSearch();
      return;
    }
    const body = article.querySelector(".message-body");
    if (body) body.textContent = message.body;
  }

  function renderMessages(messages) {
    messageList.innerHTML = "";
    messageIds = new Set();
    if (!messages.length) {
      const empty = document.createElement("div");
      empty.className = "chat-empty";
      empty.textContent = "还没有消息，打个招呼吧。";
      messageList.appendChild(empty);
    } else {
      messages.forEach((message) => addMessage(message, true, false));
    }
    scrollToBottom(true);
  }

  async function loadChatData() {
    const [profileResult, messageResult, countResult] = await Promise.all([
      client.from("profiles").select("*"),
      client
        .from("messages")
        .select("*")
        .eq("room_id", roomId())
        .order("created_at", { ascending: false })
        .limit(100),
      client
        .from("room_members")
        .select("*", { count: "exact", head: true })
        .eq("room_id", roomId()),
    ]);

    if (profileResult.error) throw profileResult.error;
    if (messageResult.error) throw messageResult.error;
    if (countResult.error) throw countResult.error;

    profiles = new Map((profileResult.data || []).map((profile) => [profile.id, profile]));
    if (memberCount) {
      const isPublic = Boolean(currentRoom && currentRoom.kind === "public");
      memberCount.textContent = isPublic ? "—" : String(countResult.count || 0);
      const memberRow = memberCount.closest("div");
      if (memberRow) memberRow.hidden = isPublic;
    }

    const messages = (messageResult.data || []).slice().reverse();
    oldestCreatedAt = messages.length ? messages[0].created_at : null;
    if (loadOlderButton) loadOlderButton.hidden = messages.length < 100;
    await attachSignedUrls(messages);
    renderMessages(messages);
  }

  async function loadOlderMessages() {
    if (!oldestCreatedAt || loadingOlder || !loadOlderButton) return;
    if (!viewerHasFullHistory()) {
      openVipViewerModal();
      return;
    }
    loadingOlder = true;
    loadOlderButton.disabled = true;
    const previousHeight = messageList.scrollHeight;

    try {
      const { data, error } = await client
        .from("messages")
        .select("*")
        .eq("room_id", roomId())
        .lt("created_at", oldestCreatedAt)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      const older = (data || []).slice().reverse();
      await attachSignedUrls(older);
      const fragment = document.createDocumentFragment();
      older.forEach((message) => {
        if (messageIds.has(message.id)) return;
        messageIds.add(message.id);
        fragment.appendChild(buildMessage(message));
      });

      const first = messageList.firstElementChild;
      messageList.insertBefore(fragment, first);
      if (older.length) oldestCreatedAt = older[0].created_at;
      loadOlderButton.hidden = older.length < 50;
      messageList.scrollTop += messageList.scrollHeight - previousHeight;
    } catch (error) {
      showToast("加载历史消息失败：" + error.message);
    } finally {
      loadingOlder = false;
      loadOlderButton.disabled = false;
    }
  }

  function subscribe() {
    if (channel) {
      client.removeChannel(channel);
      channel = null;
    }

    setConnection("JOINING");
    channel = client
      .channel("room-" + roomId(), {
        config: { presence: { key: currentUser.id } },
      })
      .on("presence", { event: "sync" }, updatePresence)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: "room_id=eq." + roomId(),
        },
        async (payload) => {
          const message = payload.new;
          if (!profiles.has(message.user_id)) {
            const profile = await loadProfile(message.user_id);
            if (profile) profiles.set(profile.id, profile);
          }
          await attachSignedUrls([message]);
          addMessage(message);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: "room_id=eq." + roomId(),
        },
        (payload) => updateMessage(payload.new)
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
        },
        (payload) => {
          profiles.set(payload.new.id, payload.new);
          syncEmperorMessages();
          if (window.EmperorTheme) window.EmperorTheme.refresh();
          if (!currentUser || payload.new.id !== currentUser.id) return;
          currentProfile = payload.new;
          applyTheme();
          setFrozen(payload.new);
          updateVipViewerStatus();
          if (profileFrozen(payload.new)) showToast("账号已被冻结。");
        }
      )
      .subscribe(async (status) => {
        setConnection(status);
        if (status === "SUBSCRIBED") {
          try {
            await channel.track({
              user_id: currentUser.id,
              username: currentProfile.username || "成员",
              role: currentProfile.role || "member",
              show_admin: currentProfile.role === "admin" ? adminVisible : true,
            });
          } catch (error) {}
          updatePresence();
        }
      });
  }

  async function enterChat(session) {
    if (!session || !session.user || entering) return;
    if (currentUser && currentUser.id === session.user.id && channel) {
      if (inviteFlow) showPassword();
      return;
    }

    entering = true;
    currentUser = session.user;

    try {
      try {
        await client.rpc("cleanup_expired_freezes");
      } catch (error) {}
      const profile = await loadProfile(currentUser.id);
      if (!profile) {
        showAuth("账号资料还没创建好，请稍后刷新；如果一直这样，联系管理员。");
        return;
      }

      currentProfile = profile;
      applyTheme();
      userName.textContent = profile.username || session.user.email || "成员";
      userArea.hidden = false;
      adminLink.hidden = profile.role !== "admin";
      if (adminPresenceRow) adminPresenceRow.hidden = profile.role !== "admin";
      if (adminVisibleToggle) adminVisibleToggle.checked = adminVisible;
      setFrozen(profile);
      updateVipViewerStatus();
      hideOverlays();

      await loadRooms();
      const invitedRoom = await redeemInviteIfAny();
      if (invitedRoom) {
        await loadRooms();
        await switchRoom(invitedRoom, true);
      } else if (currentRoom) {
        await switchRoom(currentRoom.id, false);
      }
      updateComposerState();
      unreadCount = 0;
      updateTitle();
      clearInterval(roomPollTimer);
      roomPollTimer = window.setInterval(() => {
        loadRooms().catch(() => {});
        refreshUnreadDots();
        refreshPendingBadges();
      }, 60000);

      if (inviteFlow) {
        showPassword();
      }
    } catch (error) {
      showAuth(translateAuthError(error.message));
    } finally {
      entering = false;
    }
  }

  function resolveLoginEmail(value) {
    const text = value.trim();
    if (text.includes("@")) return text;
    const domain = cfg.usernameDomain || "syz-chat.local";
    return text.toLowerCase() + "@" + domain;
  }

  async function signIn(event) {
    event.preventDefault();
    failAuth("");
    const submit = loginForm.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      const { error } = await client.auth.signInWithPassword({
        email: resolveLoginEmail($("#login-email").value),
        password: $("#login-password").value,
      });
      if (error) {
        failAuth(translateAuthError(error.message));
      }
    } finally {
      submit.disabled = false;
    }
  }

  async function signUp(event) {
    event.preventDefault();
    if (!allowSignup) return;
    if (registerError) registerError.textContent = "";
    if (registerMessage) registerMessage.textContent = "";

    const email = $("#register-email").value.trim();
    const password = $("#register-password").value;
    const confirm = $("#register-password-confirm").value;

    if (!captchaInput || captchaInput.value.trim().toUpperCase() !== captchaCode) {
      registerError.textContent = "图形验证码不对。";
      drawCaptcha();
      return;
    }

    if (password.length < 8) {
      registerError.textContent = "密码至少 8 位。";
      return;
    }
    if (password !== confirm) {
      registerError.textContent = "两次输入的密码不一样。";
      return;
    }

    const submit = registerForm.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: new URL("./", window.location.href).href,
        },
      });

      if (error) {
        registerError.textContent = translateAuthError(error.message);
        return;
      }

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        switchAuthTab("login");
        if (authError) authError.textContent = "这个邮箱已经注册过了，直接登录。";
        return;
      }

      if (data.session) {
        registerMessage.textContent = "注册成功，正在进入……";
      } else {
        switchAuthTab("login");
        if (authError) {
          authError.textContent = "注册成功。确认邮件已经发出，点邮件里的链接后再登录。";
        }
      }
    } finally {
      submit.disabled = false;
    }
  }

  async function setPassword(event) {
    event.preventDefault();
    if (passwordError) passwordError.textContent = "";
    const password = $("#new-password").value;
    const confirm = $("#new-password-confirm").value;

    if (password.length < 8) {
      passwordError.textContent = "密码至少 8 位。";
      return;
    }
    if (password !== confirm) {
      passwordError.textContent = "两次输入的密码不一样。";
      return;
    }

    const submit = passwordForm.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        passwordError.textContent = translateAuthError(error.message);
        return;
      }
      inviteFlow = false;
      hideOverlays();
      history.replaceState(null, "", window.location.pathname);
      showToast("密码已设置，可以开始聊天了。");
      input.focus();
    } finally {
      submit.disabled = false;
    }
  }

  function isLocalEmail(email) {
    const domain = (cfg.usernameDomain || "syz-chat.local").toLowerCase();
    return String(email || "").trim().toLowerCase().endsWith("@" + domain);
  }

  async function sendPasswordReset(rawValue, errorTarget, messageTarget) {
    const raw = String(rawValue || "").trim();
    if (!raw) {
      if (errorTarget) errorTarget.textContent = "先填写邮箱或用户名。";
      return;
    }
    const email = resolveLoginEmail(raw);
    if (isLocalEmail(email)) {
      if (errorTarget) errorTarget.textContent = "这是本地账号，没有邮箱，请联系管理员重置密码。";
      return;
    }
    if (errorTarget) errorTarget.textContent = "";
    if (messageTarget) messageTarget.textContent = "";
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("./", window.location.href).href,
    });
    if (error) {
      if (errorTarget) errorTarget.textContent = translateAuthError(error.message);
      return;
    }
    if (messageTarget) messageTarget.textContent = "重置邮件已发送，请检查邮箱（包括垃圾箱）。";
  }

  async function changePassword(event) {
    event.preventDefault();
    if (changePasswordError) changePasswordError.textContent = "";
    if (changePasswordMessage) changePasswordMessage.textContent = "";
    const oldPassword = changePasswordOld ? changePasswordOld.value : "";
    const password = $("#change-password").value;
    const confirm = $("#change-password-confirm").value;

    if (!oldPassword) {
      changePasswordError.textContent = "先输入当前密码。";
      return;
    }
    if (password.length < 8) {
      changePasswordError.textContent = "密码至少 8 位。";
      return;
    }
    if (password !== confirm) {
      changePasswordError.textContent = "两次输入的密码不一样。";
      return;
    }
    if (!currentUser || !currentUser.email) {
      changePasswordError.textContent = "当前账号没有可用的登录邮箱。";
      return;
    }

    const submit = changePasswordForm.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      const { error: verifyError } = await client.auth.signInWithPassword({
        email: currentUser.email,
        password: oldPassword,
      });
      if (verifyError) {
        changePasswordError.textContent = "当前密码不正确。";
        return;
      }

      const { error } = await client.auth.updateUser({ password });
      if (error) {
        changePasswordError.textContent = translateAuthError(error.message);
        return;
      }
      changePasswordForm.reset();
      changePasswordMessage.textContent = "密码已修改。";
    } finally {
      submit.disabled = false;
    }
  }

  async function signOutAll() {
    if (!window.confirm("确定退出所有设备吗？其他设备会立即掉线。")) return;
    await client.auth.signOut({ scope: "global" });
    window.location.reload();
  }

  async function sendImageMessage() {
    if (!currentUser || !currentProfile || !pendingImage || imageUploading) return;
    if (profileFrozen(currentProfile)) {
      setFrozen(currentProfile);
      return;
    }
    const now = Date.now();
    if (now - lastSentAt < 2500) {
      showToast("慢一点，2 秒后再发。");
      return;
    }
    const caption = input.value.trim();
    if (caption.length > 2000) {
      showToast("消息最多 2000 字。");
      return;
    }
    const body = caption || "[图片]";
    const file = pendingImage;
    const extensions = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/gif": "gif",
      "image/webp": "webp",
    };
    const extension = extensions[file.type] || "jpg";
    const random = window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : Date.now() + "-" + Math.random().toString(36).slice(2);
    const path = currentUser.id + "/" + random + "." + extension;
    const oldText = sendButton ? sendButton.textContent : "";
    imageUploading = true;
    if (sendButton) {
      sendButton.disabled = true;
      sendButton.textContent = "上传中…";
    }
    try {
      const { error: uploadError } = await client.storage
        .from("chat-images")
        .upload(path, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false,
        });
      if (uploadError) {
        showToast("图片上传失败：" + uploadError.message);
        return;
      }

      const { data: signed, error: signError } = await client.storage
        .from("chat-images")
        .createSignedUrl(path, 3600);
      if (signError || !signed || !signed.signedUrl) {
        try { await client.storage.from("chat-images").remove([path]); } catch (error) {}
        showToast("图片签名失败：" + (signError ? signError.message : "未知错误"));
        return;
      }

      const { data, error } = await client
        .from("messages")
        .insert({
          room_id: roomId(),
          user_id: currentUser.id,
          body,
          image_path: path,
        })
        .select("*")
        .single();
      if (error) {
        try { await client.storage.from("chat-images").remove([path]); } catch (removeError) {}
        showToast(translateMessageError(error.message));
        if (String(error.message).includes("account_frozen")) {
          currentProfile.status = "frozen";
          setFrozen(true);
        }
        return;
      }

      data.image_url = signed.signedUrl;
      clearPendingImage();
      input.value = "";
      storageSet("syz_chat_draft_" + currentUser.id + "_" + roomId(), "");
      charCount.textContent = "0 / 2000";
      resizeComposer();
      lastSentAt = Date.now();
      addMessage(data);
      input.focus();
    } finally {
      imageUploading = false;
      if (sendButton) sendButton.textContent = oldText || "发送";
      updateComposerState();
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!currentUser || !currentProfile) return;
    if (profileFrozen(currentProfile)) {
      setFrozen(currentProfile);
      return;
    }

    if (pendingImage) {
      await sendImageMessage();
      return;
    }

    const body = input.value.trim();
    if (!body) return;
    if (body.startsWith("/")) {
      executeCommand(body);
      return;
    }
    if (body.length > 2000) {
      showToast("消息最多 2000 字。");
      return;
    }

    const now = Date.now();
    if (now - lastSentAt < 2500) {
      showToast("慢一点，2 秒后再发。");
      return;
    }

    sendButton.disabled = true;
    try {
      const { data, error } = await client
        .from("messages")
        .insert({
          room_id: roomId(),
          user_id: currentUser.id,
          body,
        })
        .select("*")
        .single();

      if (error) {
        showToast(translateMessageError(error.message));
        if (String(error.message).includes("account_frozen")) {
          currentProfile.status = "frozen";
          setFrozen(true);
        }
        return;
      }

      input.value = "";
      storageSet("syz_chat_draft_" + currentUser.id + "_" + roomId(), "");
      charCount.textContent = "0 / 2000";
      resizeComposer();
      updateComposerState();
      lastSentAt = Date.now();
      addMessage(data);
      input.focus();
    } finally {
      updateComposerState();
    }
  }

  function updateCount() {
    charCount.textContent = input.value.length + " / 2000";
    charCount.style.color = input.value.length >= 1900 ? "#9b3c2d" : "";
    if (currentUser) storageSet("syz_chat_draft_" + currentUser.id + "_" + roomId(), input.value);
    resizeComposer();
    updateComposerState();
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  function bindEvents() {
    configureAuthUI();
    registerServiceWorker();
    loginForm.addEventListener("submit", signIn);
    registerForm.addEventListener("submit", signUp);
    passwordForm.addEventListener("submit", setPassword);
    tabLogin.addEventListener("click", () => switchAuthTab("login"));
    tabRegister.addEventListener("click", () => {
      switchAuthTab("register");
      drawCaptcha();
    });
    if (captchaRefresh) captchaRefresh.addEventListener("click", drawCaptcha);
    drawCaptcha();
    if (loginForgot) {
      loginForgot.addEventListener("click", () => {
        sendPasswordReset($("#login-email").value, authError, loginMessage);
      });
    }
    if (settingsForgot) {
      settingsForgot.addEventListener("click", () => {
        if (!currentUser || !currentUser.email) {
          if (changePasswordError) changePasswordError.textContent = "当前账号没有可用的登录邮箱。";
          return;
        }
        sendPasswordReset(currentUser.email, changePasswordError, changePasswordMessage);
      });
    }
    composer.addEventListener("submit", sendMessage);
    if (imageButton) {
      imageButton.addEventListener("click", () => {
        if (!imageButton.disabled && imageInput) imageInput.click();
      });
    }
    if (imageInput) {
      imageInput.addEventListener("change", () => {
        const file = imageInput.files && imageInput.files[0];
        imageInput.value = "";
        if (file) selectImage(file);
      });
    }
    if (imagePreviewRemove) imagePreviewRemove.addEventListener("click", clearPendingImage);
    input.addEventListener("input", updateCount);
    input.addEventListener("paste", (event) => {
      const items = event.clipboardData && event.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            selectImage(file);
          }
          break;
        }
      }
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        composer.requestSubmit();
      }
    });

    if (roomSelect) {
      roomSelect.addEventListener("change", () => switchRoom(roomSelect.value, true));
    }
    if (createRoomButton) createRoomButton.addEventListener("click", openCreateRoom);
    const createRoomMobile = $("#open-create-room-mobile");
    if (createRoomMobile) createRoomMobile.addEventListener("click", openCreateRoom);
    if (roomSettingsButton) roomSettingsButton.addEventListener("click", openRoomSettings);
    const roomSettingsMobile = $("#open-room-settings-mobile");
    if (roomSettingsMobile) roomSettingsMobile.addEventListener("click", openRoomSettings);
    if (createRoomClose) createRoomClose.addEventListener("click", closeCreateRoom);
    if (createRoomModal) {
      createRoomModal.addEventListener("click", (event) => {
        if (event.target === createRoomModal) closeCreateRoom();
      });
    }
    if (roomSettingsClose) roomSettingsClose.addEventListener("click", closeRoomSettings);
    if (roomSettingsModal) {
      roomSettingsModal.addEventListener("click", (event) => {
        if (event.target === roomSettingsModal) closeRoomSettings();
      });
    }
    if (createRoomForm) {
      createRoomForm.addEventListener("submit", createRoom);
      createRoomForm.addEventListener("change", (event) => {
        if (event.target.name !== "room-type") return;
        const paid = event.target.value === "paid";
        paidCodeWrap.hidden = !paid;
        $("#paid-code").required = paid;
      });
    }
    if (inviteForm) inviteForm.addEventListener("submit", inviteMember);
    if (createInviteLink) createInviteLink.addEventListener("click", generateInviteLink);
    if (capacityForm) capacityForm.addEventListener("submit", redeemCapacity);
    if (renewForm) renewForm.addEventListener("submit", renewCurrentRoom);
    if (leaveRoomButton) leaveRoomButton.addEventListener("click", leaveCurrentRoom);
    if (dissolveRoomButton) dissolveRoomButton.addEventListener("click", dissolveCurrentRoom);

    loadOlderButton.addEventListener("click", loadOlderMessages);
    jumpLatestButton.addEventListener("click", () => {
      scrollToBottom(true);
      markRead();
    });
    messageList.addEventListener("scroll", () => {
      if (isNearBottom()) markRead();
    });
    if (chatSearch) chatSearch.addEventListener("input", applyMessageSearch);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && isNearBottom()) markRead();
    });

    settingsButton.addEventListener("click", openSettings);
    settingsClose.addEventListener("click", closeSettings);
    gamesButton.addEventListener("click", openGames);
    commandsButton.addEventListener("click", openCommands);
    commandsClose.addEventListener("click", closeCommands);
    commandsModal.addEventListener("click", (event) => {
      if (event.target === commandsModal) closeCommands();
    });
    if (redeemButton) redeemButton.addEventListener("click", openRedeem);
    if (redeemClose) redeemClose.addEventListener("click", closeRedeem);
    if (redeemModal) {
      redeemModal.addEventListener("click", (event) => {
        if (event.target === redeemModal) closeRedeem();
      });
    }
    if (vipViewerClose) vipViewerClose.addEventListener("click", closeVipViewerModal);
    if (vipViewerModal) {
      vipViewerModal.addEventListener("click", (event) => {
        if (event.target === vipViewerModal) closeVipViewerModal();
      });
    }
    if (vipViewerRedeem) {
      vipViewerRedeem.addEventListener("click", () => {
        closeVipViewerModal();
        openRedeem();
      });
    }
    if (announcementButton) announcementButton.addEventListener("click", openAnnouncement);
    if (announcementClose) announcementClose.addEventListener("click", closeAnnouncement);
    if (announcementModal) {
      announcementModal.addEventListener("click", (event) => {
        if (event.target === announcementModal) closeAnnouncement();
      });
    }
    if (announcementEditButton) announcementEditButton.addEventListener("click", editAnnouncement);
    if (announcementForm) announcementForm.addEventListener("submit", saveAnnouncement);
    if (announcementCancel) announcementCancel.addEventListener("click", cancelAnnouncementEdit);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (settingsScreen && !settingsScreen.hidden) closeSettings();
      if (commandsModal && !commandsModal.hidden) closeCommands();
      if (redeemModal && !redeemModal.hidden) closeRedeem();
      if (vipViewerModal && !vipViewerModal.hidden) {
        closeVipViewerModal();
        return;
      }
      if (announcementModal && !announcementModal.hidden) {
        if (announcementEditing) cancelAnnouncementEdit();
        else closeAnnouncement();
        return;
      }
      if (createRoomModal && !createRoomModal.hidden) closeCreateRoom();
      if (roomSettingsModal && !roomSettingsModal.hidden) closeRoomSettings();
    });
    settingsScreen.addEventListener("click", (event) => {
      if (event.target === settingsScreen) closeSettings();
    });
    changePasswordForm.addEventListener("submit", changePassword);
    signoutAllButton.addEventListener("click", signOutAll);

    applyTheme();
    if (themeSelect) {
      themeSelect.addEventListener("change", () => {
        if (themeSelect.value === "emperor" && !emperorUnlocked()) {
          showToast("VIP - Dragon 需要先兑换主题码。");
          themeSelect.value = activeTheme();
          return;
        }
        themePreference = themeSelect.value;
        storageSet("syz_chat_theme", themePreference);
        applyTheme();
      });
    }

    soundToggle.checked = soundEnabled;
    soundToggle.addEventListener("change", () => {
      soundEnabled = soundToggle.checked;
      storageSet("syz_chat_sound", soundEnabled ? "1" : "0");
      if (soundEnabled) playBeep();
    });

    if (adminVisibleToggle) {
      adminVisibleToggle.addEventListener("change", async () => {
        adminVisible = adminVisibleToggle.checked;
        storageSet("syz_chat_admin_visible", adminVisible ? "1" : "0");
        if (channel && currentProfile && currentProfile.role === "admin") {
          try {
            await channel.track({
              user_id: currentUser.id,
              username: currentProfile.username || "成员",
              role: "admin",
              show_admin: adminVisible,
            });
          } catch (error) {}
          updatePresence();
        }
      });
    }

    notifyToggle.addEventListener("change", async () => {
      if (!notifyToggle.checked) {
        notifyEnabled = false;
        storageSet("syz_chat_notify", "0");
        return;
      }
      if (!("Notification" in window)) {
        notifyToggle.checked = false;
        showToast("当前浏览器不支持桌面通知。");
        return;
      }
      const permission = await Notification.requestPermission();
      notifyEnabled = permission === "granted";
      notifyToggle.checked = notifyEnabled;
      storageSet("syz_chat_notify", notifyEnabled ? "1" : "0");
      if (!notifyEnabled) showToast("通知权限没有开启。");
    });

    logoutButton.addEventListener("click", async () => {
      await client.auth.signOut();
      window.location.reload();
    });

    updateComposerState();
  }

  async function init() {
    if (!configured || !window.supabase) {
      showConfig();
      return;
    }

    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    bindEvents();

    if (linkError) {
      showAuth(decodeURIComponent(linkError.replace(/\+/g, " ")));
      return;
    }

    const { data } = await client.auth.getSession();
    let session = data.session;

    if (!session && (inviteFlow || initialQuery.get("code"))) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const retry = await client.auth.getSession();
      session = retry.data.session;
    }

    if (!session && initialQuery.get("code")) {
      const exchanged = await client.auth.exchangeCodeForSession(initialQuery.get("code"));
      if (exchanged.data && exchanged.data.session) {
        session = exchanged.data.session;
        inviteFlow = true;
      }
    }

    if (session) {
      await enterChat(session);
    } else {
      showAuth(inviteFlow ? "邀请链接无效或已过期，请让管理员重新邀请。" : "");
    }

    client.auth.onAuthStateChange((event, nextSession) => {
      if (event === "SIGNED_OUT") {
        currentUser = null;
        currentProfile = null;
        clearTimeout(freezeTimer);
        if (channel) {
          client.removeChannel(channel);
          channel = null;
        }
        showAuth("");
        return;
      }
      if (nextSession) {
        setTimeout(() => enterChat(nextSession), 0);
      }
    });
  }

  init().catch((error) => {
    console.error(error);
    if (configured) {
      showAuth("初始化失败：" + error.message);
    } else {
      showConfig();
    }
  });
})();
