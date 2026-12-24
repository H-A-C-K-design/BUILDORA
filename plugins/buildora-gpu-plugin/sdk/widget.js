/**
 * Embeddable floating AI chat widget connecting external websites to a Buildora GPU NGINX Gateway.
 * Usage:
 *   <script src="http://localhost:8088/plugin/widget.js"></script>
 *   <script>BuildoraWidget.mount({ baseUrl: "http://localhost:8088/v1", apiKey: "bld_live_..." });</script>
 */
(function (globalScope) {
  function createEl(tag, styles, text) {
    var el = document.createElement(tag);
    if (styles) Object.assign(el.style, styles);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function mount(opts) {
    var cfg = opts || {};
    var baseUrl = String(cfg.baseUrl || "http://localhost:8088/v1").replace(/\/+$/, "");
    var apiKey = String(cfg.apiKey || "").trim();
    var model = String(cfg.model || "buildora-web-1.5b-local");
    var titleText = String(cfg.title || "Buildora GPU Assistant");

    if (!apiKey) {
      console.warn("[BuildoraWidget] Missing apiKey option.");
      return;
    }

    var btn = createEl("button", {
      position: "fixed",
      right: "20px",
      bottom: "20px",
      zIndex: "99999",
      background: "#111827",
      color: "#ffffff",
      border: "none",
      borderRadius: "9999px",
      padding: "12px 18px",
      fontFamily: "system-ui, sans-serif",
      fontSize: "13px",
      fontWeight: "600",
      cursor: "pointer",
      boxShadow: "0 10px 25px rgba(0,0,0,0.18)",
    }, "AI Assistant");

    var panel = createEl("div", {
      position: "fixed",
      right: "20px",
      bottom: "74px",
      width: "350px",
      maxWidth: "calc(100vw - 40px)",
      height: "440px",
      zIndex: "99999",
      background: "#ffffff",
      border: "1px solid #e5e7eb",
      borderRadius: "18px",
      boxShadow: "0 20px 50px rgba(0,0,0,0.18)",
      display: "none",
      flexDirection: "column",
      overflow: "hidden",
      fontFamily: "system-ui, sans-serif",
    });

    var header = createEl("div", {
      padding: "12px 14px",
      background: "#111827",
      color: "#ffffff",
      fontSize: "13px",
      fontWeight: "600",
    }, titleText);

    var log = createEl("div", {
      flex: "1",
      padding: "12px",
      overflowY: "auto",
      fontSize: "12px",
      lineHeight: "1.5",
      background: "#f9fafb",
      display: "flex",
      flexDirection: "column",
      gap: "8px",
    });

    var form = createEl("form", {
      display: "flex",
      gap: "6px",
      padding: "10px",
      borderTop: "1px solid #e5e7eb",
      background: "#ffffff",
    });

    var input = createEl("input", {
      flex: "1",
      padding: "8px 10px",
      border: "1px solid #d1d5db",
      borderRadius: "10px",
      fontSize: "12px",
    });
    input.placeholder = "Ask the GPU model...";

    var sendBtn = createEl("button", {
      padding: "8px 12px",
      background: "#111827",
      color: "#ffffff",
      border: "none",
      borderRadius: "10px",
      fontSize: "12px",
      cursor: "pointer",
    }, "Send");

    form.appendChild(input);
    form.appendChild(sendBtn);
    panel.appendChild(header);
    panel.appendChild(log);
    panel.appendChild(form);

    btn.addEventListener("click", function () {
      panel.style.display = panel.style.display === "none" ? "flex" : "none";
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      log.appendChild(createEl("div", {
        alignSelf: "flex-end",
        background: "#111827",
        color: "#ffffff",
        padding: "8px 10px",
        borderRadius: "12px",
        maxWidth: "85%",
      }, text));
      var replyEl = createEl("div", {
        alignSelf: "flex-start",
        background: "#ffffff",
        border: "1px solid #e5e7eb",
        color: "#111827",
        padding: "8px 10px",
        borderRadius: "12px",
        maxWidth: "85%",
        whiteSpace: "pre-wrap",
      }, "Thinking...");
      log.appendChild(replyEl);
      log.scrollTop = log.scrollHeight;

      try {
        var res = await fetch(baseUrl + "/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + apiKey,
          },
          body: JSON.stringify({
            model: model,
            messages: [{ role: "user", content: text }],
          }),
        });
        var json = await res.json();
        replyEl.textContent = res.ok
          ? (json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content) || "Empty response"
          : (json.error && json.error.message) || "Gateway error (" + res.status + ")";
      } catch (err) {
        replyEl.textContent = "Network error: " + (err && err.message ? err.message : "offline");
      }
      log.scrollTop = log.scrollHeight;
    });

    document.body.appendChild(btn);
    document.body.appendChild(panel);
  }

  globalScope.BuildoraWidget = { mount: mount };
})(typeof window !== "undefined" ? window : globalThis);
