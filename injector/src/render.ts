import {
  BC_MONEY_ORDER_SELECTOR,
  BC_PYMNT_METHOD_SELECTOR_PREFIX,
  BC_PYMNT_METHOD_BODY_STYLE_CLASS,
  PO_ROOT_ID,
} from "./constants";
import {
  findCheckoutFormNode,
  findHijackedPaymentMethodNode,
  findPoRoot,
} from "./finders";
import { mountPoForm, unmountPoForm } from "./form";

let formMounted = false;

function buildPoRoot(): HTMLElement {
  const el = document.createElement("div");
  el.classList.add(BC_PYMNT_METHOD_BODY_STYLE_CLASS.replace(".", ""));
  el.id = PO_ROOT_ID.replace("#", "");
  el.style.transition = "all 0.4s ease-in-out 0s";
  el.style.height = "auto";
  el.style.overflow = "hidden";
  el.style.transform = "scaleY(1)";
  el.style.transformOrigin = "center top";
  return el;
}

const poRoot = buildPoRoot();

function togglePoForm(e: Event) {
  const target = e.target;
  if (!(target instanceof Element)) return;

  const prefix = BC_PYMNT_METHOD_SELECTOR_PREFIX.replace("#", "");
  if (!target.id.includes(prefix)) return;

  if (target.id === BC_MONEY_ORDER_SELECTOR.replace("#", "")) {
    renderPoForm();
  } else {
    unrenderPoForm();
  }
}

function renderPoForm() {
  if (formMounted) return;
  const foundRoot = findPoRoot();
  if (!foundRoot) return;
  mountPoForm(poRoot);
  formMounted = true;

  const formNode = findCheckoutFormNode();
  if (formNode) {
    formNode.addEventListener("change", togglePoForm);
  }
}

function unrenderPoForm() {
  if (!formMounted) return;
  unmountPoForm(poRoot);
  formMounted = false;

  const formNode = findCheckoutFormNode();
  if (formNode) {
    formNode.removeEventListener("change", togglePoForm);
  }
}

export function attemptRender(): boolean {
  let didAttachRoot = false;
  const hijackedNode = findHijackedPaymentMethodNode();
  const existingRoot = findPoRoot();

  if (hijackedNode && !existingRoot) {
    const parent = hijackedNode.closest("li");
    if (!parent) return false;
    parent.appendChild(poRoot);
    didAttachRoot = true;
  }

  if (hijackedNode) {
    // Use { once: false } — but remove first to avoid duplicates
    hijackedNode.removeEventListener("click", renderPoForm);
    hijackedNode.addEventListener("click", renderPoForm);
  }

  return didAttachRoot;
}

export { unrenderPoForm };
