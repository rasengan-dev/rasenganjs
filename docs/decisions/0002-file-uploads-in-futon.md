# Decision 0002: File uploads are a Futon middleware built on the Web standard

|            |                                                             |
| ---------- | ----------------------------------------------------------- |
| State      | Accepted                                                    |
| Date       | 2026-07-11                                                  |
| Replaces   | None                                                        |
| Comes from | [RFC-0002](../proposals/RFC-0002-File-Upload-Middleware.md) |

## Context

Every production application ends up receiving files, and Futon users had to write it by hand. Unlike WebSockets
([Decision 0001](0001-futon-stays-http-only.md)), an upload is plain request and response work, so it belongs in
Futon. Futon has no runtime dependencies and must build cleanly for workerd, where `node:fs` does not exist.

## Decision

- `fileUpload()` lives in `@rasenganjs/futon`, with the method names Multer users know (`single`, `array`,
  `fields`, `none`, `any`) and Multer-compatible error codes.
- Parsing uses the Web standard `Request.formData()`. No parser dependency.
- Storage is a public `StorageEngine` interface. `MemoryStorage` ships on the main entry point. `DiskStorage` ships
  only behind the `@rasenganjs/futon/upload/disk` subpath, so `node:fs` never enters a workerd bundle.
- Engines that need a vendor software development kit (S3, R2) live in ecosystem packages or in user code.
- When a request is rejected part way, files already stored for it are removed.
- When `bodyParser()` ran first, the middleware reuses the parsed `FormData` instead of reading the body twice.
- The original file name never becomes a path: the default stored name is random.

## Options set aside

- **A streaming multipart parser now.** More code, and not needed for files measured in megabytes. The public
  interface hides the buffering, so a streaming parser can replace it later without breaking anyone.
- **Bundle an existing parser.** It would break Futon's zero-dependency rule.

## Consequences

- The whole request body is held in memory before per-file limits apply. Pair uploads with `bodyLimit()` as the
  outer limit.
- Very large uploads (gigabytes) are not a supported use case for now.
- The server framework only re-exports `fileUpload`, it has no upload logic of its own.

## Revisit when

An application needs uploads too large to buffer, or a runtime without `formData()` support has to be served.
