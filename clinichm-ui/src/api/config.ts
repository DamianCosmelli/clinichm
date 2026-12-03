const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/';

// No literal fallback: the API key must come from .env (VITE_API_KEY).
// When it is missing the request fails with 401 instead of hiding a default.
const apikey = import.meta.env.VITE_API_KEY ?? '';

const config = {
  apiBaseUrl,
  apikey,
};

export default config;
