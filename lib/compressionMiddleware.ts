import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';

const COMPRESSIBLE_RE =
  /^(text\/|application\/(javascript|json|xml|wasm)|image\/svg\+xml)/i;

const MIN_COMPRESS_BYTES = 1024;

/**
 * Lightweight Express HTTP compression middleware supporting Brotli (`br`) and
 * Gzip (`gzip`) without extra runtime dependencies.
 */
export function compressionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.method === 'HEAD') {
    next();
    return;
  }

  const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
  const encoding: 'br' | 'gzip' | null = /\bbr\b/i.test(acceptEncoding)
    ? 'br'
    : /\bgzip\b/i.test(acceptEncoding)
    ? 'gzip'
    : null;

  if (!encoding) {
    next();
    return;
  }

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  const origSetHeader = res.setHeader.bind(res);

  let compressor: zlib.BrotliCompress | zlib.Gzip | null = null;
  let decided = false;
  let passthrough = false;
  const bufferedChunks: Buffer[] = [];
  let bufferedBytes = 0;

  const shouldCompressResponse = (): boolean => {
    if (res.statusCode === 204 || res.statusCode === 304) return false;
    if (res.getHeader('Content-Encoding')) return false;
    const contentType = String(res.getHeader('Content-Type') ?? '');
    if (!contentType || !COMPRESSIBLE_RE.test(contentType)) return false;
    if (contentType.includes('text/event-stream')) return false;
    return true;
  };

  const startCompressor = () => {
    decided = true;
    res.removeHeader('Content-Length');
    origSetHeader('Content-Encoding', encoding);
    const existingVary = res.getHeader('Vary');
    if (!existingVary) {
      origSetHeader('Vary', 'Accept-Encoding');
    } else if (!String(existingVary).toLowerCase().includes('accept-encoding')) {
      origSetHeader('Vary', `${String(existingVary)}, Accept-Encoding`);
    }

    compressor =
      encoding === 'br'
        ? zlib.createBrotliCompress({
            params: {
              [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
            },
          })
        : zlib.createGzip({ level: 6 });

    compressor.on('data', (chunk: Buffer) => {
      origWrite(chunk);
    });
    compressor.on('end', () => {
      origEnd();
    });

    for (const buf of bufferedChunks) {
      compressor.write(buf);
    }
    bufferedChunks.length = 0;
  };

  const flushRaw = () => {
    decided = true;
    passthrough = true;
    for (const buf of bufferedChunks) {
      origWrite(buf);
    }
    bufferedChunks.length = 0;
  };

  res.setHeader = ((name: string, value: number | string | readonly string[]) => {
    if (decided && !passthrough && name.toLowerCase() === 'content-length') {
      return res;
    }
    return origSetHeader(name, value);
  }) as typeof res.setHeader;

  res.write = ((
    chunk: unknown,
    encodingOrCb?: BufferEncoding | ((error?: Error | null) => void),
    cb?: (error?: Error | null) => void
  ): boolean => {
    if (passthrough) {
      return origWrite(chunk as never, encodingOrCb as never, cb as never);
    }
    if (compressor) {
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(
            String(chunk),
            typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8'
          );
      return compressor.write(buf);
    }

    const buf = Buffer.isBuffer(chunk)
      ? chunk
      : Buffer.from(
          String(chunk),
          typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8'
        );
    bufferedChunks.push(buf);
    bufferedBytes += buf.length;

    if (bufferedBytes >= MIN_COMPRESS_BYTES) {
      if (shouldCompressResponse()) {
        startCompressor();
      } else {
        flushRaw();
      }
    }
    return true;
  }) as typeof res.write;

  res.end = ((
    chunk?: unknown,
    encodingOrCb?: BufferEncoding | (() => void),
    cb?: () => void
  ): Response => {
    if (typeof chunk === 'function') {
      cb = chunk as () => void;
      chunk = undefined;
    } else if (typeof encodingOrCb === 'function') {
      cb = encodingOrCb;
      encodingOrCb = undefined;
    }

    if (passthrough) {
      return origEnd(chunk as never, encodingOrCb as never, cb as never);
    }

    if (chunk !== undefined && chunk !== null) {
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(
            String(chunk),
            typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8'
          );
      bufferedChunks.push(buf);
      bufferedBytes += buf.length;
    }

    if (compressor) {
      for (const buf of bufferedChunks) {
        compressor.write(buf);
      }
      bufferedChunks.length = 0;
      compressor.end();
      return res;
    }

    if (!decided) {
      if (bufferedBytes >= MIN_COMPRESS_BYTES && shouldCompressResponse()) {
        startCompressor();
        compressor!.end();
        return res;
      }
      flushRaw();
    }

    return origEnd();
  }) as typeof res.end;

  next();
}
