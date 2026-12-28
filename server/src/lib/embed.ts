const MODEL = 'models/gemini-embedding-2'

// Converts text into embedding vectors so similar meanings sit close together
export async function embed(texts: string[]): Promise<string[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/${MODEL}:batchEmbedContents`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY ?? '',
      },
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model: MODEL,
          content: { parts: [{ text }] },
          outputDimensionality: 768,
        })),
      }),
    },
  )
  if (!res.ok) throw new Error(`Embedding failed: ${res.status} ${await res.text()}`)
  const data = (await res.json()) as { embeddings: { values: number[] }[] }
  return data.embeddings.map((e) => JSON.stringify(e.values))
}
