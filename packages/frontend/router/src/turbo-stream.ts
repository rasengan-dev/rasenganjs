// turbo-stream, vendored, with the plugins of the data protocol (RFC-0018,
// section 7, Decision 0027).
export {
  encode,
  DEFAULT_STREAM_TIMEOUT,
  SANITIZED_ERROR_MESSAGE,
} from './turbo-stream/encode.js';
export type { EncodeOptions } from './turbo-stream/encode.js';
export { decode } from './turbo-stream/decode.js';
export type { DecodeResult } from './turbo-stream/decode.js';
export type { Serialize, Serializable } from './turbo-stream/serialize.js';
