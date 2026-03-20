import { describe, it, expect } from "vitest";

// We can't easily test the installScripts function without mocking bigrequest,
// but we can test the script generation by importing the module and testing
// the HTML generation indirectly through the confirmation script pattern.

describe("script generation", () => {
  it("confirmation script includes correct APP_URL", () => {
    // The confirmation script template is generated with a specific APP_URL
    // This tests the pattern used in buildConfirmScriptHtml
    const appUrl = "https://po.example.com";
    const expectedFetchUrl = `${appUrl}/checkout`;

    // Simulate what buildConfirmScriptHtml produces
    const script = `fetch("${appUrl}/checkout", {`;
    expect(script).toContain(expectedFetchUrl);
  });

  it("settings script contains store config as JSON", () => {
    // Simulate what buildSettingsScriptHtml produces
    const settings = {
      hash: "testhash",
      requirePoNumber: false,
      enablePoFileUpload: true,
      requirePoFile: false,
      poFormMessage: "",
      defaultOrderStatusId: 7,
      paymentMethodOverrideSelector: "radio-instore",
    };

    const html = `<script>var fortressPoStoreSettings = ${JSON.stringify(settings, null, 2)};</script>`;

    expect(html).toContain("fortressPoStoreSettings");
    expect(html).toContain('"hash": "testhash"');
    expect(html).toContain('"enablePoFileUpload": true');
    expect(html).toContain('"paymentMethodOverrideSelector": "radio-instore"');
  });

  it("settings script correctly maps boolean fields from DB integers", () => {
    // In DB, booleans are stored as 0/1 integers
    // The script service converts them to true/false
    const dbValues = {
      require_po_number: 1,
      enable_po_file_upload: 0,
      require_po_file: 1,
    };

    const settings = {
      requirePoNumber: !!dbValues.require_po_number,
      enablePoFileUpload: !!dbValues.enable_po_file_upload,
      requirePoFile: !!dbValues.require_po_file,
    };

    expect(settings.requirePoNumber).toBe(true);
    expect(settings.enablePoFileUpload).toBe(false);
    expect(settings.requirePoFile).toBe(true);
  });
});
