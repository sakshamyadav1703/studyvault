// long PDFs are cut here to keep embedding costs bounded
const MAX_CHARS = 80_000

export async function pdfText(data: ArrayBuffer): Promise<string> {
  const { getDocumentProxy, extractText } = await import('unpdf')
  const pdf = await getDocumentProxy(new Uint8Array(data))
  try {
    const { text } = await extractText(pdf, { mergePages: true })
    return text.replace(/\0/g, '').slice(0, MAX_CHARS) // Postgres text cannot hold NUL
  } finally {
    await pdf.loadingTask.destroy()
  }
}
