// fetches every page of a list
export async function all(path: string, key: string) {
  const list = [];
  for (let page = 1; ; page++) {
    const data = await api(`${path}&limit=50&page=${page}`);
    list.push(...data[key]);
    if (data[key].length < 50) return { [key]: list };
  }
}

export async function api(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback =
      res.status === 502 || res.status === 503 || res.status === 504
        ? "Server is waking up. Please wait a few seconds and try again."
        : `Request failed (HTTP ${res.status})`;
    throw Object.assign(new Error(data.error || data.message || fallback), { status: res.status });
  }
  return data;
}