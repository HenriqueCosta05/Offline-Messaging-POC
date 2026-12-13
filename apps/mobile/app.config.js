// Same rule as src/adapters/oauth/redirect-scheme.ts: reverse-DNS of the OAuth client URI host.
const { clientUri } = require('./src/adapters/oauth/oauth-client.json');

const reverseDns = (uri) => new URL(uri).hostname.split('.').reverse().join('.');

module.exports = ({ config }) => ({ ...config, scheme: reverseDns(process.env.EXPO_PUBLIC_OAUTH_CLIENT_URI || clientUri) });
