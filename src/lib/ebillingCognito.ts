import { EbillingEnvironment, getEbillingEnvironmentUrls, EBILLING_OAUTH_SCOPE } from "@/lib/ebillingConfig";

interface CachedEbillingToken {
  accessToken: string;
  expiresAt: number;
  clientId: string;
}

const tokenCache: Partial<Record<EbillingEnvironment, CachedEbillingToken>> = {};

export async function getEbillingAccessToken(
  clientId: string,
  clientSecret: string,
  environment: EbillingEnvironment
): Promise<string> {
  const now = Date.now();
  const cached = tokenCache[environment];

  if (cached && cached.clientId === clientId && cached.expiresAt > now + 30000) {
    return cached.accessToken;
  }

  const { tokenUrl } = getEbillingEnvironmentUrls(environment);
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Authorization": `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: `grant_type=client_credentials&scope=${encodeURIComponent(EBILLING_OAUTH_SCOPE)}`,
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(`Authentification eBilling (Cognito) échouée: ${response.status} - ${responseText}`);
  }

  let data: { access_token?: string; expires_in?: number };
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error("Réponse Cognito invalide (JSON attendu)");
  }

  if (!data.access_token) {
    throw new Error("access_token manquant dans la réponse Cognito");
  }

  tokenCache[environment] = {
    accessToken: data.access_token,
    expiresAt: now + (data.expires_in ? data.expires_in * 1000 : 3600 * 1000),
    clientId,
  };

  return data.access_token;
}