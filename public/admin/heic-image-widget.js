/* Campo de imagem individual com conversão automática de HEIC/HEIF para JPG.
   Usa o mesmo envio nativo do Decap: a foto é associada à entrada e gravada ao Publicar. */
(function () {
  if (!window.CMS || !window.IFInclusaoImage) return;
  var h = window.h;
  var tools = window.IFInclusaoImage;

  var box = { border: "2px dashed #2f7a4a", borderRadius: "10px", padding: "18px", textAlign: "center", cursor: "pointer", background: "#f3faf5", color: "#1f5133" };
  var preview = { width: "180px", height: "120px", objectFit: "cover", borderRadius: "8px", display: "block", background: "#eee" };
  var btn = { marginTop: "12px", background: "#2f7a4a", color: "#fff", border: "none", borderRadius: "6px", padding: "10px 16px", cursor: "pointer", fontWeight: "600" };
  var removeBtn = { marginTop: "8px", background: "#b71c1c", color: "#fff", border: "none", borderRadius: "6px", padding: "8px 12px", cursor: "pointer", fontWeight: "600" };
  var errorBox = { marginTop: "10px", padding: "10px 12px", borderRadius: "6px", background: "#fdecea", border: "1px solid #f5c2c0", color: "#8a1c14", fontSize: "14px" };
  var okBox = { marginTop: "10px", padding: "10px 12px", borderRadius: "6px", background: "#e8f5ec", border: "1px solid #b9dfc6", color: "#1f5133", fontSize: "14px" };

  var Control = window.createClass({
    getInitialState: function () { return { pending: null, busy: false, error: "", notice: "", over: false, local: "" }; },
    componentWillUnmount: function () {
      if (this.state.pending) URL.revokeObjectURL(this.state.pending.url);
      if (this.state.local) URL.revokeObjectURL(this.state.local);
    },
    clearPending: function () {
      if (this.state.pending) URL.revokeObjectURL(this.state.pending.url);
      this.setState({ pending: null, error: "", notice: "" });
    },
    addFiles: function (files) {
      if (this.state.busy || this.processing) return;
      var self = this;
      var file = files && files[0];
      if (!file) return;
      if (!tools.isImage(file)) {
        self.setState({ error: "O arquivo \"" + file.name + "\" não é uma imagem. Escolha JPG, PNG, WEBP, GIF ou HEIC.", notice: "" });
        return;
      }
      this.processing = true;
      self.setState({ busy: true, notice: tools.isHeic(file) ? "Convertendo foto HEIC..." : "Preparando foto...", error: "" });
      tools.fromHeic(file).then(function (converted) {
        self.processing = false;
        if (self.state.pending) URL.revokeObjectURL(self.state.pending.url);
        self.setState({ busy: false, pending: { file: converted, originalName: file.name, url: URL.createObjectURL(converted) }, notice: "", error: "" });
      }).catch(function (e) {
        self.processing = false;
        self.setState({ busy: false, notice: "", error: (e && e.message) || "Não foi possível preparar a foto. Tente novamente." });
      });
    },
    upload: async function () {
      if (this.state.busy || !this.state.pending) return;
      var self = this;
      var pending = this.state.pending;
      self.setState({ busy: true, error: "", notice: "" });
      try {
        var result = await tools.prepareAndPersist(self.props, pending.file);
        self.props.onChange(result.path);
        if (self.state.local) URL.revokeObjectURL(self.state.local);
        self.setState({ pending: null, busy: false, local: pending.url, notice: "Foto adicionada. Clique em Publicar para salvar no site." });
      } catch (e) {
        if (window.console) console.error("Falha ao adicionar foto:", e);
        self.setState({ busy: false, error: ((e && e.message) || "Não foi possível adicionar a foto. Tente novamente.") + " A foto continua na prévia para você tentar outra vez." });
      }
    },
    removeSaved: function () {
      if (this.state.busy) return;
      if (this.state.local) URL.revokeObjectURL(this.state.local);
      this.props.onChange("");
      this.setState({ local: "", notice: "Foto removida. Clique em Publicar para salvar a alteração.", error: "" });
    },
    render: function () {
      var self = this;
      var saved = typeof this.props.value === "string" ? this.props.value : "";
      var pending = this.state.pending;
      var input;
      return h("div", { className: this.props.classNameWrapper },
        saved ? h("div", { style: { marginBottom: "14px" } },
          h("div", { style: { fontWeight: "600", marginBottom: "8px" } }, "Foto atual"),
          h("img", { src: this.state.local || saved, alt: "Foto atual", style: preview }),
          h("button", { type: "button", style: removeBtn, disabled: this.state.busy, onClick: this.removeSaved }, "Remover foto")
        ) : null,
        h("div", {
          style: Object.assign({}, box, this.state.over ? { background: "#dff1e5" } : {}),
          onClick: function () { input && input.click(); },
          onDragOver: function (e) { e.preventDefault(); self.setState({ over: true }); },
          onDragLeave: function () { self.setState({ over: false }); },
          onDrop: function (e) { e.preventDefault(); self.setState({ over: false }); self.addFiles(e.dataTransfer.files); }
        },
          h("strong", null, saved ? "Arraste uma foto para substituir ou clique para selecionar" : "Arraste uma foto aqui ou clique para selecionar"),
          h("div", { style: { fontSize: "12px", marginTop: "4px" } }, "Aceita JPG, PNG, WEBP, GIF e HEIC do iPhone (até 10 MB)."),
          h("input", {
            type: "file", accept: "image/*,.heic,.heif", disabled: this.state.busy,
            onClick: function (e) { e.stopPropagation(); }, style: { display: "none" },
            ref: function (el) { input = el; },
            onChange: function (e) { self.addFiles(e.target.files); e.target.value = ""; }
          })
        ),
        pending ? h("div", { style: { marginTop: "12px" } },
          h("div", { style: { fontWeight: "600", marginBottom: "8px" } }, "Pronta para adicionar"),
          h("img", { src: pending.url, alt: pending.originalName, style: preview }),
          h("button", { type: "button", style: Object.assign({}, btn, this.state.busy ? { opacity: 0.6 } : {}), disabled: this.state.busy, onClick: this.upload }, this.state.busy ? "Adicionando..." : "Adicionar foto"),
          !this.state.busy ? h("button", { type: "button", style: Object.assign({}, removeBtn, { marginLeft: "8px" }), onClick: this.clearPending }, "Cancelar") : null
        ) : null,
        this.state.error ? h("div", { role: "alert", style: errorBox }, this.state.error) : null,
        this.state.notice ? h("div", { role: "status", style: okBox }, this.state.notice) : null,
        h("div", { style: { fontSize: "12px", marginTop: "10px", color: "#555" } }, "Fotos HEIC são convertidas para JPG antes do envio. A alteração é gravada quando você clica em Publicar.")
      );
    }
  });

  var Preview = window.createClass({
    render: function () {
      return this.props.value ? h("img", { src: this.props.value, alt: "", style: { maxWidth: "100%", maxHeight: "220px", objectFit: "contain" } }) : null;
    }
  });

  window.CMS.registerWidget("heicimage", Control, Preview);
})();
