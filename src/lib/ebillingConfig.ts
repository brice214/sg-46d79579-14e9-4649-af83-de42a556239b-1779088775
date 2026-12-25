export type EbillingEnvironment = "LAB" | "PROD";

interface EbillingEnvironmentUrls {
  tokenUrl: string;
  apiMerchantUrl: string;
  portalUrl: string;
}

export const EBILLING_URLS: Record<EbillingEnvironment, EbillingEnvironmentUrls> = {
  LAB: {
    tokenUrl: "https://lab.billing-easy.net/oauth/token",
    apiMerchantUrl: "https://lab.billing-easy.net/api/v1/merchant",
    portalUrl: "https://test.billing-easy.net/payment",
  },
  PROD: {
    tokenUrl: "https://stg.billing-easy.com/oauth/token",
    apiMerchantUrl: "https://stg.billing-easy.com/api/v1/merchant",
    portalUrl: "https://staging.billing-easy.net/payment",
  },
};

export const EBILLING_OAUTH_SCOPE =
  "ebilling-api/invoice:create ebilling-api/invoice:read ebilling-api/payment:create ebilling-api/payment:read";

export function getEbillingEnvironmentUrls(environment: string): EbillingEnvironmentUrls {
  return environment === "PROD" ? EBILLING_URLS.PROD : EBILLING_URLS.LAB;
}