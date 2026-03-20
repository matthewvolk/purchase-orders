export interface StoreSettings {
  hash: string;
  requirePoNumber: boolean;
  enablePoFileUpload: boolean;
  requirePoFile: boolean;
  poFormMessage: string;
  paymentMethodOverrideSelector: string;
}

declare const fortressPoStoreSettings: StoreSettings;

export const storeSettings: StoreSettings = fortressPoStoreSettings;
