<script lang="ts" setup>
import {
  VButton,
  VSegmentedControl,
  type SegmentedControlOption,
} from "@halo-dev/components";
import { nodeViewProps, NodeViewWrapper } from "@halo-dev/richtext-editor";
import { useDebounceFn } from "@vueuse/core";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import IcOutlineFullscreen from "~icons/ic/outline-fullscreen";
import IcOutlineFullscreenExit from "~icons/ic/outline-fullscreen-exit";
import IcOutlineTipsAndUpdates from "~icons/ic/outline-tips-and-updates";
import {
  buildMermaidThemeVariables,
  isDarkAppearance,
  nextMermaidRenderId,
} from "./mermaid/theme";
import { compress } from "./plantuml/encoder";

type DiagramLanguage = "mermaid" | "plantuml";

const props = defineProps(nodeViewProps);
const previewRef = ref<HTMLElement>();
const fullscreen = ref(false);

const languages: {
  value: DiagramLanguage;
  label: string;
  document: string;
}[] = [
  {
    value: "mermaid",
    label: "Mermaid",
    document: "https://mermaid.js.org/",
  },
  {
    value: "plantuml",
    label: "PlantUML",
    document: "https://plantuml.com/zh/",
  },
];

const languageOptions: SegmentedControlOption<DiagramLanguage>[] =
  languages.map(({ value, label }) => ({
    value,
    label,
  }));

const languageValue = computed<DiagramLanguage>({
  get: () => (props.node?.attrs.type === "plantuml" ? "plantuml" : "mermaid"),
  set: (language: string) => {
    props.updateAttributes({ type: language });
  },
});

const language = computed(() => {
  return languages.find((item) => item.value === languageValue.value);
});

let renderSequence = 0;

function renderError(element: HTMLElement, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const errorElement = document.createElement("div");
  errorElement.className = "text-diagram-error";
  errorElement.textContent = message;
  element.replaceChildren(errorElement);
}

async function renderMermaid(element: HTMLElement, definition: string) {
  const sequence = renderSequence;
  const mermaid = (await import("mermaid")).default;
  if (sequence !== renderSequence) {
    return;
  }
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    darkMode: isDarkAppearance(),
    themeVariables: buildMermaidThemeVariables(),
  });
  const id = nextMermaidRenderId();
  try {
    const { svg } = await mermaid.render(id, definition);
    if (sequence !== renderSequence) {
      return;
    }
    element.innerHTML = svg;
  } catch (error) {
    document.getElementById(id)?.remove();
    document.getElementById(`d${id}`)?.remove();
    if (sequence !== renderSequence) {
      return;
    }
    renderError(element, error);
  }
}

function renderPlantUml(element: HTMLElement, definition: string) {
  const url = compress(definition);
  if (props.node.attrs.src !== url) {
    props.updateAttributes({ src: url });
  }
  const image = document.createElement("img");
  image.src = url;
  image.alt = "PlantUML 图表";
  element.replaceChildren(image);
}

const doRenderPreview = async function () {
  const element = previewRef.value;
  if (!element) {
    return;
  }
  const sequence = ++renderSequence;
  const graphDefinition = String(props.node?.attrs.content ?? "");
  if (!graphDefinition.trim()) {
    element.replaceChildren();
    return;
  }
  switch (languageValue.value) {
    case "mermaid": {
      try {
        await renderMermaid(element, graphDefinition);
      } catch (error) {
        if (sequence === renderSequence) {
          renderError(element, error);
        }
      }
      break;
    }
    case "plantuml": {
      renderPlantUml(element, graphDefinition);
      break;
    }
    default:
      break;
  }
};

const renderPreview = useDebounceFn(() => {
  void doRenderPreview();
}, 250);

let themeObserver: MutationObserver | undefined;
let systemThemeQuery: MediaQueryList | undefined;

function onThemeChange() {
  renderPreview();
}

onMounted(() => {
  themeObserver = new MutationObserver(onThemeChange);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-theme-preset", "style", "class"],
  });
  systemThemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
  systemThemeQuery.addEventListener("change", onThemeChange);
  renderPreview();
});

onBeforeUnmount(() => {
  renderSequence++;
  themeObserver?.disconnect();
  systemThemeQuery?.removeEventListener("change", onThemeChange);
  previewRef.value?.replaceChildren();
});

watch(
  () => [props.node?.attrs.content, props.node?.attrs.type],
  () => {
    renderPreview();
  },
);

