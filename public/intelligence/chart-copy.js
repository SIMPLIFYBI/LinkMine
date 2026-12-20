(() => {
  const controlSelector = "[data-ym-copy-ui]";
  const chartSelector = ".chartcard, .chart, #chart, .map-explorer, #matrix, .model [aria-live], figure, .panel";

  const style = document.createElement("style");
  style.textContent = `
    .ym-chart-copy-bar{display:flex;justify-content:flex-end;align-items:center;gap:8px;min-height:28px;margin:0 0 8px;position:relative;z-index:2}
    .ym-chart-copy-button{appearance:none;display:inline-flex;align-items:center;min-height:26px;padding:3px 8px;border:1px solid var(--rule-2,var(--rule,#b9b9b2));border-radius:3px;background:var(--surface,var(--paper,#fff));color:var(--ink-2,var(--muted,#48515b));font:500 12px/1.2 var(--sans,var(--font-display,"IBM Plex Sans",system-ui,sans-serif));cursor:pointer}
    .ym-chart-copy-button:hover{border-color:var(--ink-2,#48515b);color:var(--ink,#16181b)}
    .ym-chart-copy-button:focus-visible{outline:2px solid var(--accent,#2a78d6);outline-offset:2px}
    .ym-chart-copy-status{font:12px/1.2 var(--sans,var(--font-display,"IBM Plex Sans",system-ui,sans-serif));color:var(--ink-2,var(--muted,#48515b))}
  `;
  document.head.appendChild(style);

  function hasVisualization(element) {
    return Boolean(element.querySelector("svg[role='img'], canvas, [role='img'], .track, .stack, .heat, .bar-track, .model-track, .waffle"));
  }

  function isVisible(element) {
    if (element.closest("[hidden]")) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function chartRoots() {
    const candidates = new Set(document.querySelectorAll(chartSelector));
    document.querySelectorAll("svg[role='img'], canvas").forEach((graphic) => {
      candidates.add(graphic.closest("figure, .panel, .chartcard, .chart") || graphic.parentElement);
    });

    const roots = [];
    for (const candidate of candidates) {
      if (!candidate || candidate.matches("svg, canvas") || !hasVisualization(candidate) || !isVisible(candidate)) continue;
      if (roots.some((root) => root === candidate || root.contains(candidate))) continue;
      roots.push(candidate);
    }
    return roots;
  }

  function copyComputedStyles(source, clone) {
    if (source.nodeType !== Node.ELEMENT_NODE || clone.nodeType !== Node.ELEMENT_NODE) return;
    const computed = getComputedStyle(source);
    for (const property of computed) {
      clone.style.setProperty(property, computed.getPropertyValue(property), computed.getPropertyPriority(property));
    }
    const sourceChildren = source.children;
    const cloneChildren = clone.children;
    for (let index = 0; index < sourceChildren.length; index += 1) {
      copyComputedStyles(sourceChildren[index], cloneChildren[index]);
    }
  }

  async function renderPng(element) {
    const bounds = element.getBoundingClientRect();
    const width = Math.ceil(bounds.width);
    const height = Math.ceil(bounds.height);
    if (!width || !height) throw new Error("This chart has no visible size.");

    const clone = element.cloneNode(true);
    copyComputedStyles(element, clone);
    clone.querySelectorAll(controlSelector).forEach((control) => control.remove());
    clone.style.setProperty("width", `${width}px`);
    clone.style.setProperty("height", `${height}px`);
    clone.style.setProperty("max-width", "none");
    clone.style.setProperty("margin", "0");
    if (getComputedStyle(element).backgroundColor === "rgba(0, 0, 0, 0)") {
      clone.style.setProperty("background-color", "#ffffff");
    }

    const markup = new XMLSerializer().serializeToString(clone);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 2}" height="${height * 2}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;overflow:hidden">${markup}</div></foreignObject></svg>`;
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const image = new Image();
    image.decoding = "async";
    image.src = svgUrl;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image rendering is unavailable in this browser.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The chart image could not be created.")), "image/png");
    });
  }

  function addCopyControl(element) {
    if (element.querySelector(controlSelector)) return;

    const bar = document.createElement("div");
    bar.className = "ym-chart-copy-bar";
    bar.setAttribute("data-ym-copy-ui", "");

    const status = document.createElement("span");
    status.className = "ym-chart-copy-status";
    status.setAttribute("aria-live", "polite");

    const button = document.createElement("button");
    button.className = "ym-chart-copy-button";
    button.type = "button";
    button.textContent = "Copy PNG";
    button.title = "Copy this chart as a PNG image";
    button.setAttribute("aria-label", "Copy this chart as a PNG image");
    button.addEventListener("click", async () => {
      button.disabled = true;
      status.textContent = "Preparing image…";
      try {
        const image = await renderPng(element);
        if (!navigator.clipboard?.write || !window.ClipboardItem) {
          throw new Error("Image clipboard is not supported here. Try the report on desktop Chrome or Edge.");
        }
        await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
        status.textContent = "Copied";
      } catch (error) {
        status.textContent = error?.message || "Could not copy image.";
      } finally {
        button.disabled = false;
        window.setTimeout(() => { status.textContent = ""; }, 4000);
      }
    });

    bar.append(button, status);
    element.insertBefore(bar, element.firstChild);
  }

  function scan() {
    chartRoots().forEach(addCopyControl);
  }

  scan();
  const observer = new MutationObserver(scan);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
})();