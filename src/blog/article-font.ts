import type { MdOutlinedSegmentedButton } from "@material/web/labs/segmentedbutton/outlined-segmented-button.js";
import "@material/web/labs/segmentedbutton/outlined-segmented-button.js";
import "@material/web/labs/segmentedbuttonset/outlined-segmented-button-set.js";

class ArticleFontPicker extends HTMLElement {
  constructor() {
    super();
    this.addEventListener("segmented-button-set-selection", (event) => {
      const { button } = (event as CustomEvent<{ button: MdOutlinedSegmentedButton }>).detail;
      const font = button.dataset.font!;
      document.documentElement.dataset.readerFont = font;
      document.documentElement.dataset.articleFont = font;
      document.querySelectorAll<ArticleFontPicker>("article-font-picker").forEach((picker) => picker.syncSelection());
      try {
        localStorage.setItem("drwf-article-font", font);
      } catch {
        // The selection still works when storage is unavailable.
      }
    });
  }

  connectedCallback() {
    this.syncSelection();
  }

  private syncSelection() {
    const font = document.documentElement.dataset.articleFont;
    for (const button of this.querySelectorAll("md-outlined-segmented-button")) {
      button.selected = button.dataset.font === font;
    }
  }
}

customElements.define("article-font-picker", ArticleFontPicker);
