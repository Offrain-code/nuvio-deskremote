# Nuvio DeskRemote Auto-Sync Worker (Self-Hosted)

Optional Cloudflare Worker template for end-to-end encrypted (`AES-256-GCM`) Quick Tunnel URL syncing between the Windows Companion and Android app.

The Worker only stores opaque encrypted blobs for 7 days under `sync:<syncId>`. It never sees your tunnel URL or decryption key.

## Routes

- `GET /health` -> `200 { "ok": true, "service": "nuvio-deskremote-autosync", "v": 1 }`
- `PUT /v1/sync/:syncId` -> store encrypted `{ v: 1, iv, ciphertext, updatedAt }` (max 4096 bytes, 7-day TTL)
- `GET /v1/sync/:syncId` -> read encrypted blob (`Cache-Control: no-store`, `404` if missing)
- `DELETE /v1/sync/:syncId` -> delete stored blob

## Deploy

1. Create a KV namespace:
   ```sh
   npx wrangler kv namespace create NUVIO_SYNC_KV
   ```
2. Replace `YOUR_KV_NAMESPACE_ID` in `wrangler.toml` with the returned namespace ID.
3. (Optional) Protect `PUT` and `DELETE` with a write secret:
   ```sh
   npx wrangler secret put SYNC_WRITE_SECRET
   ```
4. Deploy:
   ```sh
   npx wrangler deploy
   ```
5. Paste your deployed URL (for example `https://nuvio-sync.example.workers.dev`) and optional write secret into the Desktop Companion under **Advanced -> Remote Tunnel & E2E Auto-Sync**.
