import { initData } from "./telegram.js";

async function request(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      "x-telegram-init-data": initData(),
      ...(options.headers || {})
    }
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) throw new Error(json.error || "Network request failed.");
  return json;
}

export const api = {
  config: () => request("/api/config", { headers: {} }),
  me: () => request("/api/me"),
  games: () => request("/api/games"),
  history: () => request("/api/history"),
  stats: () => request("/api/stats"),
  game: (id) => request(`/api/games/${encodeURIComponent(id)}`),
  computer: (body) => request("/api/games/computer", { method: "POST", body: JSON.stringify(body) }),
  challenge: () => request("/api/challenges", { method: "POST", body: JSON.stringify({}) }),
  join: (id) => request(`/api/challenges/${encodeURIComponent(id)}/join`, { method: "POST", body: JSON.stringify({}) }),
  move: (id, body) => request(`/api/games/${encodeURIComponent(id)}/move`, { method: "POST", body: JSON.stringify(body) }),
  resign: (id) => request(`/api/games/${encodeURIComponent(id)}/resign`, { method: "POST", body: JSON.stringify({}) }),
  offerDraw: (id) => request(`/api/games/${encodeURIComponent(id)}/draw-offer`, { method: "POST", body: JSON.stringify({}) }),
  acceptDraw: (id) => request(`/api/games/${encodeURIComponent(id)}/draw-accept`, { method: "POST", body: JSON.stringify({}) })
};
