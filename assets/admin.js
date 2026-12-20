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

  const panel = $("#admin-panel");
  const authScreen = $("#admin-auth");
  const deniedScreen = $("#admin-denied");
  const configScreen = $("#admin-config");
  const usersBody = $("#users-body");
  const messagesBody = $("#messages-body");
  const auditBody = $("#audit-body");
  const roomsBody = $("#rooms-body");
  const codesBody = $("#codes-body");
  const adminMessage = $("#admin-message");
  const statUsers = $("#stat-users");
  const statFrozen = $("#stat-frozen");
  const statMessages = $("#stat-messages");
  const statRooms = $("#stat-rooms");
  const statCodes = $("#stat-codes");
  const logoutButton = $("#admin-logout");
  const refreshButton = $("#refresh-all");
  const userSearch = $("#user-search");
  const userFilter = $("#user-filter");
  const freezeDuration = $("#freeze-duration");
  const messageSearch = $("#message-search");
  const codeForm = $("#code-form");
  const codeKind = $("#code-kind");
  const codeUsername = $("#code-username");
  const codeNote = $("#code-note");
  const codeMessage = $("#code-message");
  const auditFilter = $("#audit-filter");
  const exportAudit = $("#export-audit");
  const exportAll = $("#export-all");

  let client = null;
  let currentUser = null;
  let currentProfile = null;
  let profiles = new Map();
  let allUsers = [];
  let allMessages = [];
  let allAudit = [];
  let allRooms = [];
  let allCodes = [];
  let roomMembers = new Map();
  let roomMap = new Map();

  function showOnly(element) {
    [panel, authScreen, deniedScreen, configScreen].forEach((node) => {
      if (node) node.hidden = node !== element;
    });
  }

  function setMessage(text) {
    adminMessage.textContent = text || "";
  }

  function friendlyAdminError(message) {
    const text = String(message || "");
    if (text.includes("admin_only")) return "当前账号不是管理员。";
    if (text.includes("user_not_found")) return "找不到这个用户名，先让对方注册。";
    if (text.includes("invalid_code_kind")) return "兑换码类型不对。";
    if (text.includes("code_generation_failed")) return "生成失败，请再试一次。";
    if (text.includes("code_rate_limit")) return "操作太频繁，等一分钟再试。";
    if (text.includes("room_not_found")) return "房间已经不存在。";
    if (text.includes("room_full")) return "房间人数已满。";
    if (text.includes("permission denied") || text.includes("JWT")) return "没有权限，重新登录管理员账号。";
    if (text.includes("does not exist")) return "数据库函数还没建好，先跑 SQL 迁移。";
    return text || "操作失败。";
  }

  function setCodeMessage(text, ok) {
    if (!codeMessage) return;
    codeMessage.textContent = text || "";
    codeMessage.classList.toggle("ok", Boolean(ok));
  }

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function actionLabel(action) {
    const labels = {
      freeze: "冻结账号",
      unfreeze: "解冻账号",
      delete_message: "删除消息",
      create_room: "创建房间",
      create_paid_room: "创建30天房",
      renew_room: "续期房间",
      upgrade_capacity: "扩容房间",
      add_member: "加入成员",
      request_join: "申请加入",
      approve_join: "同意申请",
      reject_join: "拒绝申请",
      remove_member: "移除成员",
      leave_room: "退出房间",
      delete_room: "解散房间",
      auto_delete_room: "到期删除房间",
      set_permanent: "设为永久",
      transfer_owner: "转让群主",
      create_room_invite: "生成邀请链接",
      redeem_room_invite: "使用邀请链接",
      create_room_code: "生成兑换码",
      code_attempt: "尝试兑换码",
      unlock_vip_viewer: "激活 VIP - Viewer",
    };
    return labels[action] || action;
  }

  function profileName(id) {
    const profile = profiles.get(id);
    return profile ? profile.username : id.slice(0, 8);
  }

  function roomName(id) {
    const room = roomMap.get(id);
    return room ? room.name : String(id || "").slice(0, 8);
  }

  function roomType(room) {
    if (room.kind === "public") return "公共";
    if (room.kind === "temporary") return "2小时";
    if (room.kind === "permanent") return "永久";
    return "30天";
  }

  function appendCell(row, text, className) {
    const cell = document.createElement("td");
    if (className) cell.className = className;
    if (text instanceof Node) cell.appendChild(text);
    else cell.textContent = text;
    row.appendChild(cell);
    return cell;
  }

  function makeButton(label, action, id, danger) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.id = id;
    if (danger) button.className = "danger";
    return button;
  }

  function renderUsers(data) {
    usersBody.innerHTML = "";
    profiles = new Map(data.map((profile) => [profile.id, profile]));

    const query = (userSearch ? userSearch.value : "").trim().toLowerCase();
    const status = userFilter ? userFilter.value : "all";
    const filtered = data.filter((profile) => {
      const matchesName = !query || String(profile.username || "").toLowerCase().includes(query);
      const matchesStatus = status === "all" || profile.status === status;
      return matchesName && matchesStatus;
    });

    filtered.forEach((profile) => {
      const row = document.createElement("tr");
      appendCell(row, profile.username);
      appendCell(row, profile.role);
      const frozen = profile.status === "frozen";
      const frozenText = frozen
        ? (profile.frozen_until ? "已冻结至 " + formatTime(profile.frozen_until) : "永久冻结")
        : "正常";
      appendCell(row, frozenText, frozen ? "status-frozen" : "status-active");
      appendCell(row, formatTime(profile.created_at));

      const actions = document.createElement("td");
      actions.className = "row-actions";
      if (profile.status === "active") {
        actions.appendChild(makeButton("冻结", "freeze", profile.id, true));
      } else {
        actions.appendChild(makeButton("解冻", "unfreeze", profile.id, false));
      }
      row.appendChild(actions);
      usersBody.appendChild(row);
    });

    if (!filtered.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 5;
      cell.className = "admin-empty";
      cell.textContent = "没有匹配的成员";
      row.appendChild(cell);
      usersBody.appendChild(row);
    }

    statUsers.textContent = String(data.length);
    statFrozen.textContent = String(data.filter((p) => p.status === "frozen").length);
  }

  function renderRooms(data) {
    roomsBody.innerHTML = "";
    data.forEach((room) => {
      const row = document.createElement("tr");
      appendCell(row, room.name);
      appendCell(row, roomType(room));
      appendCell(row, room.owner_id ? profileName(room.owner_id) : "—");
      const count = roomMembers.get(room.id) || 0;
      const capacity = room.kind === "public"
        ? "所有人"
        : Number(room.max_members) >= 1000000
          ? String(count) + " 人 · 不限"
          : String(count) + " / " + room.max_members;
      appendCell(row, capacity);
      appendCell(row, room.kind === "permanent" || room.kind === "public"
        ? "—"
        : formatTime(room.expires_at));

      const actions = document.createElement("td");
      actions.className = "row-actions";
      if (room.kind !== "public" && room.kind !== "permanent") {
        actions.appendChild(makeButton("设永久", "set_permanent", room.id, false));
      }
      if (room.kind !== "public") {
        actions.appendChild(makeButton("解散", "delete_room", room.id, true));
      }
      row.appendChild(actions);
      roomsBody.appendChild(row);
    });

    if (!data.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.className = "admin-empty";
      cell.textContent = "没有房间";
      row.appendChild(cell);
      roomsBody.appendChild(row);
    }
    if (statRooms) statRooms.textContent = String(data.length);
  }

  function renderCodes(data) {
    codesBody.innerHTML = "";
    data.forEach((item) => {
      const row = document.createElement("tr");
      const code = document.createElement("code");
      code.textContent = item.code;
      appendCell(row, code);
      appendCell(row,
        item.kind === "capacity_10" ? "扩容 10 人"
          : item.kind === "theme_emperor" ? "VIP 主题"
            : item.kind === "vip_viewer_30d" ? "VIP - Viewer（30 天）"
              : "30 天群");
      appendCell(row, item.assigned_username || "—");
      appendCell(row, item.status === "unused" ? "未使用" : item.status === "used" ? "已使用" : "已作废");
      appendCell(row, formatTime(item.expires_at));

      const actions = document.createElement("td");
      actions.className = "row-actions";
      const copy = document.createElement("button");
      copy.type = "button";
      copy.dataset.action = "copy_code";
      copy.dataset.code = item.code;
      copy.textContent = "复制";
      actions.appendChild(copy);
      if (item.status === "unused") {
        actions.appendChild(makeButton("作废", "revoke_code", item.id, true));
      }
      row.appendChild(actions);
      codesBody.appendChild(row);
    });

    if (!data.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.className = "admin-empty";
      cell.textContent = "还没有兑换码";
      row.appendChild(cell);
      codesBody.appendChild(row);
    }
    if (statCodes) {
      statCodes.textContent = String(data.filter((item) => item.status === "unused").length);
    }
  }

  function renderMessages(data) {
    messagesBody.innerHTML = "";
    const query = (messageSearch ? messageSearch.value : "").trim().toLowerCase();
    const filtered = data.filter((message) => {
      if (!query) return true;
      const name = profileName(message.user_id).toLowerCase();
      const body = String(message.body || "").toLowerCase();
      return name.includes(query) || body.includes(query);
    });

    filtered.forEach((message) => {
      const row = document.createElement("tr");
      appendCell(row, roomName(message.room_id));
      appendCell(row, profileName(message.user_id));

      const bodyCell = document.createElement("td");
      const body = message.deleted_at
        ? "已删除"
        : message.image_path
          ? (message.body && message.body !== "[图片]" ? "图片：" + message.body : "图片")
          : message.body;
      bodyCell.textContent = body.length > 160 ? body.slice(0, 160) + "…" : body;
      row.appendChild(bodyCell);

      appendCell(row, formatTime(message.created_at));

      const actions = document.createElement("td");
      actions.className = "row-actions";
      if (!message.deleted_at) {
        actions.appendChild(makeButton("删除", "delete_message", message.id, true));
      }
      row.appendChild(actions);
      messagesBody.appendChild(row);
    });

    if (!filtered.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 5;
      cell.className = "admin-empty";
      cell.textContent = "没有匹配的消息";
      row.appendChild(cell);
      messagesBody.appendChild(row);
    }
  }

  function renderAudit(data) {
    auditBody.innerHTML = "";
    const filter = auditFilter ? auditFilter.value : "all";
    const moderation = new Set(["freeze", "unfreeze", "delete_message"]);
    const roomActions = new Set([
      "create_room", "create_paid_room", "renew_room", "upgrade_capacity",
      "add_member", "request_join", "approve_join", "reject_join",
      "remove_member", "leave_room", "delete_room", "auto_delete_room",
      "set_permanent", "transfer_owner", "create_room_invite", "redeem_room_invite",
    ]);
    const filtered = data.filter((entry) => {
      if (filter === "all") return true;
      if (filter === "moderation") return moderation.has(entry.action);
      if (filter === "room") return roomActions.has(entry.action);
      if (filter === "code") return ["create_room_code", "code_attempt"].includes(entry.action);
      return true;
    });
    filtered.forEach((entry) => {
      const row = document.createElement("tr");
      appendCell(row, formatTime(entry.created_at));
      appendCell(row, actionLabel(entry.action));
      appendCell(row, entry.target_id || "");
      auditBody.appendChild(row);
    });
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

  async function loadAll() {
    setMessage("");
    if (refreshButton) refreshButton.disabled = true;

    try {
      try {
        await client.rpc("cleanup_expired_freezes");
      } catch (error) {}
      await cleanupOldHistory();
      const [userResult, messageResult, countResult, auditResult, roomResult, memberResult, codeResult] = await Promise.all([
        client
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: true }),
        client
          .from("messages")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        client
          .from("messages")
          .select("*", { count: "exact", head: true }),
        client
          .from("audit_log")
          .select("id, actor_id, action, target_id, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        client
          .from("rooms")
          .select("id, name, kind, is_public, owner_id, expires_at, max_members, created_at")
          .order("created_at", { ascending: true }),
        client
          .from("room_members")
          .select("room_id, user_id"),
        client
          .from("room_codes")
          .select("id, code, kind, assigned_username, status, expires_at, used_at, room_id")
          .order("created_at", { ascending: false }),
      ]);

      if (userResult.error) throw userResult.error;
      if (messageResult.error) throw messageResult.error;
      if (countResult.error) throw countResult.error;
      if (auditResult.error) throw auditResult.error;
      if (roomResult.error) throw roomResult.error;
      if (memberResult.error) throw memberResult.error;
      if (codeResult.error) throw codeResult.error;

      allUsers = userResult.data || [];
      allMessages = messageResult.data || [];
      allAudit = auditResult.data || [];
      allRooms = roomResult.data || [];
      allCodes = codeResult.data || [];
      roomMembers = new Map();
      (memberResult.data || []).forEach((member) => {
        roomMembers.set(member.room_id, (roomMembers.get(member.room_id) || 0) + 1);
      });
      roomMap = new Map(allRooms.map((room) => [room.id, room]));

      renderUsers(allUsers);
      renderRooms(allRooms);
      renderCodes(allCodes);
      renderMessages(allMessages);
      renderAudit(allAudit);
      statMessages.textContent = String(countResult.count || 0);
    } catch (error) {
      setMessage("加载失败：" + error.message);
    } finally {
      if (refreshButton) refreshButton.disabled = false;
    }
  }

  async function audit(action, targetId, detail) {
    const { error } = await client.from("audit_log").insert({
      actor_id: currentUser.id,
      action,
      target_id: targetId,
      detail: detail || null,
    });
    if (error) throw error;
  }

  async function freezeUser(id, nextStatus, username) {
    const verb = nextStatus === "frozen" ? "冻结" : "解冻";
    const minutes = nextStatus === "frozen" && freezeDuration ? Number(freezeDuration.value) : 0;
    const until = nextStatus === "frozen" && minutes > 0
      ? new Date(Date.now() + minutes * 60000).toISOString()
      : null;
    const durationText = nextStatus !== "frozen"
      ? ""
      : minutes > 0
        ? ` ${minutes >= 1440 ? Math.round(minutes / 1440) + " 天" : minutes >= 60 ? Math.round(minutes / 60) + " 小时" : minutes + " 分钟"}`
        : "（永久）";
    if (!window.confirm(`确定${verb} ${username}${durationText}吗？`)) return;

    setMessage("");
    const { error } = await client
      .from("profiles")
      .update({ status: nextStatus, frozen_until: until })
      .eq("id", id);

    if (error) {
      setMessage(`${verb}失败：` + error.message);
      return;
    }

    try {
      await audit(nextStatus === "frozen" ? "freeze" : "unfreeze", id, {
        username,
        frozen_until: until,
      });
    } catch (error) {
      setMessage("操作成功，但审计日志写入失败：" + error.message);
    }

    await loadAll();
    setMessage(`${username} 已${verb}。`);
  }

  async function deleteMessage(id) {
    if (!window.confirm("确定删除这条消息吗？")) return;
    setMessage("");
    const target = allMessages.find((message) => String(message.id) === String(id));

    const { error } = await client
      .from("messages")
      .update({
        body: "该消息已被删除",
        deleted_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      setMessage("删除失败：" + error.message);
      return;
    }

    if (target && target.image_path) {
      try {
        await client.storage.from("chat-images").remove([target.image_path]);
      } catch (error) {}
    }

    try {
      await audit("delete_message", String(id), null);
    } catch (error) {
      setMessage("消息已删除，但审计日志写入失败：" + error.message);
    }

    await loadAll();
    setMessage("消息已删除。");
  }

  async function setRoomPermanent(id) {
    if (!window.confirm("确定把这个房间设为永久吗？")) return;
    const { error } = await client.rpc("admin_set_room_permanent", { p_room_id: id });
    if (error) {
      setMessage("设置失败：" + friendlyAdminError(error.message));
      return;
    }
    await loadAll();
    setMessage("已设为永久房间。");
  }

  async function deleteRoom(id) {
    if (!window.confirm("确定解散这个房间吗？所有消息会一起删除。")) return;
    const { error } = await client.rpc("dissolve_room", { p_room_id: id });
    if (error) {
      setMessage("解散失败：" + friendlyAdminError(error.message));
      return;
    }
    await loadAll();
    setMessage("房间已解散。");
  }

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      setCodeMessage("已复制：" + code, true);
      setMessage("已复制兑换码：" + code);
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = code;
      document.body.appendChild(area);
      area.select();
      try { document.execCommand("copy"); } catch (copyError) {}
      area.remove();
      setCodeMessage("已复制：" + code, true);
    }
  }

  async function revokeCode(id) {
    if (!window.confirm("确定作废这个兑换码吗？")) return;
    const { error } = await client.rpc("admin_revoke_room_code", { p_code_id: id });
    if (error) {
      setMessage("作废失败：" + friendlyAdminError(error.message));
      return;
    }
    await loadAll();
    setMessage("兑换码已作废。");
  }

  async function generateCode(event) {
    event.preventDefault();
    const username = codeUsername.value.trim();
    if (!username) {
      setCodeMessage("请先填写用户名。");
      return;
    }
    setCodeMessage("");
    const submit = codeForm.querySelector("button[type=submit]");
    submit.disabled = true;
    submit.textContent = "生成中…";
    try {
      const { data, error } = await client.rpc("admin_create_room_code", {
        p_kind: codeKind.value,
        p_username: username,
        p_note: codeNote.value.trim() || null,
      });
      if (error) {
        const reason = friendlyAdminError(error.message);
        setCodeMessage("生成失败：" + reason);
        setMessage("生成失败：" + reason);
        return;
      }
      codeUsername.value = "";
      codeNote.value = "";
      await loadAll();
      setCodeMessage("已生成：" + data, true);
      setMessage("已生成兑换码：" + data);
    } finally {
      submit.disabled = false;
      submit.textContent = "生成兑换码";
    }
  }

  function exportAuditCsv() {
    const rows = [["时间", "操作", "对象", "操作人"]];
    allAudit.forEach((entry) => {
      rows.push([
        formatTime(entry.created_at),
        actionLabel(entry.action),
        entry.target_id || "",
        profileName(entry.actor_id),
      ]);
    });
    const csv = rows.map((row) => row.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "syz-chat-audit.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportAllData() {
    const payload = {
      exported_at: new Date().toISOString(),
      users: allUsers,
      rooms: allRooms,
      room_codes: allCodes,
      recent_messages: allMessages,
      audit_log: allAudit,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "syz-chat-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function bindActions() {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const id = button.dataset.id;
      const action = button.dataset.action;

      if (action === "freeze" || action === "unfreeze") {
        const profile = profiles.get(id);
        const username = profile ? profile.username : id;
        freezeUser(id, action === "freeze" ? "frozen" : "active", username);
      } else if (action === "delete_message") {
        deleteMessage(id);
      } else if (action === "set_permanent") {
        setRoomPermanent(id);
      } else if (action === "delete_room") {
        deleteRoom(id);
      } else if (action === "revoke_code") {
        revokeCode(id);
      } else if (action === "copy_code") {
        copyCode(button.dataset.code || "");
      }
    });

    refreshButton.addEventListener("click", loadAll);
    if (codeForm) codeForm.addEventListener("submit", generateCode);
    if (auditFilter) auditFilter.addEventListener("change", () => renderAudit(allAudit));
    if (exportAudit) exportAudit.addEventListener("click", exportAuditCsv);
    if (exportAll) exportAll.addEventListener("click", exportAllData);
    if (userSearch) userSearch.addEventListener("input", () => renderUsers(allUsers));
    if (userFilter) userFilter.addEventListener("change", () => renderUsers(allUsers));
    if (messageSearch) messageSearch.addEventListener("input", () => renderMessages(allMessages));
    logoutButton.addEventListener("click", async () => {
      await client.auth.signOut();
      window.location.href = "index.html";
    });
  }

  async function loadAdminProfile(id) {
    const { data, error } = await client
      .from("profiles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function init() {
    if (!configured || !window.supabase) {
      showOnly(configScreen);
      return;
    }

    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    bindActions();

    const { data } = await client.auth.getSession();
    if (!data.session) {
      showOnly(authScreen);
      return;
    }

    currentUser = data.session.user;
    currentProfile = await loadAdminProfile(currentUser.id);

    if (!currentProfile || currentProfile.role !== "admin") {
      showOnly(deniedScreen);
      return;
    }

    showOnly(panel);
    await loadAll();
  }

  init().catch((error) => {
    console.error(error);
    if (configured) {
      showOnly(authScreen);
      setTimeout(() => setMessage("初始化失败：" + error.message), 0);
    } else {
      showOnly(configScreen);
    }
  });
})();
