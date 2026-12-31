const BUTTON_SELECTOR =
  'button, input[type="button"], input[type="submit"], a, [role="button"]';

const ICON_NAME = /\bG_People\b/g;
const DIRHAM_SIGN = /\s*\u062F\.?\u0625\.?\s*/g;

/**
 * Tidies one piece of the widget's text: removes a stray icon name and writes
 * the Arabic dirham sign as "AED". Amounts are never touched, and an amount
 * without a dirham sign never gets one: labelling it AED would be a guess.
 */
export function tidyWidgetText(text) {
  return text.replace(ICON_NAME, "").replace(DIRHAM_SIGN, " AED ");
}

/*
 * Only changes text nodes in place. Replacing whole elements would cut them off
 * from the widget, which could then leave an old price on the screen.
 */
function tidyWidgetTexts(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const next = tidyWidgetText(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
}

function themeWidgetButtons(root) {
  root.querySelectorAll(BUTTON_SELECTOR).forEach((button) => {
    const label = `${button.textContent ?? ""} ${button.value ?? ""}`.trim();
    const isBookingControl = /book now|search/i.test(label);

    if (!isBookingControl) return;

    button.style.setProperty("background", "var(--color-action)", "important");
    button.style.setProperty("border-color", "var(--color-action)", "important");
    button.style.setProperty("color", "var(--color-on-action)", "important");
    button.style.setProperty("border-radius", "10px", "important");
    button.style.setProperty("font-weight", "700", "important");
  });
}

export function polishLodgifyWidget(rootId) {
  const root = document.getElementById(rootId);
  if (!root) return () => {};

  const applyTheme = () => {
    tidyWidgetTexts(root);
    themeWidgetButtons(root);
  };

  applyTheme();

  const observer = new MutationObserver(applyTheme);
  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  const interval = window.setInterval(applyTheme, 600);
  const timeout = window.setTimeout(() => window.clearInterval(interval), 8000);

  return () => {
    observer.disconnect();
    window.clearInterval(interval);
    window.clearTimeout(timeout);
  };
}
