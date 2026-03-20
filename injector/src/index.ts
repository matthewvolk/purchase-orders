import { findCheckoutFormNode } from "./finders";
import { attemptRender, unrenderPoForm } from "./render";

let rootExists = false;

// Sometimes checkout page loads with payment form already in DOM
rootExists = attemptRender();

const callback = () => {
  const didAttachRoot = attemptRender();
  if (didAttachRoot) {
    rootExists = true;
  }

  if (rootExists && !findCheckoutFormNode()) {
    unrenderPoForm();
    rootExists = false;
  }
};

const observer = new MutationObserver(callback);
observer.observe(document.body, {
  attributes: true,
  childList: true,
  subtree: true,
});
