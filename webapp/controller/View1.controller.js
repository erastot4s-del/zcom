sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel"
], function (Controller, JSONModel) {
  "use strict";

  // ====> AJUSTA AQUÍ EL SELECTOR DEL BLOQUE EDITABLE DENTRO DE TU HTML <====
  var EDITABLE_SELECTOR = "#ex-textbox1"; // por ejemplo: "#ex-textbox1" ó "table.container.gridLayout"
  var EDITABLE_ID = "ex-textbox1";        // si usas query por ID, rellena el valor del ID

  return Controller.extend("canal.zedicioncomunicados.controller.View1", {

    onInit: function () {
      this.getView().setModel(new JSONModel({ html: "" }));
      this._initHelpModel();
      this.onLoadLocal();
      this._initRichTextEditor();
    },

    _initRichTextEditor: function () {
      var that = this;

      sap.ui.require([
        "sap/ui/richtexteditor/RichTextEditor",
        "sap/ui/richtexteditor/library"
      ], function (RTE, library) {
        var EditorType = library.EditorType;

        if (that.oRichTextEditor) { that.oRichTextEditor.destroy(); }

        that.oRichTextEditor = new RTE("myRTE", {
          editorType: EditorType.TinyMCE6,
          width: "100%",          // ocupa todo el ancho del VerticalLayout
          height: "600px",
          customToolbar: true,
          showGroupFont: true,
          showGroupLink: true,
          showGroupInsert: true,
          showGroupFontStyle: true,
          showGroupTextAlign: true,
          showGroupClipboard: true,
          showGroupStructure: true,
          showGroupUndo: true,
          value: "{/html}",

          ready: function () {
            this.addButtonGroup("styles").addButtonGroup("table");

            // ====== Limitar edición SÓLO al bloque EDITABLE_ID ======
            var ed = this.getNativeApi && this.getNativeApi();
            if (!ed) { return; }

            // Si tu selector no es #id, intenta localizar el elemento y darle un id fijo
            var ensureEditableId = function () {
              try {
                var body = ed.getBody();
                var node = ed.dom.select(EDITABLE_SELECTOR, body)[0];
                if (node && EDITABLE_ID && node.id !== EDITABLE_ID) {
                  node.id = EDITABLE_ID;
                }
              } catch (e) { /* ignore */ }
            };

            var placeCaretInside = function (atEnd) {
              var el = ed.dom.select("#" + EDITABLE_ID)[0] || ed.getBody();
              ed.selection.select(el, true);
              ed.selection.collapse(!!atEnd);
            };

            var keepInside = function () {
              ensureEditableId();
              var rng = ed.selection.getRng();
              var node = rng && (rng.commonAncestorContainer.nodeType === 1
                ? rng.commonAncestorContainer
                : rng.commonAncestorContainer.parentNode);

              if (!ed.dom.getParent(node, "#" + EDITABLE_ID)) {
                placeCaretInside(true);
                return false;
              }
              return true;
            };

            // Elimina cualquier nodo fuera del contenedor (párrafos sueltos)
            var pruneOutside = function () {
              ensureEditableId();
              var body = ed.getBody();
              var container = ed.dom.select("#" + EDITABLE_ID, body)[0] || body;

              // eliminar hermanos antes/después del contenedor
              var n;
              while ((n = container.previousSibling)) { body.removeChild(n); }
              while ((n = container.nextSibling)) { body.removeChild(n); }
            };

            // Eventos para cerrar “fugas” de contenido/selección
            ed.on("keydown", function (e) { if (!keepInside()) { e.preventDefault(); } });
            ed.on("paste",   function (e) { if (!keepInside()) { e.preventDefault(); } });
            ed.on("mousedown", function (e) {
              if (!ed.dom.getParent(e.target, "#" + EDITABLE_ID)) {
                e.preventDefault(); placeCaretInside(true);
              }
            });
            ed.on("input setcontent change", function () { pruneOutside(); });
            // Inicial
            pruneOutside();
            placeCaretInside(true);
          }
        });

        that.getView().byId("idVerticalLayout").addContent(that.oRichTextEditor);
      });
    },

    onLoadLocal: function () {
      var that = this;
      jQuery.ajax({
        url: sap.ui.require.toUrl("canal/zedicioncomunicados/localdata/template.html"),
        method: "GET",
        dataType: "text",
        success: function (sText) {
          try {
            // Parsear y extraer SÓLO el bloque editable
            var parser = new DOMParser();
            var doc = parser.parseFromString(sText, "text/html");
            var el = doc.querySelector(EDITABLE_SELECTOR);
            var htmlBlock = el ? el.outerHTML : (doc.body ? doc.body.innerHTML : sText);

            // Opcional: fluidez dentro del bloque (si tu bloque trae min-width/width fijos)
            htmlBlock = htmlBlock
              .replace(/min-width\s*:\s*\d+px/gi, "min-width: 0")
              .replace(/width\s*:\s*\d+px/gi, "width: 100%");

            that.getView().getModel().setProperty("/html", htmlBlock);
          } catch (e) {
            that.getView().getModel().setProperty("/html", sText);
          }
        }
      });
    },

    // --- utilidades que ya tenías ---
    onShowSource: function () {
      sap.ui.require(["sap/m/Dialog", "sap/m/Button", "sap/m/TextArea"], function (Dialog, Button, TextArea) {
        var sValue = this.getView().getModel().getProperty("/html") || "";
        this._oDlg && this._oDlg.destroy();
        this._oDlg = new Dialog({
          title: "Código HTML",
          contentWidth: "70vw",
          contentHeight: "85vh",
          resizable: true,
          draggable: true,
          content: [ new TextArea({ value: sValue, width: "100%", height: "55vh" }) ],
          beginButton: new Button({ text: "Cerrar", press: function(){ this.getParent().close(); }})
        });
        this.getView().addDependent(this._oDlg);
        this._oDlg.open();
      }.bind(this));
    },

    onCopy: function () {
      var sValue = this.getView().getModel().getProperty("/html") || "";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sValue);
      }
    },

    onDownload: function () {
      var sValue = this.getView().getModel().getProperty("/html") || "";
      sap.ui.require(["sap/ui/core/util/File"], function (FileUtil) {
        FileUtil.save(sValue, "contenido", "html", "text/html;charset=utf-8");
      });
    },

    onClear: function () {
      this.getView().getModel().setProperty("/html", "");
    },
    /*
    onPreview: function () {
      sap.ui.require(["sap/m/Dialog", "sap/m/Button", "sap/ui/core/HTML"], function (Dialog, Button, HTML) {
        var sHtml = this.getView().getModel().getProperty("/html") || "";
        this._oPrev && this._oPrev.destroy();
        this._oPrev = new Dialog({
          title: "Previsualización",
          contentWidth: "70vw",
          contentHeight: "85vh",
          resizable: true,
          draggable: true,
          content: [ new HTML({ content: sHtml }) ],
          beginButton: new Button({ text: "Cerrar", press: function(){ this.getParent().close(); }})
        });
        this.getView().addDependent(this._oPrev);
        this._oPrev.open();
      }.bind(this));
    },
    */

    onSend: function () {
      var sTipo = this.byId("txTipo")?.getText() || "";

      sap.ui.require([
        "sap/m/Dialog",
        "sap/m/Text",
        "sap/m/Button",
        "sap/m/VBox",
        "sap/ui/core/util/File"
      ], function (Dialog, Text, Button, VBox, FileUtil) {

        var sLine1 = "Se va a actualizar el Comunicado: " + sTipo;
        var sLine2 = "¿Desea continuar?";

        if (this._oConfirmDlg) { this._oConfirmDlg.destroy(); }

        this._oConfirmDlg = new Dialog({
          title: "Confirmación",
          contentWidth: "28rem",
          content: new VBox({
            items: [
              new Text({ text: sLine1, wrapping: true }),
              new Text({ text: sLine2, wrapping: true })
            ]
          }),
          beginButton: new Button({
            text: "Aceptar",
            type: "Emphasized",
            press: function () {
              var sHtml = this.getView().getModel().getProperty("/html") || "";
              FileUtil.save(sHtml, "Comunicado_" + sTipo, "html", "text/html;charset=utf-8");
              this._oConfirmDlg.close();
            }.bind(this)
          }),
          endButton: new Button({
            text: "Cancelar",
            press: function () { this._oConfirmDlg.close(); }.bind(this)
          }),
          afterClose: function () {
            this._oConfirmDlg.destroy();
            this._oConfirmDlg = null;
          }.bind(this)
        }).addStyleClass("sapUiContentPadding"); // << padding oficial
        // Opcional: para asegurar que no aparezca scroll horizontal
        this._oConfirmDlg.setHorizontalScrolling(false);

        this.getView().addDependent(this._oConfirmDlg);
        this._oConfirmDlg.open();
      }.bind(this));
    },

    onPreview: function () {
      // Construye la URL pública al PDF dentro de /webapp
      var sPdfUrl = sap.ui.require.toUrl("canal/zedicioncomunicados/localdata/160.pdf");
      // Ábrelo en una pestaña nueva
      window.open(sPdfUrl, "_blank");
      // Alternativa UI5 (equivalente):
      // sap.m.URLHelper.redirect(sPdfUrl, true);
    },

    // === NUEVO: datos de ayuda (puedes editar/añadir aquí los registros) ===
    _initHelpModel: function () {
      var aItems = [
        { codigo: "parr01", texto: "Texto del código parr01" },
        { codigo: "parr02", texto: "Texto del código parr02" },
        { codigo: "parr03", texto: "Texto del código parr03" },
        { codigo: "parr04", texto: "Texto del código parr04" },
        { codigo: "parr05", texto: "Texto del código parr05" },
        { codigo: "parr06", texto: "Texto del código parr06" },
        { codigo: "parr07", texto: "Texto del código parr07" }
      ];
      var oModel = new JSONModel({ items: aItems });
      this.getView().setModel(oModel, "help");
    },
    // ======================================================================

    // === NUEVO: util para copiar al portapapeles (con Toast) ===
    _copyToClipboard: function (sText) {
      sap.ui.require(["sap/m/MessageToast"], function (MessageToast) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(sText).then(function () {
            MessageToast.show("Texto copiado");
          }).catch(function () {
            MessageToast.show("No se pudo copiar");
          });
        } else {
          // Fallback simple
          var ta = document.createElement("textarea");
          ta.value = sText;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try {
            var ok = document.execCommand("copy");
            MessageToast.show(ok ? "Texto copiado" : "No se pudo copiar");
          } catch (e) {
            MessageToast.show("No se pudo copiar");
          }
          document.body.removeChild(ta);
        }
      });
    },
    // ======================================================================

    // === NUEVO: abre el pop-up con la tabla de ayuda ===
    onOpenHelpParagraphs: function () {
      // Guarda dónde está el cursor en el RTE antes de abrir el pop-up
      var ed = this.oRichTextEditor && this.oRichTextEditor.getNativeApi && this.oRichTextEditor.getNativeApi();
      if (ed) {
        try {
          this._rteBookmark = ed.selection.getBookmark(); // <-- bookmark TinyMCE
        } catch (e) {
          this._rteBookmark = null;
        }
      }
      var that = this;

      if (this._oHelpDlg) {
        this._oHelpDlg.open();
        return;
      }

      sap.ui.require([
        "sap/m/Dialog",
        "sap/m/Button",
        "sap/m/Table",
        "sap/m/Column",
        "sap/m/ColumnListItem",
        "sap/m/ObjectIdentifier",
        "sap/m/Text",
        "sap/m/Toolbar",
        "sap/m/ToolbarSpacer"
      ], function (Dialog, Button, Table, Column, ColumnListItem, ObjectIdentifier, Text, Toolbar, ToolbarSpacer) {

        // Tabla: permitir selección de una fila
        var oTable = new Table({
          growing: true,
          growingScrollToLoad: true,
          inset: false,
          mode: "SingleSelectMaster", // <-- NUEVO
          columns: [
            new Column({ header: new Text({ text: "Código" }), width: "8rem" }),
            new Column({ header: new Text({ text: "Texto" }) }),
            new Column({ header: new Text({ text: "" }), width: "5rem", hAlign: "End" })
          ]
        });

        // Template (mantén el tuyo; sólo añado seleccionar la fila al copiar)
        var oTemplate = new ColumnListItem({
          type: "Active", // permite click visual
          cells: [
            new ObjectIdentifier({ title: "{help>codigo}" }),
            new Text({ text: "{help>texto}", wrapping: true }),
            new Button({
              icon: "sap-icon://copy",
              type: "Transparent",
              tooltip: "Copiar texto",
              press: function (oEvent) {
                var oCtx = oEvent.getSource().getBindingContext("help");
                var sTxt = oCtx.getProperty("texto");
                that._copyToClipboard(sTxt);
                // marcar fila seleccionada
                var oItem = oEvent.getSource().getParent();
                oTable.setSelectedItem(oItem, true);
              }
            })
          ]
        });

        oTable.bindItems({
          path: "help>/items",
          template: oTemplate
        });

        that._oHelpDlg = new Dialog({
          title: "Párrafos de ayuda",
          contentWidth: "60rem",
          contentHeight: "30rem",
          resizable: true,
          draggable: true,
          content: [ oTable ],
          beginButton: new Button({
            text: "Insertar",
            type: "Emphasized",
            press: function () {
              var oSel = oTable.getSelectedItem();
              if (!oSel) {
                sap.ui.require(["sap/m/MessageToast"], function (MessageToast) {
                  MessageToast.show("Selecciona una fila para insertar");
                });
                return;
              }

              var sTxt = oSel.getBindingContext("help").getProperty("texto");
              var ed = that.oRichTextEditor && that.oRichTextEditor.getNativeApi && that.oRichTextEditor.getNativeApi();
              if (!ed) { return; }

              // Volver al editor, restaurar bookmark y insertar
              ed.focus();
              try {
                if (that._rteBookmark) {
                  ed.selection.moveToBookmark(that._rteBookmark);
                }
              } catch (e) {
                // si falla, caemos al final del bloque editable
                try {
                  var el = ed.dom.select("#" + (that.EDITABLE_ID || "ex-textbox1"))[0] || ed.getBody();
                  ed.selection.select(el, true);
                  ed.selection.collapse(false);
                } catch (ignore) {}
              }

              // Insertar el texto (mantiene el histórico de undo)
              ed.undoManager.transact(function () {
                ed.insertContent(sTxt);
              });

              // Opcional: actualizar bookmark tras insertar
              try { that._rteBookmark = ed.selection.getBookmark(); } catch (e) {}

              // Opcional: cerrar el diálogo
              // that._oHelpDlg.close();
            }
          }),
          endButton: new Button({
            text: "Cerrar",
            press: function () { that._oHelpDlg.close(); }
          })
        }).addStyleClass("sapUiContentPadding");

        that.getView().addDependent(that._oHelpDlg);
        that._oHelpDlg.open();
      });
    },

      
  });
});
