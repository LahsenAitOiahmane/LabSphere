export const config = {
  apiBaseUrl: (
    process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8080/api/v1'
  ).replace(/\/$/, ''),
  oidcIssuer:
    process.env.EXPO_PUBLIC_OIDC_ISSUER ??
    'http://10.0.2.2:8081/realms/cac',
  oidcClientId:
    process.env.EXPO_PUBLIC_OIDC_CLIENT_ID ?? 'labsphere-frontend-dev',
  scheme: 'com.labsphere.app',
} as const;
