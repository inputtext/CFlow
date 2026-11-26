const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const developmentFallback = import.meta.env.DEV ? "http://localhost:5000" : "";

export const API_BASE_URL = (configuredBaseUrl || developmentFallback).replace(/\/+$/, "");

export function getAnalyzeEndpoint() {
  if (!API_BASE_URL) {
    throw new Error(
      "C·FLOW backend URL is not configured. Set VITE_API_BASE_URL in your deployment environment."
    );
  }

  return `${API_BASE_URL}/api/analyze`;
}
