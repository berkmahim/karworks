import type { Locale } from "@/lib/i18n";
import { LEGACY_TR_PHRASES } from "@/lib/i18n-phrases";

const textOriginals = new WeakMap<Text, string>();
const attrOriginals = new WeakMap<Element, Map<string, string>>();
const LOCALIZED_ATTRIBUTES = ["placeholder", "aria-label", "title", "alt"] as const;
const SKIP_SELECTOR = "script,style,code,pre,svg,canvas,noscript";

function preserveWhitespace(original: string, translated: string) {
  const prefix = original.match(/^\s*/)?.[0] ?? "";
  const suffix = original.match(/\s*$/)?.[0] ?? "";
  return `${prefix}${translated}${suffix}`;
}

function translatePhrase(value: string, locale: Locale) {
  if (locale !== "tr") {
    return value;
  }

  return LEGACY_TR_PHRASES[value] ?? value;
}

function getOriginalAttribute(element: Element, attr: string) {
  let originals = attrOriginals.get(element);

  if (!originals) {
    originals = new Map<string, string>();
    attrOriginals.set(element, originals);
  }

  const current = element.getAttribute(attr);

  if (current == null) {
    return null;
  }

  if (!originals.has(attr)) {
    originals.set(attr, current);
  }

  return originals.get(attr) ?? current;
}

function shouldSkipTextNode(node: Text) {
  const parent = node.parentElement;
  return !parent || Boolean(parent.closest(SKIP_SELECTOR));
}

function localizeTextNode(node: Text, locale: Locale) {
  if (shouldSkipTextNode(node)) {
    return;
  }

  const original = textOriginals.get(node) ?? node.nodeValue ?? "";
  textOriginals.set(node, original);

  const trimmed = original.trim();

  if (!trimmed) {
    return;
  }

  const translated = translatePhrase(trimmed, locale);
  const next =
    translated === trimmed ? original : preserveWhitespace(original, translated);
  // Only write when the value actually changes. Re-assigning an identical
  // nodeValue still emits a characterData mutation record, which would
  // re-trigger the MutationObserver that called us → infinite loop.
  if (node.nodeValue !== next) {
    node.nodeValue = next;
  }
}

function localizeElementAttributes(element: Element, locale: Locale) {
  for (const attr of LOCALIZED_ATTRIBUTES) {
    const original = getOriginalAttribute(element, attr);

    if (!original) {
      continue;
    }

    const translated = translatePhrase(original.trim(), locale);
    const next =
      translated === original.trim()
        ? original
        : preserveWhitespace(original, translated);
    // Same no-op guard as text nodes: setAttribute always emits an attribute
    // mutation, even when the value is unchanged, which would re-trigger the
    // observer. Only write on a real change.
    if (element.getAttribute(attr) !== next) {
      element.setAttribute(attr, next);
    }
  }
}

function localizeElement(root: Element, locale: Locale) {
  if (root.closest(SKIP_SELECTOR)) {
    return;
  }

  localizeElementAttributes(root, locale);

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const element = node as Element;
          return element.closest(SKIP_SELECTOR)
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT;
        }

        if (node.nodeType === Node.TEXT_NODE && shouldSkipTextNode(node as Text)) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      },
    },
  );

  let current = walker.nextNode();

  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      localizeTextNode(current as Text, locale);
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      localizeElementAttributes(current as Element, locale);
    }

    current = walker.nextNode();
  }
}

/**
 * Applies Turkish translations to legacy hardcoded literals that have not yet
 * been migrated to typed dictionary keys.
 */
export function localizeLegacyDom(locale: Locale) {
  if (typeof document === "undefined") {
    return;
  }

  localizeElement(document.body, locale);
}
