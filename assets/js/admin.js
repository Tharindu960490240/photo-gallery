/* Studio: sign in, upload to Cloudinary, manage photo details in Supabase. */
(function () {
  const { CFG, configured, esc, src, fallbackAttr, ratio, exifLine, DEMO, db, categoriesOf, toast } = window.Lens;
  const $ = (s) => document.querySelector(s);

  const MAX_BYTES = 9.5 * 1024 * 1024; // Cloudinary free plan limit is 10 MB per image
  const MAX_EDGE = 4096;               // long edge after automatic resizing
  const PARALLEL = 3;

  let demo = false;
  let photos = [];
  let queue = [];   // { id, file, url, status, pct, error, position }
  let uploading = false;
  let editing = null;

  document.querySelectorAll(".js-brand").forEach((el) => (el.textContent = CFG.brand.name));
  document.title = `Studio — ${CFG.brand.name}`;

  /* =========================================================
     Sign in / out
     ========================================================= */
  const show = (id) => {
    $("#loginView").hidden = id !== "login";
    $("#appView").hidden = id !== "app";
  };

  async function boot() {
    const bg = DEMO[0];
    $("#loginBg").style.backgroundImage = `url("${src(bg, 1600)}"), url("${bg.src}")`;
    if (!configured) {
      $("#setupNote").hidden = false;
      $("#demoBtn").hidden = false;
      show("login");
      return;
    }
    const { data } = await db().auth.getSession();
    if (data.session) await enter(data.session.user);
    else show("login");
  }

  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#loginErr");
    err.textContent = "";
    if (!configured) { err.textContent = "Connect Supabase first, or try the sample studio below."; return; }
    const email = $("#email").value.trim(), password = $("#password").value;
    if (!email || !password) { err.textContent = "Enter your email and password."; return; }
    const btn = $("#loginBtn");
    btn.disabled = true; btn.textContent = "Signing in…";
    const { data, error } = await db().auth.signInWithPassword({ email, password });
    btn.disabled = false; btn.textContent = "Sign in";
    if (error) { err.textContent = error.message === "Invalid login credentials" ? "That email and password don't match." : error.message; return; }
    await enter(data.user);
  });

  $("#demoBtn").addEventListener("click", () => {
    demo = true;
    photos = DEMO.map((p) => ({ ...p }));
    $("#demoBanner").hidden = false;
    $("#who").textContent = "Sample mode";
    show("app");
    renderAll();
  });

  async function enter(user) {
    const { data: ok, error } = await db().rpc("is_admin");
    if (error || !ok) {
      await db().auth.signOut();
      show("login");
      $("#loginErr").textContent = error ? "Couldn't check your account: " + error.message : "This account doesn't have studio access.";
      return;
    }
    $("#who").textContent = user.email;
    show("app");
    await loadPhotos();
  }

  $("#logoutBtn").addEventListener("click", async () => {
    if (uploading && !window.confirm?.("Uploads are still running. Sign out anyway?")) return;
    if (!demo) await db().auth.signOut();
    demo = false; photos = []; queue = [];
    $("#demoBanner").hidden = true;
    $("#password").value = "";
    renderQueue();
    show("login");
  });

  /* =========================================================
     Data
     ========================================================= */
  async function loadPhotos() {
    $("#lib").innerHTML = `<li class="lib-empty">Loading your photos…</li>`;
    const { data, error } = await db().from("photos").select("*")
      .order("position", { ascending: true }).order("created_at", { ascending: false });
    if (error) { toast("Couldn't load photos: " + error.message, "err"); photos = []; }
    else photos = data || [];
    renderAll();
  }

  async function savePatch(p, patch) {
    if (demo) { Object.assign(p, patch); return true; }
    const { error } = await db().from("photos").update(patch).eq("id", p.id);
    if (error) { toast("Couldn't save: " + error.message, "err"); return false; }
    Object.assign(p, patch);
    return true;
  }

  async function removePhoto(p) {
    if (demo) { photos = photos.filter((x) => x !== p); return true; }
    const { error } = await db().from("photos").delete().eq("id", p.id);
    if (error) { toast("Couldn't delete: " + error.message, "err"); return false; }
    photos = photos.filter((x) => x !== p);
    const res = await db().functions.invoke("cloudinary", { body: { action: "delete", public_id: p.public_id } });
    if (res.error) toast("Removed from the website. The original file may still be in Cloudinary.", "err");
    return true;
  }

  async function saveOrder() {
    const changed = [];
    photos.forEach((p, i) => { if (p.position !== i) { p.position = i; changed.push(p); } });
    if (demo || !changed.length) return;
    const results = await Promise.all(changed.map((p) => db().from("photos").update({ position: p.position }).eq("id", p.id)));
    if (results.some((r) => r.error)) toast("Some positions didn't save. Refresh and try again.", "err");
    else toast("Order saved");
  }

  /* =========================================================
     Upload
     ========================================================= */
  const drop = $("#drop"), input = $("#fileInput");
  input.addEventListener("change", () => { addFiles([...input.files]); input.value = ""; });
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { if (hasFiles(e)) { e.preventDefault(); drop.classList.add("over"); } }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("over")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]); });
  // allow dropping anywhere on the page
  document.addEventListener("dragover", (e) => { if (hasFiles(e) && !$("#appView").hidden) e.preventDefault(); });
  document.addEventListener("drop", (e) => { if (hasFiles(e) && !$("#appView").hidden && !drop.contains(e.target)) { e.preventDefault(); addFiles([...e.dataTransfer.files]); } });
  function hasFiles(e) { return e.dataTransfer && [...e.dataTransfer.types].includes("Files"); }

  function addFiles(files) {
    const imgs = files.filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name));
    const skipped = files.length - imgs.length;
    imgs.forEach((file) => queue.push({ id: Math.random().toString(36).slice(2), file, url: URL.createObjectURL(file), status: "waiting", pct: 0 }));
    if (skipped) toast(`${skipped} file${skipped > 1 ? "s" : ""} skipped — not an image`, "err");
    renderQueue();
    if (imgs.length) $("#queueWrap").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  $("#clearQueue").addEventListener("click", () => {
    if (uploading) return;
    queue.forEach((q) => URL.revokeObjectURL(q.url));
    queue = [];
    renderQueue();
  });
  $("#queue").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rm]");
    if (!b || uploading) return;
    const q = queue.find((x) => x.id === b.dataset.rm);
    if (q) { URL.revokeObjectURL(q.url); queue = queue.filter((x) => x !== q); renderQueue(); }
  });

  const statusText = (q) => ({
    waiting: "Ready", preparing: "Preparing…", uploading: `Uploading ${q.pct}%`, saving: "Saving…", done: "Uploaded", fail: q.error || "Failed",
  }[q.status]);

  function renderQueue() {
    $("#queueWrap").hidden = !queue.length;
    $("#queue").innerHTML = queue.map((q) => `
      <li class="q ${q.status}" data-q="${q.id}">
        <img src="${esc(q.url)}" alt="" />
        <div><div class="q-name">${esc(q.file.name)}</div><div class="q-status">${esc(statusText(q))} · ${(q.file.size / 1048576).toFixed(1)} MB</div><div class="q-bar"><i style="width:${q.status === "done" ? 100 : q.pct}%"></i></div></div>
        ${uploading || q.status === "done" ? "<span></span>" : `<button class="q-x" data-rm="${q.id}" aria-label="Remove ${esc(q.file.name)}">✕</button>`}
      </li>`).join("");
    const pending = queue.filter((q) => q.status !== "done").length;
    const done = queue.filter((q) => q.status === "done").length;
    $("#queueTitle").textContent = uploading ? `Uploading… ${done} of ${queue.length} done`
      : pending ? `${pending} photo${pending > 1 ? "s" : ""} ready to upload` : `All ${done} uploaded`;
    const total = queue.length ? queue.reduce((s, q) => s + (q.status === "done" ? 100 : q.pct), 0) / queue.length : 0;
    $("#totalFill").style.width = total + "%";
    $("#startUpload").disabled = uploading || !pending;
    $("#clearQueue").disabled = uploading;
    $("#startUpload").textContent = queue.some((q) => q.status === "fail") && !queue.some((q) => q.status === "waiting") ? "Retry failed" : "Upload";
  }
  function updateQ(q) {
    const li = document.querySelector(`[data-q="${q.id}"]`);
    if (!li) return renderQueue();
    li.className = "q " + q.status;
    li.querySelector(".q-status").textContent = `${statusText(q)} · ${(q.file.size / 1048576).toFixed(1)} MB`;
    li.querySelector(".q-bar i").style.width = (q.status === "done" ? 100 : q.pct) + "%";
    const total = queue.reduce((s, x) => s + (x.status === "done" ? 100 : x.pct), 0) / queue.length;
    $("#totalFill").style.width = total + "%";
    if (uploading) $("#queueTitle").textContent = `Uploading… ${queue.filter((x) => x.status === "done").length} of ${queue.length} done`;
  }

  $("#startUpload").addEventListener("click", startUpload);
  window.addEventListener("beforeunload", (e) => { if (uploading) { e.preventDefault(); e.returnValue = ""; } });

  async function startUpload() {
    const todo = queue.filter((q) => q.status === "waiting" || q.status === "fail");
    if (!todo.length || uploading) return;
    uploading = true;
    const batch = {
      category: $("#bCat").value.trim(),
      title: $("#bTitle").value.trim(),
      description: $("#bDesc").value.trim(),
      published: $("#bPublish").checked,
    };
    // new photos go to the start of the gallery, in the order they were added
    const minPos = photos.reduce((m, p) => Math.min(m, p.position ?? 0), 0);
    todo.forEach((q, i) => { q.status = "waiting"; q.pct = 0; q.error = ""; q.position = minPos - todo.length + i; });
    renderQueue();

    let sig = null;
    if (!demo) {
      const res = await db().functions.invoke("cloudinary", { body: { action: "sign" } });
      if (res.error || !res.data?.signature) {
        uploading = false;
        todo.forEach((q) => { q.status = "fail"; q.error = "Upload service not reachable"; });
        renderQueue();
        toast("Couldn't start the upload. Check the Supabase function setup (README step 4).", "err");
        return;
      }
      sig = res.data;
    }

    let next = 0, ok = 0;
    const worker = async () => {
      while (next < todo.length) {
        const q = todo[next++];
        try { await uploadOne(q, batch, sig); ok++; }
        catch (err) { console.error(err); q.status = "fail"; q.error = friendly(err); updateQ(q); }
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, todo.length) }, worker));
    uploading = false;
    photos.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    renderQueue();
    renderAll();
    const failed = todo.length - ok;
    toast(failed ? `${ok} uploaded, ${failed} failed — press Retry` : `${ok} photo${ok > 1 ? "s" : ""} uploaded`, failed ? "err" : "");
    if (!failed) setTimeout(() => { if (!uploading && queue.every((q) => q.status === "done")) { queue.forEach((q) => URL.revokeObjectURL(q.url)); queue = []; renderQueue(); } }, 2500);
  }

  function friendly(err) {
    const m = String(err && err.message || err);
    if (/HEIC|decode|format/i.test(m)) return "Format not supported — export as JPEG";
    if (/network/i.test(m)) return "Connection lost — retry";
    return m.length > 60 ? m.slice(0, 60) + "…" : m;
  }

  async function uploadOne(q, batch, sig) {
    q.status = "preparing"; q.pct = 2; updateQ(q);
    const prep = await prepare(q.file);
    const title = batch.title || q.file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

    if (demo) {
      q.status = "uploading";
      for (let p = 5; p <= 100; p += 5) { q.pct = p; updateQ(q); await new Promise((r) => setTimeout(r, 40 + Math.random() * 60)); }
      photos.push({ id: "demo-" + q.id, demo: true, src: URL.createObjectURL(prep.blob), public_id: q.id, width: prep.width, height: prep.height,
        title, category: batch.category, description: batch.description, featured: false, published: batch.published, position: q.position, exif: prep.exif, created_at: new Date().toISOString() });
      q.status = "done"; updateQ(q);
      return;
    }

    q.status = "uploading"; q.pct = 5; updateQ(q);
    const up = await cloudinaryUpload(prep.blob, sig, (pct) => { q.pct = Math.max(5, Math.round(pct * 0.95)); updateQ(q); });
    q.status = "saving"; updateQ(q);
    const row = {
      public_id: up.public_id,
      width: prep.width || up.width,
      height: prep.height || up.height,
      title,
      category: batch.category || null,
      description: batch.description || null,
      published: batch.published,
      featured: false,
      position: q.position,
      exif: prep.exif,
    };
    const { data, error } = await db().from("photos").insert(row).select().single();
    if (error) throw new Error("Saved to Cloudinary but not the gallery: " + error.message);
    photos.push(data);
    q.status = "done"; q.pct = 100; updateQ(q);
  }

  function cloudinaryUpload(blob, sig, onProgress) {
    return new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append("file", blob);
      fd.append("api_key", sig.api_key);
      fd.append("timestamp", sig.timestamp);
      fd.append("signature", sig.signature);
      fd.append("folder", sig.folder);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloud_name)}/image/upload`);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 100);
      xhr.onload = () => {
        let body = {};
        try { body = JSON.parse(xhr.responseText); } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && body.public_id) resolve(body);
        else reject(new Error(body.error?.message || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error("Network error"));
      xhr.send(fd);
    });
  }

  /* Read camera details, measure, and shrink very large files. */
  async function prepare(file) {
    let exif = null;
    try {
      if (window.exifr) {
        const e = await window.exifr.parse(file, ["Make", "Model", "LensModel", "FocalLength", "FNumber", "ExposureTime", "ISO", "DateTimeOriginal"]);
        if (e) {
          exif = {};
          for (const k of ["Make", "Model", "LensModel", "FocalLength", "FNumber", "ExposureTime", "ISO"]) if (e[k] != null) exif[k] = typeof e[k] === "string" ? e[k].trim() : e[k];
          if (e.DateTimeOriginal instanceof Date && !isNaN(e.DateTimeOriginal)) exif.Taken = e.DateTimeOriginal.toISOString();
          if (!Object.keys(exif).length) exif = null;
        }
      }
    } catch { exif = null; }

    let bmp;
    try { bmp = await createImageBitmap(file); }
    catch { throw new Error("Can't decode this format (HEIC?) — export as JPEG"); }
    let width = bmp.width, height = bmp.height;

    const webFriendly = /^image\/(jpeg|png|webp)$/.test(file.type);
    if (webFriendly && file.size <= MAX_BYTES) { bmp.close?.(); return { blob: file, width, height, exif }; }

    let scale = Math.min(1, MAX_EDGE / Math.max(width, height));
    let blob = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const w = Math.round(width * scale), h = Math.round(height * scale);
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, 0, 0, w, h);
      for (const quality of [0.92, 0.86, 0.8]) {
        blob = await new Promise((r) => c.toBlob(r, "image/jpeg", quality));
        if (blob && blob.size <= MAX_BYTES) { bmp.close?.(); return { blob, width: w, height: h, exif }; }
      }
      scale *= 0.8;
    }
    bmp.close?.();
    throw new Error("File too large even after resizing");
  }

  /* =========================================================
     Library
     ========================================================= */
  const ICON = {
    star: '<svg class="star" viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>',
  };

  function renderAll() {
    const cats = [...new Set([...CFG.categories, ...categoriesOf(photos)])];
    $("#catList").innerHTML = cats.map((c) => `<option value="${esc(c)}"></option>`).join("");
    const sel = $("#catFilter"), cur = sel.value;
    sel.innerHTML = `<option value="">All categories</option>` + categoriesOf(photos).map((c) => `<option ${c === cur ? "selected" : ""}>${esc(c)}</option>`).join("");
    renderLib();
  }

  function filtered() {
    const q = $("#search").value.trim().toLowerCase(), c = $("#catFilter").value.toLowerCase();
    return photos.filter((p) => (!c || (p.category || "").toLowerCase() === c) && (!q || (p.title || "").toLowerCase().includes(q)));
  }

  function renderLib() {
    const list = filtered();
    const shown = photos.filter((p) => p.published).length;
    $("#libCount").textContent = photos.length ? `${photos.length} · ${shown} on website` : "";
    if (!photos.length) {
      $("#lib").innerHTML = `<li class="lib-empty"><strong>No photos yet</strong>Drop some into the box above to get started.</li>`;
      return;
    }
    if (!list.length) { $("#lib").innerHTML = `<li class="lib-empty">No photos match that search.</li>`; return; }
    const canDrag = list.length === photos.length;
    $("#lib").innerHTML = list.map((p) => `
      <li class="card${p.published ? "" : " hidden-photo"}" data-id="${esc(p.id)}" draggable="${canDrag}">
        <div class="thumb">
          <img src="${esc(src(p, 480))}"${fallbackAttr(p)} alt="" loading="lazy" />
          <div class="badges">${p.featured ? '<span class="badge feat">★ Header</span>' : ""}${p.published ? "" : '<span class="badge">Hidden</span>'}</div>
        </div>
        <div class="card-body">
          <div style="min-width:0"><div class="card-title">${esc(p.title || "Untitled")}</div><div class="card-cat">${esc(p.category || "No category")}</div></div>
          <div class="card-acts">
            <button class="act${p.featured ? " on" : ""}" data-act="feat" aria-pressed="${!!p.featured}" title="${p.featured ? "Remove from" : "Add to"} header slideshow" aria-label="Header slideshow">${ICON.star}</button>
            <button class="act" data-act="pub" aria-pressed="${!!p.published}" title="${p.published ? "Hide from" : "Show on"} website" aria-label="Visible on website">${p.published ? ICON.eye : ICON.eyeOff}</button>
            <button class="act" data-act="edit" title="Edit details" aria-label="Edit details">${ICON.edit}</button>
          </div>
        </div>
      </li>`).join("");
  }
  $("#search").addEventListener("input", renderLib);
  $("#catFilter").addEventListener("change", renderLib);

  $("#lib").addEventListener("click", async (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    const p = photos.find((x) => String(x.id) === card.dataset.id);
    const act = e.target.closest("[data-act]")?.dataset.act || "edit";
    if (act === "feat") { if (await savePatch(p, { featured: !p.featured })) { renderLib(); toast(p.featured ? "Added to header slideshow" : "Removed from header slideshow"); } }
    else if (act === "pub") { if (await savePatch(p, { published: !p.published })) { renderLib(); toast(p.published ? "Now visible on the website" : "Hidden from the website"); } }
    else openDrawer(p);
  });

  /* Drag to reorder */
  let dragId = null;
  const lib = $("#lib");
  lib.addEventListener("dragstart", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    dragId = card.dataset.id;
    card.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragId);
  });
  lib.addEventListener("dragover", (e) => {
    if (!dragId) return;
    e.preventDefault();
    lib.querySelectorAll(".drop-before,.drop-after").forEach((c) => c.classList.remove("drop-before", "drop-after"));
    const card = e.target.closest(".card");
    if (!card || card.dataset.id === dragId) return;
    const r = card.getBoundingClientRect();
    card.classList.add(e.clientX < r.left + r.width / 2 ? "drop-before" : "drop-after");
  });
  lib.addEventListener("drop", async (e) => {
    if (!dragId) return;
    e.preventDefault();
    const target = lib.querySelector(".drop-before,.drop-after");
    if (target) {
      const from = photos.findIndex((p) => String(p.id) === dragId);
      const [moved] = photos.splice(from, 1);
      let to = photos.findIndex((p) => String(p.id) === target.dataset.id);
      if (target.classList.contains("drop-after")) to++;
      photos.splice(to, 0, moved);
      renderLib();
      await saveOrder();
    }
  });
  lib.addEventListener("dragend", () => {
    dragId = null;
    lib.querySelectorAll(".dragging,.drop-before,.drop-after").forEach((c) => c.classList.remove("dragging", "drop-before", "drop-after"));
  });

  /* =========================================================
     Edit drawer
     ========================================================= */
  const drawer = $("#drawer"), scrim = $("#scrim");
  function openDrawer(p) {
    editing = p;
    const dImg = $("#dImg");
    if (p.demo && p.remote) dImg.dataset.fallback = p.src; else delete dImg.dataset.fallback;
    dImg.src = src(p, 1200);
    $("#dTitle").value = p.title || "";
    $("#dCat").value = p.category || "";
    $("#dDesc").value = p.description || "";
    $("#dFeat").checked = !!p.featured;
    $("#dPub").checked = !!p.published;
    const ex = exifLine(p.exif);
    $("#dExif").textContent = ex.length ? "Camera: " + ex.join(" · ") : "";
    resetDelete();
    drawer.hidden = scrim.hidden = false;
    requestAnimationFrame(() => { drawer.classList.add("open"); scrim.classList.add("open"); });
    setTimeout(() => $("#dTitle").focus(), 300);
  }
  function closeDrawer() {
    drawer.classList.remove("open"); scrim.classList.remove("open");
    setTimeout(() => { drawer.hidden = scrim.hidden = true; }, 320);
    editing = null;
  }
  $("#drawerClose").addEventListener("click", closeDrawer);
  $("#dCancel").addEventListener("click", closeDrawer);
  scrim.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && editing) closeDrawer(); });

  $("#dSave").addEventListener("click", async () => {
    if (!editing) return;
    const btn = $("#dSave");
    btn.disabled = true; btn.textContent = "Saving…";
    const ok = await savePatch(editing, {
      title: $("#dTitle").value.trim(),
      category: $("#dCat").value.trim() || null,
      description: $("#dDesc").value.trim() || null,
      featured: $("#dFeat").checked,
      published: $("#dPub").checked,
    });
    btn.disabled = false; btn.textContent = "Save changes";
    if (ok) { renderAll(); closeDrawer(); toast("Changes saved"); }
  });

  $("#dTop").addEventListener("click", async () => {
    if (!editing) return;
    photos = [editing, ...photos.filter((p) => p !== editing)];
    renderLib();
    closeDrawer();
    await saveOrder();
  });

  // two-step delete (no browser pop-ups)
  let delTimer = null;
  function resetDelete() { clearTimeout(delTimer); const b = $("#dDelete"); b.classList.remove("confirm"); b.textContent = "Delete"; }
  $("#dDelete").addEventListener("click", async () => {
    const b = $("#dDelete");
    if (!b.classList.contains("confirm")) {
      b.classList.add("confirm"); b.textContent = "Tap again to delete forever";
      delTimer = setTimeout(resetDelete, 4000);
      return;
    }
    const p = editing;
    b.disabled = true;
    const ok = await removePhoto(p);
    b.disabled = false;
    if (ok) { closeDrawer(); renderAll(); toast("Photo deleted"); }
  });

  boot().catch((err) => { console.error(err); show("login"); $("#loginErr").textContent = "Something went wrong loading the studio: " + err.message; });
})();
