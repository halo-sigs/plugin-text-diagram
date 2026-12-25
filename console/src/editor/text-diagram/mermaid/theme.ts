const COLOR_TOKEN_MAP = {
  background: "background",
  primaryColor: "surface",
  secondaryColor: "surface-subtle",
  tertiaryColor: "surface-muted",
  primaryTextColor: "foreground",
  primaryBorderColor: "border-strong",
  secondaryTextColor: "foreground-secondary",
  tertiaryTextColor: "foreground-secondary",
  textColor: "foreground",
  lineColor: "foreground-muted",
  mainBkg: "surface",
  nodeBorder: "border-strong",
  nodeTextColor: "foreground",
  clusterBkg: "surface-subtle",
  clusterBorder: "border",
  titleColor: "foreground",
  edgeLabelBackground: "background",
  defaultLinkColor: "foreground-muted",
  actorBkg: "surface",
  actorBorder: "border-strong",
  actorTextColor: "foreground",
  actorLineColor: "border",
  signalColor: "foreground-secondary",
  signalTextColor: "foreground",
  labelBoxBkgColor: "surface-subtle",
  labelBoxBorderColor: "border-strong",
  labelTextColor: "foreground",
  loopTextColor: "foreground",
  noteBkgColor: "surface-muted",
  noteBorderColor: "border-strong",
  noteTextColor: "foreground",
  activationBkgColor: "surface-muted",
  activationBorderColor: "border-strong",
  sequenceNumberColor: "primary-foreground",
  sectionBkgColor: "surface-subtle",
  altSectionBkgColor: "background",
  taskBkgColor: "primary",
  taskBorderColor: "primary",
  taskTextColor: "primary-foreground",
  taskTextOutsideColor: "foreground",
  taskTextDarkColor: "foreground",
  taskTextLightColor: "primary-foreground",
  critBkgColor: "danger",
  critBorderColor: "danger",
  doneTaskBkgColor: "surface-muted",
  doneTaskBorderColor: "border-strong",
  gridColor: "border",
  todayLineColor: "danger",
  classText: "foreground",
  labelColor: "foreground",
  attributeBackgroundColorOdd: "surface-subtle",
  attributeBackgroundColorEven: "surface",
} as const;

let mermaidRenderSequence = 0;

export function nextMermaidRenderId() {
  mermaidRenderSequence += 1;
  return `text-diagram-mermaid-${mermaidRenderSequence}`;
}

export function isDarkAppearance() {
  const theme = document.documentElement.dataset.theme;
  if (theme === "dark") {
    return true;
  }
  if (theme === "light") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function buildMermaidThemeVariables(): Record<string, string> {
  const probe = document.createElement("span");
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  probe.style.pointerEvents = "none";
  probe.setAttribute("aria-hidden", "true");
  document.body.appendChild(probe);

  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  try {
    const resolveColor = (token: string): string | undefined => {
      if (!context) {
        return undefined;
      }
      probe.style.color = `var(--ui-color-${token})`;
      const computed = getComputedStyle(probe).color;
      if (!computed) {
        return undefined;
      }
      context.fillStyle = "#010203";
      const sentinel = context.fillStyle;
      context.fillStyle = computed;
      if (
        context.fillStyle === sentinel &&
        computed.trim().toLowerCase() !== sentinel
      ) {
        return undefined;
      }
      context.clearRect(0, 0, 1, 1);
      context.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
      return alpha === 0 ? undefined : `rgb(${red}, ${green}, ${blue})`;
    };

    const variables: Record<string, string> = {};
    for (const [name, token] of Object.entries(COLOR_TOKEN_MAP)) {
      const value = resolveColor(token);
      if (value) {
        variables[name] = value;
      }
    }
    const fontFamily = getComputedStyle(document.documentElement).fontFamily;
    if (fontFamily) {
      variables.fontFamily = fontFamily;
    }
    return variables;
  } finally {
    probe.remove();
  }
}
