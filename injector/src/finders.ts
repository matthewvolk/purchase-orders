import {
  BC_CHKOUT_FORM_SELECTOR,
  BC_CHKOUT_SUBMIT_BTN_SELECTOR,
  BC_MONEY_ORDER_SELECTOR,
  PO_ROOT_ID,
} from "./constants";

export function findHijackedPaymentMethodNode(): Element | null {
  return document.querySelector(BC_MONEY_ORDER_SELECTOR);
}

export function findPoRoot(): Element | null {
  return document.querySelector(PO_ROOT_ID);
}

export function findCheckoutFormNode(): Element | undefined {
  const nodes = document.querySelectorAll(BC_CHKOUT_FORM_SELECTOR);
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.nodeType === 1 && node.nodeName === "FORM") {
      return node;
    }
  }
}

export function findCheckoutSubmitBtnNode(): HTMLButtonElement {
  const node = document.querySelector(BC_CHKOUT_SUBMIT_BTN_SELECTOR);
  if (!node || node.nodeName !== "BUTTON") {
    throw new Error("Failed to find Checkout Submit button");
  }
  return node as HTMLButtonElement;
}

export function findCheckoutMainLayout(): HTMLElement {
  const node = document.querySelector(".layout-main");
  if (!node) {
    throw new Error("Failed to find Checkout Main Layout");
  }
  return node as HTMLElement;
}
