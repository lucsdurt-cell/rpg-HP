/**
 * Compactação técnica sem perdas (§33, §78): gzip nativo do navegador (CompressionStream) quando
 * existe; senão JSON puro. Descompactação com limite de tamanho (proteção contra "bombas").
 */
export const hasCompression = (): boolean => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/** Lê um Blob/File como bytes (com alternativa via FileReader para ambientes sem `arrayBuffer`). */
export async function blobToBytes(b: Blob): Promise<Uint8Array> {
  if (typeof b.arrayBuffer === 'function') return new Uint8Array(await b.arrayBuffer());
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error ?? new Error('Falha ao ler o arquivo.'));
    r.readAsArrayBuffer(b);
  });
}

const bytesStream = (bytes: Uint8Array): ReadableStream<BufferSource> =>
  new ReadableStream<BufferSource>({
    start(ctrl) {
      ctrl.enqueue(bytes as BufferSource);
      ctrl.close();
    },
  });

export async function gzipText(text: string): Promise<Uint8Array> {
  const stream = bytesStream(new TextEncoder().encode(text)).pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export const isGzip = (b: Uint8Array): boolean => b.length > 2 && b[0] === 0x1f && b[1] === 0x8b;

/** Descompacta lendo em blocos e abortando se ultrapassar `maxBytes`. */
export async function gunzipText(bytes: Uint8Array, maxBytes: number): Promise<string> {
  if (!hasCompression()) throw new Error('Este navegador não consegue descompactar arquivos .gz. Exporte sem compactação no outro aparelho.');
  const reader = bytesStream(bytes).pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`Conteúdo descompactado excede o limite seguro (${Math.round(maxBytes / 1048576)} MB).`);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder().decode(out);
}

export async function encodePayload(value: unknown): Promise<{ payload: string | Uint8Array; encoding: 'json' | 'gzip'; rawBytes: number }> {
  const text = JSON.stringify(value);
  const rawBytes = new TextEncoder().encode(text).byteLength;
  if (hasCompression() && rawBytes > 4096) {
    try {
      return { payload: await gzipText(text), encoding: 'gzip', rawBytes };
    } catch {
      /* sem compressão: grava JSON */
    }
  }
  return { payload: text, encoding: 'json', rawBytes };
}

export async function decodePayload(payload: string | Uint8Array, maxBytes = 512 * 1024 * 1024): Promise<unknown> {
  const text = typeof payload === 'string' ? payload : isGzip(payload) ? await gunzipText(payload, maxBytes) : new TextDecoder().decode(payload);
  return JSON.parse(text) as unknown;
}

export const sizeOf = (payload: string | Uint8Array): number => (typeof payload === 'string' ? new TextEncoder().encode(payload).byteLength : payload.byteLength);
