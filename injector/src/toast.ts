export function buildLoadingToast(): HTMLElement {
  const container = document.createElement("div");
  container.classList.add("loadingNotification");
  container.id = "po-loading-toast";

  const label = document.createElement("div");
  label.classList.add(
    "loadingNotification-label",
    "optimizedCheckout-loadingToaster"
  );
  container.appendChild(label);

  const spinner = document.createElement("div");
  spinner.classList.add("spinner");
  label.appendChild(spinner);

  const span = document.createElement("span");
  span.classList.add("label");
  span.setAttribute("aria-live", "assertive");
  span.setAttribute("role", "alert");
  span.innerText = "Loading";
  label.appendChild(span);

  return container;
}
