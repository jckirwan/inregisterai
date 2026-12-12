import type { IncomingMessage } from 'node:http';

/**
 * Reads a request's body as bytes, and gives up as soon as it is more than `most`.
 * A declared length over the limit is refused before a byte is read. An undeclared or understated one is counted as it
 * arrives: at the limit the reader stops listening, pauses the request and drops what it holds, so the service never
 * keeps more than `most` bytes of a body, however long the sender goes on.
 */
export function readLimited(request: Pick<IncomingMessage, 'headers' | 'on' | 'off' | 'pause'>, most: number): Promise<Buffer | 'too-large'> {
  return new Promise((resolve, reject) => {
    const declared = Number(request.headers['content-length']);
    if (Number.isFinite(declared) && declared > most) return resolve('too-large');
    let size = 0;
    const chunks: Buffer[] = [];
    const onData = (chunk: Buffer): void => {
      size += chunk.length;
      if (size > most) {
        request.off('data', onData);
        request.pause();
        chunks.length = 0;
        resolve('too-large');
      } else chunks.push(chunk);
    };
    request.on('data', onData);
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}
