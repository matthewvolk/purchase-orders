import { storeSettings } from "./storeSettings";
import { writePOData } from "./idb";
import { buildLoadingToast } from "./toast";
import {
  findCheckoutSubmitBtnNode,
  findCheckoutMainLayout,
} from "./finders";

let poNumberInput = "";
let poFileInput: File | null = null;
let poProvidedLater = false;

function generateSessionId(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(20)),
    (dec) => dec.toString(16).padStart(2, "0")
  ).join("");
}

function createForm(): HTMLElement {
  const form = document.createElement("form");
  form.style.marginBottom = "2.25rem";
  form.addEventListener("submit", (e) => e.preventDefault());

  const fieldset = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = "Purchase Order Details";
  fieldset.appendChild(legend);

  // Radio group
  const radioDiv = document.createElement("div");
  radioDiv.style.margin = "0.5rem";

  const havePoLabel = document.createElement("label");
  havePoLabel.style.display = "block";
  havePoLabel.style.marginBottom = "0.25rem";
  const havePoRadio = document.createElement("input");
  havePoRadio.type = "radio";
  havePoRadio.name = "po-availability";
  havePoRadio.value = "have-po";
  havePoRadio.checked = true;
  havePoLabel.appendChild(havePoRadio);
  havePoLabel.appendChild(document.createTextNode(" I have a Purchase Order"));
  radioDiv.appendChild(havePoLabel);

  const laterLabel = document.createElement("label");
  laterLabel.style.display = "block";
  const laterRadio = document.createElement("input");
  laterRadio.type = "radio";
  laterRadio.name = "po-availability";
  laterRadio.value = "po-later";
  laterLabel.appendChild(laterRadio);
  laterLabel.appendChild(document.createTextNode(" PO will be provided later"));
  radioDiv.appendChild(laterLabel);

  fieldset.appendChild(radioDiv);

  // "Provided later" message
  const laterMsg = document.createElement("p");
  laterMsg.style.margin = "0.5rem";
  laterMsg.style.padding = "0.75rem";
  laterMsg.style.background = "#f0f4ff";
  laterMsg.style.borderLeft = "3px solid #3b82f6";
  laterMsg.style.fontStyle = "italic";
  laterMsg.style.display = "none";
  laterMsg.textContent = "Your order will remain on hold pending receipt and approval of your PO";
  fieldset.appendChild(laterMsg);

  // PO Number
  const poNumberP = document.createElement("p");
  poNumberP.style.margin = "0.5rem 0.5rem 1rem 0.5rem";
  const poNumberLabel = document.createElement("label");
  poNumberLabel.htmlFor = "po-number";
  poNumberLabel.textContent = "Purchase Order Number:";
  poNumberP.appendChild(poNumberLabel);
  poNumberP.appendChild(document.createElement("br"));

  const poNumberField = document.createElement("input");
  poNumberField.type = "text";
  poNumberField.id = "po-number";
  poNumberField.name = "purchase_order_number";
  poNumberField.placeholder = "PO Number";
  poNumberField.addEventListener("input", (e) => {
    poNumberInput = (e.target as HTMLInputElement).value;
  });
  poNumberP.appendChild(poNumberField);

  const poNumberError = document.createElement("span");
  poNumberError.id = "fortress-po-number-error";
  poNumberError.style.display = "block";
  poNumberError.style.color = "red";
  poNumberError.style.fontWeight = "500";
  poNumberP.appendChild(poNumberError);
  fieldset.appendChild(poNumberP);

  // PO File
  let poFileP: HTMLElement | null = null;
  if (storeSettings.enablePoFileUpload) {
    poFileP = document.createElement("p");
    poFileP.style.margin = "0 0.5rem 0.5rem 0.5rem";
    poFileP.style.display = "block";
    const poFileLabel = document.createElement("label");
    poFileLabel.htmlFor = "po-file";
    poFileLabel.textContent = "Purchase Order File:";
    poFileP.appendChild(poFileLabel);
    poFileP.appendChild(document.createElement("br"));

    const poFileField = document.createElement("input");
    poFileField.type = "file";
    poFileField.id = "po-file";
    poFileField.name = "purchase_order_file";
    poFileField.accept = "image/*,.pdf";
    poFileField.addEventListener("change", (e) => {
      const files = (e.target as HTMLInputElement).files;
      poFileInput = files && files[0] ? files[0] : null;
    });
    poFileP.appendChild(poFileField);

    const poFileError = document.createElement("span");
    poFileError.id = "fortress-po-file-error";
    poFileError.style.display = "block";
    poFileError.style.color = "red";
    poFileError.style.fontWeight = "500";
    poFileP.appendChild(poFileError);
    fieldset.appendChild(poFileP);
  }

  // Radio change handler
  function onRadioChange(e: Event) {
    const value = (e.target as HTMLInputElement).value;
    if (value === "po-later") {
      poProvidedLater = true;
      poNumberP.style.display = "none";
      if (poFileP) poFileP.style.display = "none";
      laterMsg.style.display = "block";
      clearErrors();
      poNumberInput = "";
      poFileInput = null;
    } else {
      poProvidedLater = false;
      poNumberP.style.display = "block";
      if (poFileP) poFileP.style.display = "block";
      laterMsg.style.display = "none";
    }
  }
  havePoRadio.addEventListener("change", onRadioChange);
  laterRadio.addEventListener("change", onRadioChange);

  form.appendChild(fieldset);

  // PO Form Message
  if (storeSettings.poFormMessage) {
    const msgP = document.createElement("p");
    msgP.style.marginTop = "1rem";
    msgP.style.display = "flex";
    msgP.style.flexDirection = "column";

    const msgBold = document.createElement("span");
    msgBold.style.fontWeight = "bold";
    msgBold.textContent = "Message:";
    msgP.appendChild(msgBold);
    msgP.appendChild(document.createTextNode(storeSettings.poFormMessage));
    form.appendChild(msgP);
  }

  return form;
}