// text diagram editor
function onEditorChange(value: string) {
  props.updateAttributes({ content: value });
}
</script>
<template>
  <node-view-wrapper
    class="text-diagram-container"
    :class="{ 'text-diagram-fullscreen': fullscreen }"
    contenteditable="false"
  >
    <div class="text-diagram-nav">
      <div class="text-diagram-nav-start">
        <span class="text-diagram-title">文本绘图</span>
        <div class="text-diagram-language-scroll">
          <VSegmentedControl
            v-model="languageValue"
            :options="languageOptions"
            size="sm"
            aria-label="绘图语言"
          />
        </div>
      </div>
      <div class="text-diagram-nav-end">
        <VButton
          v-if="language"
          as="a"
          :href="language.document"
          target="_blank"
          rel="noopener noreferrer"
          variant="ghost"
          size="sm"
          shape="circle"
          :label="`查阅 ${language.label} 的文档`"
        >
          <template #icon>
            <IcOutlineTipsAndUpdates />
          </template>
        </VButton>
        <VButton
          variant="ghost"
          size="sm"
          shape="circle"
          :label="fullscreen ? '退出全屏' : '全屏'"
          :aria-pressed="fullscreen"
          @click="fullscreen = !fullscreen"
        >
          <template #icon>
            <IcOutlineFullscreenExit v-if="fullscreen" />
            <IcOutlineFullscreen v-else />
          </template>
        </VButton>
      </div>
    </div>
    <div class="text-diagram-editor-panel">
      <div class="text-diagram-code">
        <VCodemirror
          :model-value="node.attrs.content"
          height="100%"
          @change="onEditorChange"
        />
      </div>
      <div ref="previewRef" class="text-diagram-preview"></div>
    </div>
  </node-view-wrapper>
</template>
<style>
@layer halo-plugins.text-diagram.components {
  .text-diagram-container {
    display: flex;
    flex-direction: column;
    min-width: 0;
    max-width: 100%;
    margin-top: var(--ui-control-gap-md);
    overflow: hidden;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    color: var(--ui-color-foreground);
  }

  .text-diagram-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-control-gap-sm);
    min-width: 0;
    padding: var(--ui-control-gap-sm) var(--ui-control-padding-x-sm);
    border-bottom: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface-subtle);
  }

  .text-diagram-nav-start {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ui-control-gap-sm);
    min-width: 0;
  }

  .text-diagram-title {
    color: var(--ui-color-foreground-secondary);
    font-size: var(--ui-control-font-size-md);
    font-weight: 500;
    line-height: var(--ui-control-line-height-md);
  }

  .text-diagram-language-scroll {
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .text-diagram-nav-end {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--ui-control-gap-xs);
  }

  .text-diagram-editor-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    min-width: 0;
  }

  .text-diagram-code {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: calc(var(--ui-control-height-md) * 8);
    border-right: 1px solid var(--ui-color-border);
  }

  .text-diagram-code > .codemirror-wrapper {
    flex: 1;
    min-height: 0;
  }

  .text-diagram-preview {
    min-width: 0;
    min-height: calc(var(--ui-control-height-md) * 8);
    padding: var(--ui-control-gap-md);
    overflow: auto;
    background: var(--ui-color-surface);
  }

  .text-diagram-preview svg,
  .text-diagram-preview img {
    display: block;
    max-width: 100%;
    height: auto;
    margin-inline: auto;
  }

  .text-diagram-error {
    width: 100%;
    margin: 0;
    padding: var(--ui-control-gap-sm) var(--ui-control-padding-x-sm);
    overflow: auto;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-danger-soft);
    color: var(--ui-color-danger-strong);
    font-family: var(--ui-font-mono);
    font-size: var(--ui-control-font-size-sm);
    line-height: var(--ui-control-line-height-sm);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .text-diagram-fullscreen {
    position: fixed;
    inset: 0;
    z-index: 9999;
    width: 100%;
    height: 100%;
    margin-top: 0;
    border: 0;
    border-radius: 0;
    background: var(--ui-color-background);
  }

  .text-diagram-fullscreen .text-diagram-editor-panel {
    flex: 1;
    min-height: 0;
    grid-template-rows: minmax(0, 1fr);
  }

  .text-diagram-fullscreen .text-diagram-code {
    height: 100%;
    min-height: 0;
  }

  .text-diagram-fullscreen .text-diagram-preview {
    height: 100%;
    min-height: 0;
  }

  @media (max-width: 48rem) {
    .text-diagram-nav {
      align-items: flex-start;
    }

    .text-diagram-editor-panel {
      grid-template-columns: minmax(0, 1fr);
    }

    .text-diagram-code {
      border-right: 0;
      border-bottom: 1px solid var(--ui-color-border);
    }

    .text-diagram-fullscreen .text-diagram-editor-panel {
      grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
    }
  }
}
</style>
