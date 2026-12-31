# RA ERP 5.0 - Cloudflare preview (read-only)
Base: main at 0e26b7b9aaa0c50ebc3e1b62fa23fc26811997a3.
Build: npm run build. Target dist-preview on the isolated ra-erp-validacao Pages project only.
No credentials are read or copied. Firebase client public configuration is unchanged.
The real existing Google account and Firestore reads use existing rules. Profile creation,
Firestore mutation methods and file uploads/deletion are blocked. The server API gate blocks
all business APIs, PWA registration and push. No Gemini calls, no storage sessions, no signed
Supabase objects in this preview. The Cloudflare runtime integration and emulator write tests
were validated separately. This preview is not deployment-ready production ERP; no merge.