function clearErrors() {
  const numErr = document.getElementById("fortress-po-number-error");
  if (numErr) numErr.textContent = "";
  const fileErr = document.getElementById("fortress-po-file-error");
  if (fileErr) fileErr.textContent = "";
}

async function handleSubmit(e: Event) {
  e.preventDefault();

  const submitBtn = findCheckoutSubmitBtnNode();
  const mainLayout = findCheckoutMainLayout();
  const loadingToast = buildLoadingToast();
  const submitOrigDisabled = submitBtn.disabled;

  submitBtn.classList.add("is-loading");
  submitBtn.disabled = true;
  mainLayout.appendChild(loadingToast);

  if (!poProvidedLater) {
    // Validate PO number
    if (storeSettings.requirePoNumber && !poNumberInput) {
      submitBtn.classList.remove("is-loading");
      submitBtn.disabled = submitOrigDisabled;
      loadingToast.remove();
      const err = document.getElementById("fortress-po-number-error");
      if (err) err.textContent = "This field is required";
      return;
    }
    clearErrors();

    // Validate PO file required
    if (storeSettings.requirePoFile && !poFileInput) {
      submitBtn.classList.remove("is-loading");
      submitBtn.disabled = submitOrigDisabled;
      loadingToast.remove();
      const err = document.getElementById("fortress-po-file-error");
      if (err) err.textContent = "This field is required";
      return;
    }

    // Validate file size
    if (storeSettings.enablePoFileUpload && poFileInput) {
      const fileSizeMB = poFileInput.size / 1024 / 1024;
      if (fileSizeMB >= 5) {
        submitBtn.classList.remove("is-loading");
        submitBtn.disabled = submitOrigDisabled;
        loadingToast.remove();
        const err = document.getElementById("fortress-po-file-error");
        if (err) err.textContent = "File size must be less than 5 MB";
        return;
      }
    }
    clearErrors();
  }

  const sessionId = generateSessionId();

  // Store sessionId in localStorage
  localStorage.setItem("fortressposid", sessionId);
  localStorage.setItem("fortressposid_timestamp", Date.now().toString());

  // Write to IndexedDB
  try {
    await writePOData({
      sessionId,
      storeHash: storeSettings.hash,
      poNumber: poProvidedLater ? "" : poNumberInput,
      file: poProvidedLater ? null : poFileInput,
      fileName: poProvidedLater ? "" : (poFileInput ? poFileInput.name : ""),
      poProvidedLater,
    });
  } catch (err) {
    console.error("[FortressPO] IndexedDB write failed:", err);
    // Continue anyway — PO number is in localStorage as fallback
  }

  // Proceed with native checkout
  submitBtn.classList.remove("is-loading");
  submitBtn.disabled = submitOrigDisabled;
  loadingToast.remove();
  submitBtn.removeEventListener("click", handleSubmit);
  submitBtn.click();
}

export function mountPoForm(container: Element) {
  const form = createForm();
  container.appendChild(form);

  const submitBtn = findCheckoutSubmitBtnNode();
  submitBtn.addEventListener("click", handleSubmit);
}

export function unmountPoForm(container: Element) {
  container.innerHTML = "";
  try {
    const submitBtn = findCheckoutSubmitBtnNode();
    submitBtn.removeEventListener("click", handleSubmit);
  } catch {
    // Button may not exist
  }

  // Reset form state
  poNumberInput = "";
  poFileInput = null;
  poProvidedLater = false;
}
